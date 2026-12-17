"use strict";
const crypto = require("crypto");
const { query, withTransaction } = require("./_db");
const { FeesError } = require("./_fees-service");

const STAFF_ROLES = ["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR","TEACHER","ACCOUNTANT","PROPRIETOR"];
const SCHOOLWIDE = ["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR"];
const fail = (status, message, code) => new FeesError(status, message, code || "BAD_INPUT");
const clean = (v,n) => String(v == null ? "" : v).trim().slice(0,n);

async function loadScope() {
  const r = await query("SELECT state->'users' AS users,state->'teacherAssignments' AS ta,state->'formTeacherAssignments' AS fta FROM school_state WHERE id=1");
  const s = r.rows[0] || {};
  return {
    users: Array.isArray(s.users) ? s.users.filter(u => u && u.active && STAFF_ROLES.includes(u.role)) : [],
    ta: Array.isArray(s.ta) ? s.ta.filter(a => a && a.active) : [],
    fta: Array.isArray(s.fta) ? s.fta.filter(a => a && a.active) : []
  };
}
function sharedClassIds(scope, userId) {
  const ids = new Set();
  scope.ta.filter(a => a.teacherId === userId).forEach(a => ids.add(a.classArmId));
  scope.fta.filter(a => a.teacherId === userId).forEach(a => ids.add(a.classArmId));
  return ids;
}
function canMessage(actor, recipient, scope) {
  if (actor.id === recipient.id) return true;
  if (SCHOOLWIDE.includes(actor.role)) return true;
  if (actor.role !== "TEACHER") return false;
  const mine = sharedClassIds(scope, actor.id);
  const theirs = sharedClassIds(scope, recipient.id);
  for (const id of mine) if (theirs.has(id)) return true;
  return false;
}
async function send(actor, input) {
  const rawSubject = String(input.subject == null ? "" : input.subject).trim();
  const rawBody = String(input.body == null ? "" : input.body).trim();
  if (!rawSubject || !rawBody) throw fail(400,"A subject and message are required.");
  if (rawSubject.length > 160) throw fail(400,"Subjects must be 160 characters or fewer.");
  if (rawBody.length > 5000) throw fail(400,"Messages must be 5,000 characters or fewer.");
  const subject = rawSubject, body = rawBody;
  const scope = await loadScope();
  const active = new Map(scope.users.map(u => [u.id,u]));
  let recipients;
  if (input.audience === "ALL_STAFF") {
    if (!SCHOOLWIDE.includes(actor.role)) throw fail(403,"Only school leadership can message all staff.","FORBIDDEN");
    recipients = scope.users.filter(u => u.id !== actor.id);
  } else {
    const ids = Array.isArray(input.recipientIds) ? Array.from(new Set(input.recipientIds.map(x=>clean(x,100)).filter(Boolean))) : [];
    if (!ids.length || ids.length > 100) throw fail(400,"Select between 1 and 100 staff recipients.");
    recipients = ids.map(id => active.get(id)).filter(Boolean);
    if (recipients.length !== ids.length) throw fail(400,"One or more recipients are not active staff members.");
    if (recipients.some(u => !canMessage(actor,u,scope))) throw fail(403,"You can message only staff members within your authorized school scope.","FORBIDDEN");
  }
  if (!recipients.length) throw fail(400,"There are no eligible staff recipients.");
  const id = "msg_" + crypto.randomBytes(12).toString("hex");
  await withTransaction(async c => {
    await c.query("INSERT INTO staff_messages(id,sender_id,subject,body) VALUES($1,$2,$3,$4)",[id,actor.id,subject,body]);
    for (const recipient of recipients) {
      await c.query("INSERT INTO staff_message_recipients(message_id,recipient_id) VALUES($1,$2)",[id,recipient.id]);
      const deliveryId = "dlv_" + crypto.randomBytes(10).toString("hex");
      await c.query("INSERT INTO staff_message_deliveries(id,message_id,recipient_id,channel,status,idempotency_key) VALUES($1,$2,$3,'IN_APP','DELIVERED',$4)",[deliveryId,id,recipient.id,id+":"+recipient.id+":IN_APP"]);
    }
    await c.query("INSERT INTO audit_events(actor_id,actor_role,category,action,subject,details) VALUES($1,$2,'COMMUNICATIONS','STAFF_MESSAGE_SENT',$3,$4::jsonb)",[actor.id,actor.role,id,JSON.stringify({recipientCount:recipients.length})]);
  });
  return { messageId:id, recipients:recipients.length, channel:"IN_APP", status:"DELIVERED" };
}
async function inbox(actor, includeArchived) {
  const scope = await loadScope();
  const names = new Map(scope.users.map(u=>[u.id,clean(u.name||u.username||"Staff member",120)]));
  const r = await query(
    "SELECT m.id,m.sender_id,m.subject,m.body,m.created_at,r.read_at,r.archived_at " +
    "FROM staff_message_recipients r JOIN staff_messages m ON m.id=r.message_id " +
    "WHERE r.recipient_id=$1 AND ($2::boolean OR r.archived_at IS NULL) ORDER BY m.created_at DESC LIMIT 200",
    [actor.id,!!includeArchived]
  );
  return { messages:r.rows.map(m=>({id:m.id,senderId:m.sender_id,senderName:names.get(m.sender_id)||"Former staff member",subject:m.subject,body:m.body,createdAt:m.created_at,readAt:m.read_at,archivedAt:m.archived_at})) };
}
async function sent(actor) {
  const scope = await loadScope();
  const names = new Map(scope.users.map(u=>[u.id,clean(u.name||u.username||"Staff member",120)]));
  const r = await query("SELECT m.id,m.subject,m.body,m.created_at,count(r.recipient_id)::int AS recipients FROM staff_messages m LEFT JOIN staff_message_recipients r ON r.message_id=m.id WHERE m.sender_id=$1 GROUP BY m.id ORDER BY m.created_at DESC LIMIT 100",[actor.id]);
  return { messages:r.rows.map(m=>({id:m.id,subject:m.subject,body:m.body,createdAt:m.created_at,recipients:m.recipients})) };
}
async function updateRecipient(actor, messageId, action) {
  const field = action === "read" ? "read_at" : "archived_at";
  if (action !== "read" && action !== "archive") throw fail(400,"Unknown message action.");
  const r = await query("UPDATE staff_message_recipients SET "+field+"=COALESCE("+field+",NOW()) WHERE message_id=$1 AND recipient_id=$2 RETURNING message_id",[clean(messageId,100),actor.id]);
  if (!r.rows.length) throw fail(404,"Message not found.","NOT_FOUND");
  return {messageId:r.rows[0].message_id,action,ok:true};
}
async function recipients(actor) {
  const scope=await loadScope();
  return { recipients:scope.users.filter(u=>u.id!==actor.id && canMessage(actor,u,scope)).map(u=>({id:u.id,name:clean(u.name||u.username||"Staff member",120),role:u.role})) };
}
module.exports={send,inbox,sent,updateRecipient,recipients,canMessage,sharedClassIds,STAFF_ROLES};
