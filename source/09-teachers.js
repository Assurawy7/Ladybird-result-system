/* ==========================================================================
   09 - TEACHERS + ASSIGNMENTS
   ========================================================================== */

function renderTeachersView(){
  var user = state.currentUser;
  assertPermission(isWholeSchoolRole(user.role), "Only Admin/Principal can manage teachers.");
  var tab = (state.viewParams||{}).tab || "list";

  var tabs = [["list","Teachers"],["subject-assign","Subject Assignments"],["form-assign","Form Teacher Assignments"]];
  var tabHtml = tabs.map(function(t){
    return '<button class="tab-btn'+(tab===t[0]?' active':'')+'" onclick="switchTeacherTab(\''+t[0]+'\')">'+t[1]+'</button>';
  }).join("");

  var body = tab==="list" ? renderTeacherList() : tab==="subject-assign" ? renderSubjectAssignments() : renderFormAssignments();

  return '<div class="page-header"><h2>Teachers &amp; Assignments</h2><p>Manage teacher accounts and their class/subject assignments.</p></div>'+
    '<div class="tab-bar">'+tabHtml+'</div>'+ body;
}
function switchTeacherTab(t){ goto("teachers",{ tab: t }); }
function filterTeacherStatus(value){ state.viewParams = Object.assign({},state.viewParams||{},{teacherStatusFilter:value}); renderApp(); }
function filterAssignmentSession(value){
  var terms=state.terms.filter(function(t){return value==="all" || t.sessionId===value;});
  state.viewParams=Object.assign({},state.viewParams||{},{assignmentSessionId:value,assignmentTermId:value==="all"?"all":(terms.length?terms[0].id:"all")});
  renderApp();
}
function filterAssignmentTerm(value){ state.viewParams=Object.assign({},state.viewParams||{},{assignmentTermId:value}); renderApp(); }
function previousAssignmentTerm(sessionId,termId){
  var terms=state.terms.filter(function(t){return t.sessionId===sessionId;});
  var index=terms.findIndex(function(t){return t.id===termId;});
  return index>0?terms[index-1]:null;
}
function openTeacherProfile(teacherId){
  var t=byId(state.users,teacherId); if(!t) return;
  var subjects=state.teacherAssignments.filter(function(a){return a.teacherId===teacherId;});
  var forms=state.formTeacherAssignments.filter(function(a){return a.teacherId===teacherId;});
  var activeSubjects=subjects.filter(function(a){return a.active && a.sessionId===state.currentSessionId && a.termId===state.currentTermId;});
  var activeClasses=new Set(activeSubjects.map(function(a){return a.classArmId;})).size;
  var activeForms=forms.filter(function(a){return a.active && a.sessionId===state.currentSessionId;}).length;
  var rows=subjects.map(function(a){return '<tr><td>'+escapeHtml(subjectName(a.subjectId))+'</td><td>'+escapeHtml(classArmName(a.classArmId))+'</td><td>'+escapeHtml(sessionName(a.sessionId)||"Legacy")+'</td><td>'+escapeHtml(termName(a.termId)||"—")+'</td><td>'+(a.active?'Active':'Historical')+'</td></tr>';}).join("");
  var formRows=forms.map(function(a){return '<tr><td>'+escapeHtml(classArmName(a.classArmId))+'</td><td>'+escapeHtml(sessionName(a.sessionId)||"Legacy")+'</td><td>'+(a.active?'Active':'Historical')+'</td></tr>';}).join("");
  var html='<div class="modal-header"><h3>'+escapeHtml(t.name)+' — Teacher Profile</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p><strong>Username:</strong> '+escapeHtml(t.username)+' · <strong>Status:</strong> '+(t.active!==false?'Active':'Inactive')+'</p><div class="stats-grid"><div><strong>'+activeSubjects.length+'</strong><span>Active subject assignments</span></div><div><strong>'+activeClasses+'</strong><span>Classes taught</span></div><div><strong>'+activeForms+'</strong><span>Form classes</span></div></div>'+
    '<h4>Subject assignment history ('+subjects.length+')</h4><div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Class</th><th>Session</th><th>Term</th><th>Status</th></tr></thead><tbody>'+(rows||'<tr><td colspan="5">No subject assignments.</td></tr>')+'</tbody></table></div>'+
    '<h4>Form-class history ('+forms.length+')</h4><div class="table-wrap"><table class="data-table"><thead><tr><th>Class</th><th>Session</th><th>Status</th></tr></thead><tbody>'+(formRows||'<tr><td colspan="3">No form assignments.</td></tr>')+'</tbody></table></div></div>';
  openModal(html,{wide:true});
}
function renderTeacherList(){
  var filter = (state.viewParams||{}).teacherStatusFilter || "all";
  var teachers = state.users.filter(function(u){ return u.role==="TEACHER" && (filter==="all" || (filter==="active" ? u.active!==false : u.active===false)); });
  var activeTeacherCount=(state.users||[]).filter(function(u){return u.role==="TEACHER" && u.active!==false;}).length;
  var activeSubjectAssignments=(state.teacherAssignments||[]).filter(function(a){return a.active && a.sessionId===state.currentSessionId && a.termId===state.currentTermId;}).length;
  var activeFormAssignments=(state.formTeacherAssignments||[]).filter(function(a){return a.active && a.sessionId===state.currentSessionId;}).length;
  var workloadHtml='<div class="card"><div class="stats-grid"><div><strong>'+activeTeacherCount+'</strong><span>Active teachers</span></div><div><strong>'+activeSubjectAssignments+'</strong><span>Subject assignments</span></div><div><strong>'+activeFormAssignments+'</strong><span>Form-class assignments</span></div></div></div>';
  var rows = teachers.map(function(t){
    var subjCount = state.teacherAssignments.filter(function(a){return a.teacherId===t.id && a.active && a.sessionId===state.currentSessionId && a.termId===state.currentTermId;}).length;
    var formCount = state.formTeacherAssignments.filter(function(a){return a.teacherId===t.id && a.active && a.sessionId===state.currentSessionId;}).length;
    return '<tr><td><span class="avatar-sm">'+escapeHtml(t.name.split(" ").map(function(w){return w[0];}).slice(0,2).join(""))+'</span> '+escapeHtml(t.name)+'</td>'+
      '<td>'+escapeHtml(t.username)+'</td><td>'+subjCount+' subject assignment(s)</td><td>'+formCount+' form class(es)</td>'+
      '<td><span class="status-badge status-'+(t.active!==false?'active':'inactive')+'">'+(t.active!==false?'Active':'Inactive')+'</span></td>'+
      '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="openTeacherProfile(\''+t.id+'\')">Profile</button><button class="btn btn-sm btn-ghost" onclick="openTeacherForm(\''+t.id+'\')">Edit</button><button class="btn btn-sm btn-ghost" onclick="openStaffContactForm(\''+t.id+'\')">Contact</button>'+
        '<button class="btn btn-sm btn-ghost" onclick="toggleTeacherActive(\''+t.id+'\')">'+(t.active?'Deactivate':'Activate')+'</button>'+
        '<span class="muted small">History retained</span></td></tr>';
  }).join("");
  return workloadHtml+'<div class="card">'+
    '<div class="card-header"><h3>Teachers</h3><div class="header-actions"><select class="field-input field-input-sm" onchange="filterTeacherStatus(this.value)"><option value="all"'+(filter==="all"?" selected":"")+'>All teachers</option><option value="active"'+(filter==="active"?" selected":"")+'>Active</option><option value="inactive"'+(filter==="inactive"?" selected":"")+'>Inactive</option></select><button class="btn btn-primary btn-sm" onclick="openTeacherForm(null)">'+ICONS("plus")+' Add Teacher</button></div></div>'+
    (rows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Username</th><th>Subjects</th><th>Form Class</th><th>Status</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>' : '<div class="empty-state"><h3>No teachers yet</h3></div>')+
    '</div>';
}

function openTeacherForm(teacherId){
  var t = teacherId ? byId(state.users, teacherId) : null;
  var html = ''+
  '<div class="modal-header"><h3>'+(t?"Edit Teacher":"Add Teacher")+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
  '<div class="modal-body">'+
    '<div class="form-grid">'+
      '<div><label class="field-label">Full Name *</label><input class="field-input" id="t-name" value="'+escapeHtml(t?t.name:'')+'"/></div>'+
      '<div><label class="field-label">Username *</label><input class="field-input" id="t-username" value="'+escapeHtml(t?t.username:'')+'" '+(t?'disabled':'')+'/></div>'+
      '<div><label class="field-label">Password '+(t?'(leave blank to keep unchanged)':'*')+'</label><input class="field-input" type="password" autocomplete="new-password" id="t-password" placeholder="'+(t?'unchanged':'e.g. demo123')+'"/></div>'+
    '</div>'+
  '</div>'+
  '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button>'+
  '<button class="btn btn-primary" onclick="saveTeacherForm('+(t?"'"+t.id+"'":"null")+')">Save</button></div>';
  openModal(html);
}
function saveTeacherForm(teacherId){
  var name = el("t-name").value.trim();
  var username = el("t-username").value.trim().toLowerCase();
  var password = el("t-password").value;
  if (!name || !username){ toast("Name and username are required.", "error"); return; }
  if (!teacherId){
    if (state.users.some(function(u){return u.username.toLowerCase()===username;})){ toast("That username is already taken.", "error"); return; }
    if (!password){ toast("Please set a password for the new teacher.", "error"); return; }
    state.users.push({ id: uid("user"), username:username, password:password, name:name, role:"TEACHER", photo:"", signature:"", active:true });
    addAudit(state, "Teacher created", name);
    toast("Teacher added.");
  } else {
    var t = byId(state.users, teacherId);
    t.name = name; if (password) t.password = password;
    addAudit(state, "Teacher edited", name);
    toast("Teacher updated.");
  }
  closeModal(); scheduleSave(); renderApp();
}
function toggleTeacherActive(teacherId){
  var t = byId(state.users, teacherId);
  t.active = !t.active;
  addAudit(state, t.active?"Teacher activated":"Teacher deactivated", t.name);
  scheduleSave(); renderApp();
}
function deleteTeacher(teacherId){
  var t=byId(state.users,teacherId); if(!t) return;
  if(!window.confirm("Deactivate "+t.name+"'s account? Historical scores and assignments will be retained.")) return;
  if(t.active!==false) toggleTeacherActive(teacherId);
}

function openSubjectTeacherAssignments(teacherId,sessionId,termId){
  var teacher=byId(state.users,teacherId); if(!teacher) return;
  var assignments=state.teacherAssignments.filter(function(a){
    return a.teacherId===teacherId && (sessionId==="all" || a.sessionId===sessionId) && (termId==="all" || a.termId===termId);
  }).sort(function(a,b){
    return String(subjectName(a.subjectId)).localeCompare(String(subjectName(b.subjectId))) || String(classArmName(a.classArmId)).localeCompare(String(classArmName(b.classArmId)));
  });
  var rows=assignments.map(function(a){
    var su=byId(state.subjects,a.subjectId), ca=byId(state.classArms,a.classArmId), term=byId(state.terms,a.termId);
    return '<tr><td>'+escapeHtml(su?su.name:"—")+'</td><td>'+escapeHtml(ca?ca.name:"—")+'</td><td>'+escapeHtml(term?term.name:"—")+'</td><td>'+escapeHtml(sessionName(a.sessionId)||"Legacy")+'</td><td><span class="status-badge status-'+(a.active?'active':'inactive')+'">'+(a.active?'Active':'Paused / unassigned')+'</span></td><td class="actions-cell">'+
      '<button class="btn btn-sm btn-ghost" onclick="toggleAssignment(\''+a.id+'\',\'subject\');openSubjectTeacherAssignments(\''+teacherId+'\',\''+sessionId+'\',\''+termId+'\')">'+(a.active?'Pause':'Reactivate')+'</button>'+
      '<button class="btn btn-sm btn-ghost" onclick="removeAssignment(\''+a.id+'\',\'subject\');openSubjectTeacherAssignments(\''+teacherId+'\',\''+sessionId+'\',\''+termId+'\')">Unassign</button></td></tr>';
  }).join("");
  openModal('<div class="modal-header"><div><h3>'+escapeHtml(teacher.name)+' — Subject Assignments</h3><p class="muted small">'+assignments.length+' assignment record(s); historical records are retained.</p></div><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div><div class="modal-body"><div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Class / Arm</th><th>Term</th><th>Session</th><th>Status</th><th>Actions</th></tr></thead><tbody>'+(rows||'<tr><td colspan="6">No assignments for this period.</td></tr>')+'</tbody></table></div></div>',{wide:true});
}
function copyPreviousTermAssignments(){
  assertPermission(isWholeSchoolRole(state.currentUser.role),"Only school administrators can copy subject assignments.");
  var targetSession=state.currentSessionId, targetTerm=state.currentTermId;
  var previous=previousAssignmentTerm(targetSession,targetTerm);
  if(!previous){toast("There is no earlier term in this session to copy.","error");return;}
  var source=state.teacherAssignments.filter(function(a){return a.sessionId===targetSession && a.termId===previous.id && a.active!==false;});
  if(!source.length){toast("The previous term has no active subject assignments to copy.","warn");return;}
  if(!window.confirm("Copy the previous term's active subject assignments into "+termName(targetTerm)+"? Existing assignments will be kept and duplicates skipped.")) return;
  var created=0,skipped=0,conflicts=0,invalid=0;
  var invalidReasons={teacher:0,subject:0,classArm:0,section:0};
  source.forEach(function(a){
    var teacher=byId(state.users,a.teacherId),su=byId(state.subjects,a.subjectId),ca=byId(state.classArms,a.classArmId);
    if(!teacher || teacher.role!=="TEACHER" || teacher.active===false){invalid++;invalidReasons.teacher++;return;}
    if(!su || su.active===false){invalid++;invalidReasons.subject++;return;}
    if(!ca || ca.active===false){invalid++;invalidReasons.classArm++;return;}
    if((su.sectionIds||[]).indexOf(ca.sectionId)<0){invalid++;invalidReasons.section++;return;}
    var existing=state.teacherAssignments.filter(function(x){return x.sessionId===targetSession && x.termId===targetTerm && x.subjectId===a.subjectId && x.classArmId===a.classArmId;});
    if(existing.some(function(x){return x.teacherId===a.teacherId;})){skipped++;return;}
    var activeExisting=existing.filter(function(x){return x.active!==false;});
    if(activeExisting.length && !a.coTeaching){conflicts++;return;}
    if(activeExisting.length) activeExisting.forEach(function(x){x.coTeaching=true;});
    state.teacherAssignments.push({id:uid("ta"),teacherId:a.teacherId,subjectId:a.subjectId,classArmId:a.classArmId,sessionId:targetSession,termId:targetTerm,active:true,coTeaching:!!a.coTeaching || !!activeExisting.length});
    created++;
  });
  addAudit(state,"Previous term assignments copied",termName(previous.id)+" → "+termName(targetTerm)+": "+created+" created, "+skipped+" skipped, "+conflicts+" conflict(s), "+invalid+" invalid");
  var invalidDetail=invalid?" Invalid: "+invalidReasons.teacher+" teacher, "+invalidReasons.subject+" subject, "+invalidReasons.classArm+" class, "+invalidReasons.section+" section mismatch.":"";
  toast(created+" assignment(s) copied"+(skipped?", "+skipped+" already existed":"")+(conflicts?", "+conflicts+" conflict(s) blocked":"")+(invalid?", "+invalid+" invalid assignment(s) skipped.":"")+(invalidDetail?invalidDetail:""));
  scheduleSave(); renderApp();
}
function renderSubjectAssignments(){
  var selectedSession=(state.viewParams||{}).assignmentSessionId || state.currentSessionId;
  var selectedTerm=(state.viewParams||{}).assignmentTermId || (selectedSession===state.currentSessionId?state.currentTermId:"all");
  var visibleAssignments=state.teacherAssignments.filter(function(a){
    return (selectedSession==="all" || a.sessionId===selectedSession) && (selectedTerm==="all" || a.termId===selectedTerm);
  });
  var teacherIds=Array.from(new Set(visibleAssignments.map(function(a){return a.teacherId;})));
  var rows=teacherIds.map(function(teacherId){
    var teacher=byId(state.users,teacherId);
    var records=visibleAssignments.filter(function(a){return a.teacherId===teacherId;});
    var activeCount=records.filter(function(a){return a.active!==false;}).length;
    return '<div class="card sa-teacher-assignment-card"><div class="card-header"><div><strong>'+escapeHtml(teacher?teacher.name:"Unknown teacher")+'</strong><p class="muted small">'+records.length+' assignment(s) · '+activeCount+' active</p></div><button class="btn btn-sm btn-secondary" onclick="openSubjectTeacherAssignments(\''+teacherId+'\',\''+selectedSession+'\',\''+selectedTerm+'\')">View assignments</button></div></div>';
  }).join("");
  var teachers=state.users.filter(function(u){return u.role==="TEACHER" && u.active!==false;});
  var teacherOptions=teachers.map(function(t){return '<option value="'+t.id+'">'+escapeHtml(t.name)+'</option>';}).join("");
  var subjectChecks=state.sections.map(function(section){
    var subjects=state.subjects.filter(function(s){return s.active!==false && (s.sectionIds||[]).indexOf(section.id)>-1;});
    var checks=subjects.map(function(s){return '<label class="check-chip"><input type="checkbox" class="sa-subject-check" value="'+s.id+'"/> '+escapeHtml(s.name)+'</label>';}).join("");
    return '<div class="sa-section-subject-group"><h4>'+escapeHtml(section.name)+'</h4><div class="check-chip-group">'+(checks||'<span class="muted small">No subjects for this section.</span>')+'</div></div>';
  }).join("");
  var classChecks=state.classArms.filter(function(c){return c.active!==false;}).map(function(c){return '<label class="check-chip"><input type="checkbox" class="sa-class-check" value="'+c.id+'"/> '+escapeHtml(c.name)+'</label>';}).join("");
  var sessionTerms=state.terms.filter(function(t){return selectedSession==="all" || t.sessionId===selectedSession;});
  var termOptions=sessionTerms.map(function(t){return '<option value="'+t.id+'"'+(selectedTerm===t.id?' selected':'')+'>'+escapeHtml(termName(t.id)||t.name)+' · '+escapeHtml(sessionName(t.sessionId)||"")+'</option>';}).join("");
  var previous=selectedSession===state.currentSessionId && selectedTerm===state.currentTermId?previousAssignmentTerm(state.currentSessionId,state.currentTermId):null;
  var copyButton=previous?'<button class="btn btn-secondary btn-sm" onclick="copyPreviousTermAssignments()">Copy previous term assignments</button>':'';
  return '<div class="card">'+
    '<div class="card-header"><h3>Assign Teacher → Subject(s) → Class(es) → Term(s)</h3><div class="header-actions"><select class="field-input field-input-sm" aria-label="Assignment session" onchange="filterAssignmentSession(this.value)">'+state.sessions.map(function(x){return '<option value="'+x.id+'"'+(selectedSession===x.id?" selected":"")+'>'+escapeHtml(x.name)+'</option>';}).join("")+'<option value="all"'+(selectedSession==="all"?" selected":"")+' >All sessions</option></select>'+
    '<select class="field-input field-input-sm" aria-label="Assignment term" onchange="filterAssignmentTerm(this.value)"><option value="all"'+(selectedTerm==="all"?" selected":"")+'>All terms</option>'+termOptions+'</select>'+copyButton+'</div></div>'+
    '<p class="muted small">Choose a session and term to review assignments for that period. Copying brings active assignments from the immediately previous term into the current term; existing records are not overwritten.</p>'+
    '<label class="field-label">Teacher</label><select class="field-input" id="sa-teacher">'+teacherOptions+'</select>'+
    '<label class="field-label" style="margin-top:12px">Subject(s), grouped by section</label><div class="sa-section-subject-list">'+subjectChecks+'</div>'+
    '<label class="field-label" style="margin-top:12px">Class(es)/Arm(s)</label><div class="check-chip-group">'+classChecks+'</div>'+
    '<label class="field-label" style="margin-top:12px">Term(s) to assign in the current session</label><div class="check-chip-group">'+state.terms.filter(function(t){return t.sessionId===state.currentSessionId;}).map(function(t){return '<label class="check-chip"><input type="checkbox" class="sa-term-check" value="'+t.id+'" '+(t.id===state.currentTermId?'checked':'')+'/> '+escapeHtml(t.name)+'</label>';}).join("")+'</div><label class="checkbox-row"><input type="checkbox" id="sa-coteach"/> Allow co-teaching where this subject/class already has an assigned teacher</label>'+
    '<button class="btn btn-primary" style="margin-top:14px" onclick="addSubjectAssignment()">Assign</button>'+
    (rows?'<div style="margin-top:20px"><h3>Teacher assignment list</h3>'+rows+'</div>':'<div class="empty-state"><h3>No assignments for this session and term</h3></div>')+
  '</div>';
}
function addSubjectAssignment(){
  var teacherId = el("sa-teacher").value;
  var teacher = byId(state.users, teacherId);
  var subjectIds = Array.from(new Set(qsa(".sa-subject-check:checked").map(function(c){return c.value;})));
  var classArmIds = qsa(".sa-class-check:checked").map(function(c){return c.value;});
  var termIds = qsa(".sa-term-check:checked").map(function(c){return c.value;});
  var allowCoTeaching = !!(el("sa-coteach") && el("sa-coteach").checked);
  if (!teacher || teacher.role!=="TEACHER" || teacher.active===false){ toast("Choose an active teacher.","error"); return; }
  if (!subjectIds.length || !classArmIds.length || !termIds.length){ toast("Select at least one subject, one class, and one term.","error"); return; }
  var invalid = [];
  subjectIds.forEach(function(subjectId){
    var su=byId(state.subjects,subjectId);
    if(!su || su.active===false) invalid.push("Inactive or missing subject");
    classArmIds.forEach(function(classArmId){
      var ca=byId(state.classArms,classArmId);
      if(!ca || !ca.active){ invalid.push("Inactive or missing class"); return; }
      if(ca.departmentId){var dept=byId(state.departments,ca.departmentId);if(!dept || dept.sectionId!==ca.sectionId) invalid.push(ca.name+" has a department outside its section");}
      if(su && (su.sectionIds||[]).indexOf(ca.sectionId)<0) invalid.push((su.name||"Subject")+" does not apply to "+ca.name);
      // Department-specific subjects are assigned to the class as a whole; student department membership filters visibility within mixed classes.
    });
  });
  termIds.forEach(function(termId){
    var term=byId(state.terms,termId);
    if(!term || term.sessionId!==state.currentSessionId) invalid.push("Selected term does not belong to the current session");
  });
  if(invalid.length){ toast(Array.from(new Set(invalid)).slice(0,2).join("; "),"error"); return; }
  var created=0, skipped=0, conflicts=0;
  subjectIds.forEach(function(subjectId){
    classArmIds.forEach(function(classArmId){
      termIds.forEach(function(termId){
        var existing=state.teacherAssignments.filter(function(a){return a.active && a.subjectId===subjectId && a.classArmId===classArmId && a.sessionId===state.currentSessionId && a.termId===termId;});
        if(existing.some(function(a){return a.teacherId===teacherId;})){skipped++;return;}
        if(existing.length && !allowCoTeaching){conflicts++;return;}
        if(existing.length) existing.forEach(function(a){a.coTeaching=true;});
        state.teacherAssignments.push({id:uid("ta"),teacherId:teacherId,subjectId:subjectId,classArmId:classArmId,sessionId:state.currentSessionId,termId:termId,active:true,coTeaching:!!existing.length || allowCoTeaching});
        created++;
      });
    });
  });
  addAudit(state,"Bulk teacher assignment",userName(teacherId)+" -> "+created+" assignment(s) created"+(conflicts?", "+conflicts+" conflict(s) blocked":""));
  toast(created+" assignment(s) created"+(skipped?", "+skipped+" duplicate(s) skipped":"")+(conflicts?", "+conflicts+" conflict(s) blocked":"")+".");
  scheduleSave(); renderApp();
}
function toggleAssignment(id, kind){
  var arr = kind==="subject" ? state.teacherAssignments : state.formTeacherAssignments;
  var a = byId(arr, id); if(!a) return;
  if(!a.active){
    var teacher=byId(state.users,a.teacherId), cls=byId(state.classArms,a.classArmId);
    if(!teacher || teacher.active===false || !cls || cls.active===false){toast("Cannot reactivate: the teacher or class is inactive or missing.","error");return;}
    if(kind==="subject"){
      var su=byId(state.subjects,a.subjectId), term=byId(state.terms,a.termId);
      if(!su || !su.active || !term || term.sessionId!==a.sessionId || (su.sectionIds||[]).indexOf(cls.sectionId)<0){toast("Cannot reactivate: the subject, class section or academic period is no longer valid.","error");return;}
      var conflict=state.teacherAssignments.some(function(x){return x.id!==a.id && x.active && x.subjectId===a.subjectId && x.classArmId===a.classArmId && x.sessionId===a.sessionId && x.termId===a.termId && x.teacherId!==a.teacherId;});
      if(conflict && !a.coTeaching){toast("Another teacher already owns this subject/class/term. Enable co-teaching or resolve the conflict first.","error");return;}
    }
  }
  a.active = !a.active;
  addAudit(state, "Assignment "+(a.active?"activated":"deactivated"), id);
  scheduleSave(); renderApp();
}
function removeAssignment(id, kind){
  var arr = kind==="subject" ? state.teacherAssignments : state.formTeacherAssignments;
  var a = byId(arr,id); if(!a) return;
  if(!window.confirm("Deactivate this assignment? Its historical record will be retained.")) return;
  a.active=false;
  addAudit(state,"Assignment unassigned",id);
  scheduleSave(); renderApp();
}

function renderFormAssignments(){
  var teachers = state.users.filter(function(u){return u.role==="TEACHER" && u.active!==false;});
  var selectedSession = (state.viewParams||{}).formAssignmentSessionId || state.currentSessionId;
  var rows = state.formTeacherAssignments.filter(function(a){return selectedSession==="all" || a.sessionId===selectedSession;}).map(function(a){
    var t = byId(state.users, a.teacherId), ca = byId(state.classArms, a.classArmId);
    return '<tr><td>'+escapeHtml(t?t.name:"—")+'</td><td>'+escapeHtml(ca?ca.name:"—")+'</td>'+
      '<td>'+escapeHtml(sessionName(a.sessionId)||"Legacy")+'</td><td><span class="status-badge status-'+(a.active?'active':'inactive')+'">'+(a.active?'Active':'Inactive')+'</span></td>'+
      '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="toggleAssignment(\''+a.id+'\',\'form\')">'+(a.active?'Deactivate':'Activate')+'</button>'+
      '<span class="muted small">History retained</span></td></tr>';
  }).join("");
  var teacherOptions = teachers.map(function(t){return '<option value="'+t.id+'">'+escapeHtml(t.name)+'</option>';}).join("");
  var classOptions = state.classArms.filter(function(c){return c.active;}).map(function(c){return '<option value="'+c.id+'">'+escapeHtml(c.name)+'</option>';}).join("");
  return '<div class="card">'+
    '<div class="card-header"><h3>Assign Form Teacher &rarr; Class</h3><select class="field-input field-input-sm" onchange="state.viewParams=Object.assign({},state.viewParams||{},{formAssignmentSessionId:this.value});renderApp()">'+state.sessions.map(function(x){return '<option value="'+x.id+'"'+(selectedSession===x.id?" selected":"")+'>'+escapeHtml(x.name)+'</option>';}).join("")+'<option value="all"'+(selectedSession==="all"?" selected":"")+'>All sessions</option></select></div>'+
    '<div class="form-grid form-grid-3">'+
      '<div><label class="field-label">Teacher</label><select class="field-input" id="fa-teacher">'+teacherOptions+'</select></div>'+
      '<div><label class="field-label">Class/Arm</label><select class="field-input" id="fa-class">'+classOptions+'</select></div>'+
      '<div style="display:flex;align-items:flex-end"><button class="btn btn-primary btn-block" onclick="addFormAssignment()">Assign</button></div>'+
    '</div>'+
    (rows ? '<div class="table-wrap" style="margin-top:16px"><table class="data-table"><thead><tr><th>Teacher</th><th>Class</th><th>Session</th><th>Status</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>' : '<div class="empty-state"><h3>No form teacher assignments yet</h3></div>')+
  '</div>';
}
function addFormAssignment(){
  var teacherId = el("fa-teacher").value, classArmId = el("fa-class").value;
  var teacher=byId(state.users,teacherId), cls=byId(state.classArms,classArmId);
  if(!teacher || teacher.role!=="TEACHER" || teacher.active===false || !cls || cls.active===false){toast("Choose an active teacher and active class.","error");return;}
  var dup = state.formTeacherAssignments.some(function(a){ return a.active && a.classArmId===classArmId && a.sessionId===state.currentSessionId; });
  if (dup && !window.confirm("This class already has an active Form Teacher. Assign an additional one?")) return;
  state.formTeacherAssignments.push({ id: uid("fta"), teacherId:teacherId, classArmId:classArmId, sessionId: state.currentSessionId, active:true });
  addAudit(state, "Form Teacher assigned", userName(teacherId)+" -> "+classArmName(classArmId));
  toast("Form Teacher assigned."); scheduleSave(); renderApp();
}
