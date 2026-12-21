/* ==========================================================================
   16 - SETTINGS: SUBJECTS
   Subjects are grouped visually by department so Admin can see at a glance
   which subjects are compulsory for everyone vs. specific to a department
   (e.g. Science/Arts/Commercial) - this matters most for mixed classes where
   students of different departments share one class-arm: each student only
   sees/needs the subjects in "Compulsory/General" plus their own department.
   ========================================================================== */

function subjectRowHtml(su){
  var offNow = (su.notTaken || []).filter(function(x){ return x.termId === state.currentTermId; }).length;
  var assignments = (state.teacherAssignments||[]).filter(function(a){return a.subjectId===su.id && a.active && a.sessionId===state.currentSessionId && a.termId===state.currentTermId;});
  var classCount = Array.from(new Set(assignments.map(function(a){return a.classArmId;}))).length;
  var teacherCount = Array.from(new Set(assignments.map(function(a){return a.teacherId;}))).length;
  var notes = (su.religiousTrack==="CRK" ? ' <span class="chip">CRK students only</span>' : (su.religiousTrack==="ISLAMIC" ? ' <span class="chip">Islamic Studies students only</span>' : ''))+
    (offNow ? ' <span class="chip chip-warn">Off for '+offNow+' class'+(offNow===1?'':'es')+' this term</span>' : '');
  return '<tr><td>'+escapeHtml(su.name)+' <span class="muted small">('+escapeHtml(su.code)+')</span>'+notes+'</td>'+
    '<td>'+(su.sectionIds||[]).map(sectionName).join(", ")+'</td>'+
    '<td>'+(su.core?'<span class="chip chip-good">Core</span>':'<span class="chip">Elective</span>')+'</td>'+
    '<td class="subject-flags"><span>Average: '+(su.includeInAverage?"Yes":"No")+'</span><span>Ranking: '+(su.includeInRanking?"Yes":"No")+'</span></td><td>'+classCount+' class(es) · '+teacherCount+' teacher(s)</td>'+
    '<td><span class="status-badge status-'+(su.active!==false?'active':'inactive')+'">'+(su.active!==false?'Active':'Inactive')+'</span></td>'+
    '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="openSubjectForm(\''+su.id+'\')">Edit</button>'+
    '<button class="btn btn-sm btn-ghost" onclick="toggleActive(\'subjects\',\''+su.id+'\')">'+(su.active!==false?'Deactivate':'Activate')+'</button>'+
    '<button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="deleteSubject(\''+su.id+'\')">Delete</button></td></tr>';
}

function subjectGroupCard(label, sub, addDeptId, subjects){
  var rows = subjects.slice().sort(function(a,b){return (a.order||0)-(b.order||0);}).map(subjectRowHtml).join("");
  return '<div class="card">'+
    '<div class="card-header"><div><h3>'+escapeHtml(label)+'</h3><p class="muted small">'+escapeHtml(sub)+'</p></div>'+
      '<button class="btn btn-sm btn-secondary" onclick="openSubjectForm(null,'+(addDeptId?"'"+addDeptId+"'":"null")+')">'+ICONS("plus")+' Add</button></div>'+
    (rows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Sections</th><th>Type</th><th>Average / Ranking</th><th>Coverage</th><th>Status</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>'
      : '<div class="empty-inline">No subjects in this group yet.</div>')+
  '</div>';
}

function renderSubjectSettings(){
  var activeSubjects = state.subjects.filter(function(su){return su.active!==false;});
  var usedIds = new Set((state.teacherAssignments||[]).filter(function(a){return a.active && a.sessionId===state.currentSessionId && a.termId===state.currentTermId;}).map(function(a){return a.subjectId;}));
  var assignedSubjects = activeSubjects.filter(function(su){return usedIds.has(su.id);}).length;
  var unassignedSubjects = activeSubjects.length-assignedSubjects;
  var coveredClasses = new Set((state.teacherAssignments||[]).filter(function(a){return a.active && a.sessionId===state.currentSessionId && a.termId===state.currentTermId;}).map(function(a){return a.classArmId;})).size;
  var activeClassCount=(state.classArms||[]).filter(function(c){return c.active!==false;}).length;
  var uncoveredClasses=Math.max(0,activeClassCount-coveredClasses);
  var usageHtml = '<div class="grid-2"><div class="card"><h3>Subject usage</h3><div class="stats-grid"><div><strong>'+activeSubjects.length+'</strong><span>Active subjects</span></div><div><strong>'+assignedSubjects+'</strong><span>Assigned subjects</span></div><div><strong>'+unassignedSubjects+'</strong><span>Not yet assigned</span></div><div><strong>'+coveredClasses+'/'+activeClassCount+'</strong><span>Classes covered</span></div></div></div><div class="card"><h3>Coverage check</h3><p class="muted small">Current session and term coverage. '+uncoveredClasses+' active class(es) have no subject assignment yet.</p><strong>'+((unassignedSubjects===0 && activeSubjects.length>0 && uncoveredClasses===0)?"All active subjects and classes are covered":"Review unassigned subjects and classes")+'</strong></div></div>';
  var general = state.subjects.filter(function(su){ return !su.departmentIds || !su.departmentIds.length; });
  var groupsHtml = subjectGroupCard(
    "Compulsory / General",
    "Shown to every student in the applicable section(s), regardless of department.",
    null, general
  );

  state.departments.filter(function(d){ return d.active; }).forEach(function(d){
    var subs = state.subjects.filter(function(su){ return su.departmentIds && su.departmentIds.indexOf(d.id) > -1; });
    groupsHtml += subjectGroupCard(
      d.name + " (" + sectionName(d.sectionId) + ")",
      "Only shown to students personally assigned to " + d.name + " - even in a mixed class where other students are in different departments.",
      d.id, subs
    );
  });

  return usageHtml+'<div class="banner">Subjects are grouped by department. A student only sees Compulsory/General subjects plus whichever department group matches their own profile - set per student in Students &rarr; Edit Profile &rarr; Department.</div>'
    + groupsHtml;
}

function openSubjectForm(subjectId, presetDeptId){
  var su = subjectId ? byId(state.subjects, subjectId) : null;
  var sectionChecks = state.sections.map(function(s){
    var checked = su && su.sectionIds.indexOf(s.id)>-1;
    return '<label class="check-chip"><input type="checkbox" value="'+s.id+'" class="subj-section-check" '+(checked?'checked':'')+'/> '+escapeHtml(s.name)+'</label>';
  }).join("");
  var deptChecks = state.departments.map(function(d){
    var checked = su ? (su.departmentIds && su.departmentIds.indexOf(d.id)>-1) : (presetDeptId===d.id);
    return '<label class="check-chip"><input type="checkbox" value="'+d.id+'" class="subj-dept-check" '+(checked?'checked':'')+'/> '+escapeHtml(d.name)+' ('+escapeHtml(sectionName(d.sectionId))+')</label>';
  }).join("");

  // Classes that do NOT take this subject (per term of the selected session)
  var offBlock = '';
  if (su){
    var sessTerms = state.terms.filter(function(t){ return t.sessionId === state.currentSessionId; });
    var offClasses = state.classArms.filter(function(c){ return c.active && su.sectionIds.indexOf(c.sectionId) > -1; });
    var offRows = offClasses.map(function(c){
      var chips = sessTerms.map(function(t){
        var isOff = (su.notTaken || []).some(function(x){ return x.classArmId === c.id && x.termId === t.id; });
        return '<label class="check-chip"><input type="checkbox" class="subj-off-check" data-cls="'+c.id+'" data-term="'+t.id+'" '+(isOff?'checked':'')+'/> '+escapeHtml(t.name)+'</label>';
      }).join("");
      return '<div style="margin:6px 0"><strong>'+escapeHtml(c.name)+'</strong><div class="check-chip-group">'+chips+'</div></div>';
    }).join("");
    offBlock = '<label class="field-label" style="margin-top:16px">Classes that do NOT take this subject ('+escapeHtml(sessionName(state.currentSessionId))+')</label>'+
      '<div class="muted small">Tick the term(s) a class does not take it. The subject then disappears for that class in score entry, results, report cards and counts. Nothing is deleted - scores already entered stay saved and return if you untick.</div>'+
      '<div id="subj-off-wrap">'+(offRows || '<span class="muted small">No classes in the selected sections.</span>')+'</div>';
  } else {
    offBlock = '<div class="muted small" style="margin-top:16px">After saving, edit the subject to switch it off for classes that do not take it.</div>';
  }

  var html = ''+
  '<div class="modal-header"><h3>'+(su?"Edit Subject":"Add Subject")+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
  '<div class="modal-body">'+
    '<div class="form-grid">'+
      '<div><label class="field-label">Subject Name *</label><input class="field-input" id="sub-name" value="'+escapeHtml(su?su.name:'')+'"/></div>'+
      '<div><label class="field-label">Subject Code</label><input class="field-input" id="sub-code" value="'+escapeHtml(su?su.code:'')+'"/></div>'+
      '<div><label class="field-label">Pass Mark</label><input class="field-input" type="number" min="0" max="100" step="0.5" id="sub-pass" value="'+(su && su.passMark!=null ? su.passMark : 40)+'"/></div>'+
      '<div><label class="field-label">Type</label><select class="field-input" id="sub-core">'+
        '<option value="true"'+((su?su.core:!presetDeptId)?' selected':'')+'>Core (compulsory)</option>'+
        '<option value="false"'+((su?!su.core:!!presetDeptId)?' selected':'')+'>Elective</option>'+
      '</select></div>'+
      '<div><label class="field-label">Religion group</label><select class="field-input" id="sub-reli">'+
        '<option value=""'+((!su||!su.religiousTrack)?' selected':'')+'>Everyone (not a religion subject)</option>'+
        '<option value="ISLAMIC"'+((su&&su.religiousTrack==="ISLAMIC")?' selected':'')+'>Islamic Studies students only</option>'+
        '<option value="CRK"'+((su&&su.religiousTrack==="CRK")?' selected':'')+'>CRK students only</option>'+
      '</select></div>'+
    '</div>'+
    '<label class="field-label" style="margin-top:12px">Applicable Sections *</label><div class="check-chip-group">'+sectionChecks+'</div>'+
    '<label class="field-label" style="margin-top:12px">Applicable Departments (leave blank = Compulsory/General, shown to everyone)</label><div class="check-chip-group">'+(deptChecks||'<span class="muted small">No departments configured.</span>')+'</div>'+
    '<div class="form-grid" style="margin-top:12px">'+
      '<div><label class="checkbox-row"><input type="checkbox" id="sub-avg" '+(!su||su.includeInAverage?'checked':'')+'/> Include in average</label></div>'+
      '<div><label class="checkbox-row"><input type="checkbox" id="sub-rank" '+(!su||su.includeInRanking?'checked':'')+'/> Include in ranking</label></div>'+
    '</div>'+
    offBlock+
  '</div>'+
  '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button>'+
    '<button class="btn btn-primary" onclick="saveSubjectForm('+(su?"'"+su.id+"'":"null")+')">Save</button></div>';
  openModal(html, {wide:true});
}
function saveSubjectForm(subjectId){
  var name = el("sub-name").value.trim();
  if (!name){ toast("Subject name is required.", "error"); return; }
  var sectionIds = qsa(".subj-section-check:checked").map(function(c){return c.value;});
  if (!sectionIds.length){ toast("Select at least one applicable section.", "error"); return; }
  var departmentIds = qsa(".subj-dept-check:checked").map(function(c){return c.value;});
  var passRaw = el("sub-pass").value.trim();
  var passMark = Number(passRaw);
  if (passRaw==="" || !Number.isFinite(passMark) || passMark<0 || passMark>100){ toast("Pass mark must be a number from 0 to 100.","error"); return; }
  var code = (el("sub-code").value.trim() || name.slice(0,3).toUpperCase()).toUpperCase();
  if (state.subjects.some(function(x){return x.id!==subjectId && String(x.code||"").trim().toUpperCase()===code;})){ toast("That subject code is already in use. Choose a unique code.","error"); return; }
  var invalidDept = departmentIds.some(function(id){var d=byId(state.departments,id);return !d || sectionIds.indexOf(d.sectionId)<0;});
  if (invalidDept){ toast("Each selected department must belong to one of the subject's applicable sections.","error"); return; }
  var incompatibleAssignment = (state.teacherAssignments||[]).some(function(a){if(a.subjectId!==subjectId || !a.active) return false; var c=byId(state.classArms,a.classArmId); return !c || sectionIds.indexOf(c.sectionId)<0 || (c.departmentId && departmentIds.length && departmentIds.indexOf(c.departmentId)<0);});
  if (incompatibleAssignment){ toast("The section/department change conflicts with existing teacher assignments. Reassign those classes first.","error"); return; }
  var data = {
    name:name, code:code,
    passMark: passMark,
    core: el("sub-core").value==="true",
    sectionIds: sectionIds, departmentIds: departmentIds,
    religiousTrack: el("sub-reli").value,
    includeInAverage: el("sub-avg").checked, includeInRanking: el("sub-rank").checked
  };
  if (subjectId){
    var subj = byId(state.subjects, subjectId);
    var offBoxes = qsa(".subj-off-check");
    if (offBoxes.length){
      var shown = {};
      offBoxes.forEach(function(c){ shown[c.dataset.cls] = true; });
      var sessTermIds = state.terms.filter(function(t){ return t.sessionId === state.currentSessionId; }).map(function(t){ return t.id; });
      var before = subj.notTaken || [];
      var kept = before.filter(function(x){ return !(shown[x.classArmId] && sessTermIds.indexOf(x.termId) > -1); });
      var added = offBoxes.filter(function(c){ return c.checked; }).map(function(c){ return { classArmId: c.dataset.cls, termId: c.dataset.term }; });
      var newlyOff = added.filter(function(a){ return !before.some(function(x){ return x.classArmId===a.classArmId && x.termId===a.termId; }); });
      var hidden = state.scores.filter(function(s){
        return s.subjectId===subjectId && Object.keys(s.components||{}).length>0 &&
          newlyOff.some(function(a){ return a.classArmId===s.classArmId && a.termId===s.termId; });
      }).length;
      if (hidden && !window.confirm(hidden+" score(s) have already been entered for the class/term you are switching off. They will be hidden from score entry, results and report cards, but NOT deleted - they return if you tick it back on. Continue?")) return;
      data.notTaken = kept.concat(added);
      if (newlyOff.length) addAudit(state, "Subject switched off for class", name+" — "+newlyOff.map(function(a){ return classArmName(a.classArmId)+" / "+termName(a.termId); }).join(", "));
    }
    Object.assign(subj, data);
    addAudit(state, "Subject edited", name);
  } else {
    state.subjects.push(Object.assign({ id: uid("subj"), order: state.subjects.length+1, active:true }, data));
    addAudit(state, "Subject created", name);
  }
  toast("Subject saved.");
  closeModal(); scheduleSave(); renderApp();
}
function deleteSubject(subjectId){
  var su = byId(state.subjects, subjectId);
  if (!su) return;
  var hasScores = state.scores.some(function(s){return s.subjectId===subjectId;});
  var hasAssignments = (state.teacherAssignments||[]).some(function(a){return a.subjectId===subjectId;});
  var hasProgress = Object.keys(state.subjectProgress||{}).some(function(k){return k.split("::")[1]===subjectId;});
  var hasStatus = Object.keys(state.classSubjectStatus||{}).some(function(k){return k.split("::")[1]===subjectId;});
  if (hasScores || hasAssignments || hasProgress || hasStatus){
    toast("This subject has historical scores, assignments or result records. Deactivate it instead; historical reports will remain linked.","error");
    return;
  }
  if (!window.confirm("Delete "+su.name+"? This subject has no linked academic history.")) return;
  state.subjects = state.subjects.filter(function(s){return s.id!==subjectId;});
  addAudit(state, "Subject deleted", su.name);
  toast("Subject deleted.");
  scheduleSave(); renderApp();
}
