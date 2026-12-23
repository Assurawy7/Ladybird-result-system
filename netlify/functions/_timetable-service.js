"use strict";

const { query, withTransaction } = require("./_db");
const { FeesError } = require("./_fees-service");
const MANAGERS = ["SUPER_ADMIN", "ADMIN"];
const FORM_TEACHER = "TEACHER";
const WHOLE = ["SUPER_ADMIN", "ADMIN", "PRINCIPAL", "ACADEMIC_SUPERVISOR"];
const bad = (m, code) => new FeesError(400, m, code || "BAD_INPUT");
const forbidden = () => new FeesError(403, "You are not allowed to access this timetable.", "FORBIDDEN");
const clean = (v, n) => String(v == null ? "" : v).trim().slice(0, n);
const timeOk = (v) => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

async function refs(runQuery) {
  const q = runQuery || query;
  const r = await q("SELECT state->'classArms' AS classes, state->'subjects' AS subjects, state->'users' AS users, state->'teacherAssignments' AS ta, state->'formTeacherAssignments' AS fta, state->>'currentSessionId' AS current_session_id FROM school_state WHERE id=1");
  const s = r.rows[0] || {};
  return { currentSessionId:s.current_session_id || "", classes: Array.isArray(s.classes) ? s.classes : [], subjects: Array.isArray(s.subjects) ? s.subjects : [],
    users: Array.isArray(s.users) ? s.users : [], ta: Array.isArray(s.ta) ? s.ta : [], fta: Array.isArray(s.fta) ? s.fta : [] };
}
function formTeacherClassIds(actor, r) {
  return new Set(r.fta.filter(a => a && a.active && a.teacherId === actor.id && a.classArmId &&
    (!a.sessionId || a.sessionId === r.currentSessionId)).map(a => a.classArmId));
}
function canManage(actor, r) {
  return MANAGERS.includes(actor.role) || (actor.role === FORM_TEACHER && formTeacherClassIds(actor, r).size > 0);
}
function canSeeSlot(actor, r, slot) {
  if (WHOLE.includes(actor.role)) return true;
  if (actor.role !== "TEACHER") return false;
  return slot.teacher_id === actor.id ||
    r.fta.some(a => a.active && a.teacherId === actor.id && a.classArmId === slot.class_arm_id);
}
function mapSlot(x) {
  return { id:x.id, dayOfWeek:x.day_of_week, periodNo:x.period_no, startsAt:String(x.starts_at).slice(0,5),
    endsAt:String(x.ends_at).slice(0,5), classArmId:x.class_arm_id, subjectId:x.subject_id,
    teacherId:x.teacher_id, room:x.room || "" };
}
function validateTimetableOverlaps(slots) {
  for (let i=0;i<slots.length;i++) {
    for (let j=i+1;j<slots.length;j++) {
      const a=slots[i], b=slots[j];
      if (a.day!==b.day || !(a.start<b.end && b.start<a.end)) continue;
      if (a.classArmId===b.classArmId)
        throw new FeesError(409,"Rows "+(i+1)+" and "+(j+1)+" overlap for the same class on this day.","TIMETABLE_TIME_OVERLAP");
      if (a.teacherId===b.teacherId)
        throw new FeesError(409,"Rows "+(i+1)+" and "+(j+1)+" overlap for the same teacher on this day.","TIMETABLE_TIME_OVERLAP");
      if (a.room && b.room && a.room.toLowerCase()===b.room.toLowerCase())
        throw new FeesError(409,"Rows "+(i+1)+" and "+(j+1)+" overlap in room "+a.room+".","TIMETABLE_ROOM_OVERLAP");
    }
  }
}
async function getTimetable(actor) {
  const r = await refs();
  const v = await query("SELECT id,title,status,created_at,published_at FROM tt_versions WHERE status='PUBLISHED' ORDER BY published_at DESC LIMIT 1");
  if (!v.rows.length) return { version:null, slots:[] };
  const version = v.rows[0];
  const s = await query("SELECT id,day_of_week,period_no,starts_at::text,ends_at::text,class_arm_id,subject_id,teacher_id,room FROM tt_slots WHERE version_id=$1 ORDER BY day_of_week,period_no,class_arm_id", [version.id]);
  return { version, slots:s.rows.filter(x => canSeeSlot(actor,r,x)).map(mapSlot) };
}
async function getClassTimetable(classArmId) {
  const id=clean(classArmId,100);
  if(!id)return {version:null,slots:[]};
  const r=await refs();
  const cls=r.classes.find(x=>x&&x.id===id);
  if(!cls)return {version:null,slots:[]};
  const v=await query("SELECT id,title,status,created_at,published_at FROM tt_versions WHERE status='PUBLISHED' ORDER BY published_at DESC LIMIT 1");
  if(!v.rows.length)return {version:null,slots:[]};
  const s=await query("SELECT id,day_of_week,period_no,starts_at::text,ends_at::text,class_arm_id,subject_id,teacher_id,room FROM tt_slots WHERE version_id=$1 AND class_arm_id=$2 ORDER BY day_of_week,period_no",[v.rows[0].id,id]);
  const subjects=new Map(r.subjects.map(x=>[x.id,x]));
  const users=new Map(r.users.map(x=>[x.id,x]));
  return {version:v.rows[0],slots:s.rows.map(x=>{
    const slot=mapSlot(x),subject=subjects.get(x.subject_id)||{},teacher=users.get(x.teacher_id)||{};
    return Object.assign(slot,{className:cls.name||"",subjectName:subject.name||"",teacherName:teacher.name||teacher.username||"",room:slot.room||""});
  })};
}
async function saveDraft(actor, input) {
  const access = await refs();
  if (!canManage(actor, access)) throw forbidden();
  const assignedClasses = formTeacherClassIds(actor, access);
  if (actor.role === FORM_TEACHER && !input.versionId) throw new FeesError(403, "A Form Teacher must start from the current published timetable before editing.", "FORM_TEACHER_SCOPE");
  const title = clean(input.title || "School timetable", 100);
  if (!Array.isArray(input.slots) || input.slots.length > 1000) throw bad("Provide no more than 1000 timetable periods.");
  return withTransaction(async c=>{
    const r = await refs(c.query.bind(c));
    const assigned = formTeacherClassIds(actor, r);
    const classIds = new Set(r.classes.map(x=>x.id)), subjectIds = new Set(r.subjects.map(x=>x.id));
    const userMap = new Map(r.users.filter(x=>x.active && x.role==="TEACHER").map(x=>[x.id,x]));
    const seen = new Set(), normalized = input.slots.map((x,i)=>{
      const day=Number(x.dayOfWeek), period=Number(x.periodNo), start=clean(x.startsAt,5), end=clean(x.endsAt,5);
      if (!Number.isInteger(day)||day<1||day>7||!Number.isInteger(period)||period<1||period>20||!timeOk(start)||!timeOk(end)||end<=start) throw bad("Check the day, period and time for row "+(i+1)+".");
      const mayEditClass = actor.role !== FORM_TEACHER || assigned.has(x.classArmId);
      if (mayEditClass && (!classIds.has(x.classArmId)||!subjectIds.has(x.subjectId)||!userMap.has(x.teacherId))) throw bad("A class, subject or active teacher in row "+(i+1)+" is invalid.");
      if (mayEditClass && !r.ta.some(a=>a.active && a.teacherId===x.teacherId && a.subjectId===x.subjectId && a.classArmId===x.classArmId)) throw bad("The teacher is not assigned to that subject and class (row "+(i+1)+").");
      const room=clean(x.room,40);
      const keys=[["class",x.classArmId],["teacher",x.teacherId],...(room?[["room",room.toLowerCase()]]:[])].map(a=>a[0]+":"+a[1]+":"+day+":"+period);
      for(const k of keys){if(seen.has(k)) throw new FeesError(409,"There is a class, teacher or room clash in period "+period+".","TIMETABLE_CLASH");seen.add(k);}
      return {id:clean(x.id,80)||"ts_"+require("crypto").randomBytes(10).toString("hex"),day,period,start,end,classArmId:x.classArmId,subjectId:x.subjectId,teacherId:x.teacherId,room:room||null};
    });
    validateTimetableOverlaps(normalized);
    let id=input.versionId?clean(input.versionId,100):"tt_"+require("crypto").randomBytes(10).toString("hex");
    if(input.versionId){
      const v=await c.query("SELECT id,status,created_by FROM tt_versions WHERE id=$1 FOR UPDATE",[id]);
      if(!v.rows.length) throw new FeesError(404,"Draft timetable not found.","NOT_FOUND");
      if(v.rows[0].status!=="DRAFT") throw new FeesError(409,"Only a draft timetable can be edited.","NOT_DRAFT");
      if(actor.role===FORM_TEACHER && v.rows[0].created_by!==actor.id) throw new FeesError(403,"You can only edit the timetable revision you started.","FORM_TEACHER_SCOPE");
      if (actor.role === FORM_TEACHER) {
        const prior = await c.query("SELECT id,day_of_week,period_no,starts_at::text,ends_at::text,class_arm_id,subject_id,teacher_id,room FROM tt_slots WHERE version_id=$1 ORDER BY day_of_week,period_no,class_arm_id", [id]);
        const signature = x => [x.dayOfWeek || x.day_of_week || x.day, x.periodNo || x.period_no || x.period, String(x.startsAt || x.starts_at || x.start || "").slice(0,5), String(x.endsAt || x.ends_at || x.end || "").slice(0,5), x.classArmId || x.class_arm_id, x.subjectId || x.subject_id, x.teacherId || x.teacher_id, x.room || ""].join("|");
        const before = prior.rows.filter(x => !assigned.has(x.class_arm_id)).map(signature).sort();
        const after = normalized.filter(x => !assigned.has(x.classArmId)).map(signature).sort();
        if (JSON.stringify(before) !== JSON.stringify(after)) throw new FeesError(403, "Changes to other classes are not allowed. Their published periods must remain unchanged.", "FORM_TEACHER_SCOPE");
      }
      await c.query("DELETE FROM tt_slots WHERE version_id=$1",[id]);
      await c.query("UPDATE tt_versions SET title=$2 WHERE id=$1",[id,title]);
    } else {
      await c.query("INSERT INTO tt_versions(id,status,created_by,title) VALUES($1,'DRAFT',$2,$3)",[id,actor.id,title]);
    }
    for(const x of normalized) await c.query("INSERT INTO tt_slots(id,version_id,day_of_week,period_no,starts_at,ends_at,class_arm_id,subject_id,teacher_id,room) VALUES($1,$2,$3,$4,$5::time,$6::time,$7,$8,$9,$10)",[x.id,id,x.day,x.period,x.start,x.end,x.classArmId,x.subjectId,x.teacherId,x.room]);
    await c.query("INSERT INTO audit_events(actor_id,actor_role,category,action,subject,details) VALUES($1,$2,'TIMETABLE',$3,$4,$5::jsonb)",[actor.id,actor.role,input.versionId?"DRAFT_UPDATED":"DRAFT_CREATED",id,JSON.stringify({slots:normalized.length})]);
    return {versionId:id,status:"DRAFT",slots:normalized.length};
  });
}
async function getDraft(actor, versionId) {
  const access = await refs();
  if(!canManage(actor, access)) throw forbidden();
  const v=await query("SELECT id,title,status,created_at,created_by FROM tt_versions WHERE id=$1",[clean(versionId,100)]);
  if(!v.rows.length) throw new FeesError(404,"Draft timetable not found.","NOT_FOUND");
  if(v.rows[0].status!=="DRAFT") throw new FeesError(409,"Only draft timetables can be edited.","NOT_DRAFT");
  if(actor.role===FORM_TEACHER && v.rows[0].created_by!==actor.id) throw new FeesError(403,"You can only open the timetable revision you started.","FORM_TEACHER_SCOPE");
  const r=await query("SELECT id,day_of_week,period_no,starts_at::text,ends_at::text,class_arm_id,subject_id,teacher_id,room FROM tt_slots WHERE version_id=$1 ORDER BY day_of_week,period_no,class_arm_id",[versionId]);
  return {draft:v.rows[0],slots:r.rows.map(mapSlot)};
}
async function publish(actor,input) {
  const access = await refs();
  if (!canManage(actor, access)) throw forbidden();
  if (!input.versionId) throw bad("A draft timetable version is required.");
  return withTransaction(async c=>{
    const v=await c.query("SELECT id,status,created_by FROM tt_versions WHERE id=$1 FOR UPDATE",[input.versionId]);
    if(!v.rows.length) throw new FeesError(404,"Draft timetable not found.","NOT_FOUND");
    if(v.rows[0].status!=="DRAFT") throw new FeesError(409,"Only a draft timetable can be published.","NOT_DRAFT");
    if(actor.role===FORM_TEACHER && v.rows[0].created_by!==actor.id) throw new FeesError(403,"You can only publish the timetable revision you started.","FORM_TEACHER_SCOPE");
    const count=await c.query("SELECT count(*)::int AS n FROM tt_slots WHERE version_id=$1",[input.versionId]);
    if(!count.rows[0].n) throw bad("Add at least one timetable period before publishing.");
    await c.query("UPDATE tt_versions SET status='ARCHIVED' WHERE status='PUBLISHED' AND id<>$1", [input.versionId]);
    await c.query("UPDATE tt_versions SET status='PUBLISHED',published_at=NOW() WHERE id=$1",[input.versionId]);
    await c.query("INSERT INTO audit_events(actor_id,actor_role,category,action,subject,details) VALUES($1,$2,'TIMETABLE','PUBLISHED',$3,'{}'::jsonb)",[actor.id,actor.role,input.versionId]);
    return {versionId:input.versionId,status:"PUBLISHED",slots:count.rows[0].n};
  });
}

async function clonePublishedForEdit(actor) {
  const access = await refs();
  if (!canManage(actor, access)) throw forbidden();
  return withTransaction(async c => {
    const v = await c.query("SELECT id,title FROM tt_versions WHERE status='PUBLISHED' ORDER BY published_at DESC LIMIT 1 FOR UPDATE");
    const sourceId = v.rows.length ? v.rows[0].id : null;
    const source = sourceId
      ? await c.query("SELECT id,day_of_week,period_no,starts_at::text,ends_at::text,class_arm_id,subject_id,teacher_id,room FROM tt_slots WHERE version_id=$1 ORDER BY day_of_week,period_no,class_arm_id", [sourceId])
      : { rows: [] };
    if (sourceId && !source.rows.length) throw bad("The published timetable has no periods to copy.");
    const id = "tt_" + require("crypto").randomBytes(10).toString("hex");
    const title = sourceId ? clean("Revision: " + (v.rows[0].title || "School timetable"), 100) : "School timetable";
    await c.query("INSERT INTO tt_versions(id,status,created_by,title) VALUES($1,'DRAFT',$2,$3)", [id, actor.id, title]);
    for (const x of source.rows) {
      await c.query("INSERT INTO tt_slots(id,version_id,day_of_week,period_no,starts_at,ends_at,class_arm_id,subject_id,teacher_id,room) VALUES($1,$2,$3,$4,$5::time,$6::time,$7,$8,$9,$10)",
        ["ts_" + require("crypto").randomBytes(10).toString("hex"), id, x.day_of_week, x.period_no, String(x.starts_at).slice(0,5), String(x.ends_at).slice(0,5), x.class_arm_id, x.subject_id, x.teacher_id, x.room]);
    }
    await c.query("INSERT INTO audit_events(actor_id,actor_role,category,action,subject,details) VALUES($1,$2,'TIMETABLE','DRAFT_CLONED_FROM_PUBLISHED',$3,$4::jsonb)",
      [actor.id, actor.role, id, JSON.stringify({ sourceVersionId: sourceId, slots: source.rows.length, createdBlank: !sourceId })]);
    return { versionId: id, sourceVersionId: sourceId, status: "DRAFT", slots: source.rows.length };
  });
}

async function listDrafts(actor) {
  const access = await refs();
  if(!canManage(actor, access)) throw forbidden();
  const r=actor.role===FORM_TEACHER
    ? await query("SELECT v.id,v.title,v.status,v.created_at,count(s.id)::int AS slots FROM tt_versions v LEFT JOIN tt_slots s ON s.version_id=v.id WHERE v.status='DRAFT' AND v.created_by=$1 GROUP BY v.id ORDER BY v.created_at DESC",[actor.id])
    : await query("SELECT v.id,v.title,v.status,v.created_at,count(s.id)::int AS slots FROM tt_versions v LEFT JOIN tt_slots s ON s.version_id=v.id WHERE v.status='DRAFT' GROUP BY v.id ORDER BY v.created_at DESC");
  return {drafts:r.rows};
}
/* Previous-version history and restore. A published version is immutable (migration 0009 trigger), so "restore"
   never edits it: it clones the chosen version into a NEW draft. The clone goes through saveDraft, so every class,
   subject, active-teacher, assignment and clash rule is re-checked against today's school data before it can be
   published. Nothing already published is changed. */
async function listVersions(actor) {
  const access = await refs();
  if(!canManage(actor, access)) throw forbidden();
  const r=await query("SELECT v.id,v.title,v.status,v.created_at,v.published_at,count(s.id)::int AS slots FROM tt_versions v LEFT JOIN tt_slots s ON s.version_id=v.id WHERE v.status IN ('PUBLISHED','ARCHIVED') GROUP BY v.id ORDER BY v.published_at DESC NULLS LAST, v.created_at DESC LIMIT 30");
  return {versions:r.rows};
}
async function restoreVersion(actor, input) {
  if(!MANAGERS.includes(actor.role)) throw forbidden();
  const id=clean(input.versionId,100);
  if(!id) throw bad("Choose the timetable version to restore.");
  const v=await query("SELECT id,title,status FROM tt_versions WHERE id=$1",[id]);
  if(!v.rows.length) throw new FeesError(404,"Timetable version not found.","NOT_FOUND");
  if(v.rows[0].status==="DRAFT") throw new FeesError(409,"That is already a draft. Open it from the drafts list.","ALREADY_DRAFT");
  const s=await query("SELECT id,day_of_week,period_no,starts_at::text,ends_at::text,class_arm_id,subject_id,teacher_id,room FROM tt_slots WHERE version_id=$1 ORDER BY day_of_week,period_no,class_arm_id",[id]);
  if(!s.rows.length) throw bad("That version has no periods to restore.");
  const slots=s.rows.map(mapSlot).map(function(x){delete x.id;return x;});   // fresh slot ids: the originals are primary keys
  let saved;
  try {
    saved=await saveDraft(actor,{title:("Restored: "+(v.rows[0].title||"School timetable")).slice(0,100),slots});
  } catch(e) {
    if(e instanceof FeesError && e.status===400) throw new FeesError(409,"This version can no longer be restored as it is: "+e.message+" Create a new draft instead.","RESTORE_INVALID");
    throw e;
  }
  await query("INSERT INTO audit_events(actor_id,actor_role,category,action,subject,details) VALUES($1,$2,'TIMETABLE','DRAFT_RESTORED_FROM',$3,$4::jsonb)",[actor.id,actor.role,saved.versionId,JSON.stringify({sourceVersionId:id,sourceStatus:v.rows[0].status,slots:saved.slots})]);
  return Object.assign({restoredFrom:id},saved);
}
module.exports={getTimetable,getClassTimetable,saveDraft,getDraft,publish,listDrafts,listVersions,restoreVersion,clonePublishedForEdit,validateTimetableOverlaps};
