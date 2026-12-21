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
function switchTeacherTab(t){ state.viewParams = { tab: t }; renderApp(); }
function filterTeacherStatus(value){ state.viewParams = Object.assign({},state.viewParams||{},{teacherStatusFilter:value}); renderApp(); }
function filterAssignmentSession(value){ state.viewParams=Object.assign({},state.viewParams||{},{assignmentSessionId:value}); renderApp(); }
function openTeacherProfile(teacherId){
  var t=byId(state.users,teacherId); if(!t) return;
  var subjects=state.teacherAssignments.filter(function(a){return a.teacherId===teacherId;});
  var forms=state.formTeacherAssignments.filter(function(a){return a.teacherId===teacherId;});
  var activeSubjects=subjects.filter(function(a){return a.active;});
  var activeClasses=new Set(activeSubjects.map(function(a){return a.classArmId;})).size;
  var activeForms=forms.filter(function(a){return a.active;}).length;
  var rows=subjects.map(function(a){return '<tr><td>'+escapeHtml(subjectName(a.subjectId))+'</td><td>'+escapeHtml(classArmName(a.classArmId))+'</td><td>'+escapeHtml(sessionName(a.sessionId)||"Legacy")+'</td><td>'+escapeHtml(termName(a.termId)||"—")+'</td><td>'+(a.active?'Active':'Historical')+'</td></tr>';}).join("");
  var formRows=forms.map(function(a){return '<tr><td>'+escapeHtml(classArmName(a.classArmId))+'</td><td>'+escapeHtml(sessionName(a.sessionId)||"Legacy")+'</td><td>'+(a.active?'Active':'Historical')+'</td></tr>';}).join("");
  var html='<div class="modal-header"><h3>'+escapeHtml(t.name)+' — Teacher Profile</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p><strong>Username:</strong> '+escapeHtml(t.username)+' · <strong>Status:</strong> '+(t.active?'Active':'Inactive')+'</p><div class="stats-grid"><div><strong>'+activeSubjects.length+'</strong><span>Active subject assignments</span></div><div><strong>'+activeClasses+'</strong><span>Classes taught</span></div><div><strong>'+activeForms+'</strong><span>Form classes</span></div></div>'+
    '<h4>Subject assignment history ('+subjects.length+')</h4><div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Class</th><th>Session</th><th>Term</th><th>Status</th></tr></thead><tbody>'+(rows||'<tr><td colspan="5">No subject assignments.</td></tr>')+'</tbody></table></div>'+
    '<h4>Form-class history ('+forms.length+')</h4><div class="table-wrap"><table class="data-table"><thead><tr><th>Class</th><th>Session</th><th>Status</th></tr></thead><tbody>'+(formRows||'<tr><td colspan="3">No form assignments.</td></tr>')+'</tbody></table></div></div>';
  openModal(html,{wide:true});
}
function renderTeacherList(){
  var filter = (state.viewParams||{}).teacherStatusFilter || "all";
  var teachers = state.users.filter(function(u){ return u.role==="TEACHER" && (filter==="all" || (filter==="active" ? u.active!==false : u.active===false)); });
  var activeTeacherCount=(state.users||[]).filter(function(u){return u.role==="TEACHER" && u.active!==false;}).length;
  var activeSubjectAssignments=(state.teacherAssignments||[]).filter(function(a){return a.active;}).length;
  var activeFormAssignments=(state.formTeacherAssignments||[]).filter(function(a){return a.active;}).length;
  var workloadHtml='<div class="card"><div class="stats-grid"><div><strong>'+activeTeacherCount+'</strong><span>Active teachers</span></div><div><strong>'+activeSubjectAssignments+'</strong><span>Subject assignments</span></div><div><strong>'+activeFormAssignments+'</strong><span>Form-class assignments</span></div></div></div>';
  var rows = teachers.map(function(t){
    var subjCount = state.teacherAssignments.filter(function(a){return a.teacherId===t.id && a.active;}).length;
    var formCount = state.formTeacherAssignments.filter(function(a){return a.teacherId===t.id && a.active;}).length;
    return '<tr><td><span class="avatar-sm">'+escapeHtml(t.name.split(" ").map(function(w){return w[0];}).slice(0,2).join(""))+'</span> '+escapeHtml(t.name)+'</td>'+
      '<td>'+escapeHtml(t.username)+'</td><td>'+subjCount+' subject assignment(s)</td><td>'+formCount+' form class(es)</td>'+
      '<td><span class="status-badge status-'+(t.active?'active':'inactive')+'">'+(t.active?'Active':'Inactive')+'</span></td>'+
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
  toast("Teacher accounts are retained for historical results. Deactivate the account instead.","warn");
  return;
  var t = byId(state.users, teacherId);
  if (!t) return;
  var subjCount = state.teacherAssignments.filter(function(a){return a.teacherId===teacherId && a.active;}).length;
  var formCount = state.formTeacherAssignments.filter(function(a){return a.teacherId===teacherId && a.active;}).length;
  var warn = (subjCount || formCount) ? " This will also remove their "+subjCount+" subject assignment(s) and "+formCount+" form-class assignment(s)." : "";
  if (!window.confirm("Permanently delete "+t.name+"'s account?"+warn+" This cannot be undone.")) return;
  state.users = state.users.filter(function(u){return u.id!==teacherId;});
  state.teacherAssignments = state.teacherAssignments.filter(function(a){return a.teacherId!==teacherId;});
  state.formTeacherAssignments = state.formTeacherAssignments.filter(function(a){return a.teacherId!==teacherId;});
  addAudit(state, "Teacher deleted", t.name);
  toast("Teacher deleted.");
  scheduleSave(); renderApp();
}

function renderSubjectAssignments(){
  var teachers = state.users.filter(function(u){return u.role==="TEACHER" && u.active!==false;});
  var selectedSession = (state.viewParams||{}).assignmentSessionId || state.currentSessionId;
  var rows = state.teacherAssignments.filter(function(a){return selectedSession==="all" || a.sessionId===selectedSession;}).map(function(a){
    var t = byId(state.users, a.teacherId), su = byId(state.subjects, a.subjectId), ca = byId(state.classArms, a.classArmId), term = byId(state.terms, a.termId);
    return '<tr><td>'+escapeHtml(t?t.name:"—")+'</td><td>'+escapeHtml(su?su.name:"—")+'</td><td>'+escapeHtml(ca?ca.name:"—")+'</td><td>'+escapeHtml(term?term.name:"—")+'</td><td>'+escapeHtml(sessionName(a.sessionId)||"Legacy")+'</td>'+
      '<td>'+(a.coTeaching?'Yes':'No')+'</td><td><span class="status-badge status-'+(a.active?'active':'inactive')+'">'+(a.active?'Active':'Inactive')+'</span></td>'+
      '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="toggleAssignment(\''+a.id+'\',\'subject\')">'+(a.active?'Pause':'Reactivate')+'</button>'+
      '<span class="muted small">History retained</span></td></tr>';
  }).join("");

  var teacherOptions = teachers.map(function(t){return '<option value="'+t.id+'">'+escapeHtml(t.name)+'</option>';}).join("");
  var subjectChecks = state.subjects.filter(function(s){return s.active;}).map(function(s){
    return '<label class="check-chip"><input type="checkbox" class="sa-subject-check" value="'+s.id+'"/> '+escapeHtml(s.name)+'</label>';
  }).join("");
  var classChecks = state.classArms.filter(function(c){return c.active;}).map(function(c){
    return '<label class="check-chip"><input type="checkbox" class="sa-class-check" value="'+c.id+'"/> '+escapeHtml(c.name)+'</label>';
  }).join("");
  var termChecks = state.terms.filter(function(t){return t.sessionId===state.currentSessionId;}).map(function(t){
    return '<label class="check-chip"><input type="checkbox" class="sa-term-check" value="'+t.id+'" '+(t.id===state.currentTermId?'checked':'')+'/> '+escapeHtml(t.name)+'</label>';
  }).join("");

  return '<div class="card">'+
    '<div class="card-header"><h3>Assign Teacher &rarr; Subject(s) &rarr; Class(es) &rarr; Term(s)</h3><select class="field-input field-input-sm" onchange="filterAssignmentSession(this.value)">'+state.sessions.map(function(x){return '<option value="'+x.id+'"'+(selectedSession===x.id?" selected":"")+'>'+escapeHtml(x.name)+'</option>';}).join("")+'<option value="all"'+(selectedSession==="all"?" selected":"")+'>All sessions</option></select></div>'+
    '<p class="muted small">Select one teacher, then any combination of subjects/classes/terms - every combination gets its own assignment in one click.</p>'+
    '<label class="field-label">Teacher</label><select class="field-input" id="sa-teacher">'+teacherOptions+'</select>'+
    '<label class="field-label" style="margin-top:12px">Subject(s)</label><div class="check-chip-group">'+subjectChecks+'</div>'+
    '<label class="field-label" style="margin-top:12px">Class(es)/Arm(s)</label><div class="check-chip-group">'+classChecks+'</div>'+
    '<label class="field-label" style="margin-top:12px">Term(s)</label><div class="check-chip-group">'+termChecks+'</div><label class="checkbox-row"><input type="checkbox" id="sa-coteach"/> Allow co-teaching where this subject/class already has an assigned teacher</label>'+
    '<button class="btn btn-primary" style="margin-top:14px" onclick="addSubjectAssignment()">Assign</button>'+
    (rows ? '<div class="table-wrap" style="margin-top:20px"><table class="data-table"><thead><tr><th>Teacher</th><th>Subject</th><th>Class</th><th>Term</th><th>Session</th><th>Co-teaching</th><th>Status</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>' : '<div class="empty-state"><h3>No assignments yet</h3></div>')+
  '</div>';
}
function addSubjectAssignment(){
  var teacherId = el("sa-teacher").value;
  var teacher = byId(state.users, teacherId);
  var subjectIds = qsa(".sa-subject-check:checked").map(function(c){return c.value;});
  var classArmIds = qsa(".sa-class-check:checked").map(function(c){return c.value;});
  var termIds = qsa(".sa-term-check:checked").map(function(c){return c.value;});
  var allowCoTeaching = !!(el("sa-coteach") && el("sa-coteach").checked);
  if (!teacher || teacher.role!=="TEACHER" || teacher.active===false){ toast("Choose an active teacher.","error"); return; }
  if (!subjectIds.length || !classArmIds.length || !termIds.length){ toast("Select at least one subject, one class, and one term.","error"); return; }
  var invalid = [];
  subjectIds.forEach(function(subjectId){
    var su=byId(state.subjects,subjectId);
    if(!su || !su.active) invalid.push("Inactive or missing subject");
    classArmIds.forEach(function(classArmId){
      var ca=byId(state.classArms,classArmId);
      if(!ca || !ca.active){ invalid.push("Inactive or missing class"); return; }
      if(ca.departmentId){var dept=byId(state.departments,ca.departmentId);if(!dept || dept.sectionId!==ca.sectionId) invalid.push(ca.name+" has a department outside its section");}
      if(su && (su.sectionIds||[]).indexOf(ca.sectionId)<0) invalid.push((su.name||"Subject")+" does not apply to "+ca.name);
      if(su && ca.departmentId && su.departmentIds && su.departmentIds.length && su.departmentIds.indexOf(ca.departmentId)<0) invalid.push((su.name||"Subject")+" does not apply to "+ca.name+"'s department");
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
  addAudit(state,"Assignment deactivated",id);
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
