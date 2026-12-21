/* ==========================================================================
   14 - ANALYTICS + 15 - AUDIT LOG
   ========================================================================== */

function renderAnalyticsView(){
  var user = state.currentUser;
  assertPermission(isWholeSchoolRole(user.role) || user.role==="PROPRIETOR", "Only Admin/Principal/Proprietor can view analytics.");   // Proprietor: read-only oversight (upgrade)
  var sessionId = state.currentSessionId, termId = state.currentTermId;

  // Build a single class-by-class view of score completion and the approval pipeline.
  var classStats = [];
  var totals = { subjects:0, complete:0, unassigned:0, pending:0, returned:0, submitted:0, review:0, published:0, formApproved:0 };
  state.classArms.filter(function(ca){return ca.active;}).forEach(function(ca){
    var overview = computeClassOverview(ca.id, sessionId, termId);
    var counts = { complete:0, unassigned:0, pending:0, returned:0, submitted:0, review:0, published:0 };
    overview.subjectStatuses.forEach(function(item){
      totals.subjects++;
      if (item.complete) { counts.complete++; totals.complete++; }
      if (item.status === "UNASSIGNED") { counts.unassigned++; totals.unassigned++; }
      else if (item.status === "PENDING") { counts.pending++; totals.pending++; }
      else if (item.status === "RETURNED") { counts.returned++; totals.returned++; }
      else if (item.status === "SUBMITTED") { counts.submitted++; totals.submitted++; }
      else if (item.status === "APPROVED" || item.status === "ADMIN_REVIEW") { counts.review++; totals.review++; }
      else if (item.status === "PUBLISHED" || item.status === "LOCKED") { counts.published++; totals.published++; }
    });
    var approvalKey = [ca.id, sessionId, termId].join("::");
    var approval = (state.classApproval || {})[approvalKey] || {};
    if (approval.status === "FORM_APPROVED") totals.formApproved++;
    classStats.push({ classArm:ca, students:overview.students.length, average:overview.classAverage,
      counts:counts, approval:approval.status || "IN_PROGRESS", total:overview.subjectStatuses.length });
  });
  var classCompletionRows = classStats.map(function(row){
    var c = row.counts;
    return '<tr><td>'+escapeHtml(row.classArm.name)+'</td><td>'+row.students+'</td>'+
      '<td>'+c.complete+' / '+row.total+'</td><td>'+c.unassigned+'</td><td>'+c.pending+'</td>'+
      '<td>'+c.returned+'</td><td>'+c.submitted+'</td><td>'+c.review+'</td><td>'+c.published+'</td>'+
      '<td>'+(row.average===null?'—':row.average+'%')+'</td><td><span class="status-badge status-'+String(row.approval).toLowerCase()+'">'+statusLabel(row.approval)+'</span></td></tr>';
  }).join("");
  var completionPct = totals.subjects ? Math.round(totals.complete / totals.subjects * 100) : 0;

  var subjectStats = {};
  state.classArms.filter(function(ca){return ca.active;}).forEach(function(ca){
    subjectsForClassArm(ca, termId).forEach(function(su){
      var res = computeSubjectClassResults(ca.id, su.id, sessionId, termId);
      var complete = res.rows.filter(function(r){return r.calc.isComplete && !r.calc.hasAbsent && !r.calc.hasExcused;});
      if (!complete.length) return;
      if (!subjectStats[su.id]) subjectStats[su.id] = { name: su.name, totals:[], pass:0, count:0 };
      complete.forEach(function(r){
        subjectStats[su.id].totals.push(r.calc.total);
        subjectStats[su.id].count++;
        if (r.calc.total >= (su.passMark||40)) subjectStats[su.id].pass++;
      });
    });
  });
  var subjectRows = Object.keys(subjectStats).map(function(id){
    var s = subjectStats[id];
    var avg = Math.round((s.totals.reduce(function(a,b){return a+b;},0)/s.totals.length)*100)/100;
    var passRate = Math.round((s.pass/s.count)*100);
    return '<tr><td>'+escapeHtml(s.name)+'</td><td>'+s.count+'</td><td>'+avg+'%</td><td>'+passRate+'%</td></tr>';
  }).join("");

  var teacherRows = state.users.filter(function(u){return u.role==="TEACHER";}).map(function(t){
    var assigns = state.teacherAssignments.filter(function(a){return a.teacherId===t.id && a.active && a.sessionId===sessionId && a.termId===termId;});
    var submittedAssigns = assigns.filter(function(a){
      var key = [a.classArmId, a.subjectId, sessionId, termId].join("::");
      var st = state.classSubjectStatus[key];
      return st && st!=="PENDING" && st!=="RETURNED";
    });
    // Submitted counts only when every student's scores are really entered;
    // earlier submissions that are missing scores are shown separately.
    var submitted = submittedAssigns.filter(function(a){ return isSubjectResultComplete(a.classArmId, a.subjectId, sessionId, termId); }).length;
    var incompleteSubmitted = submittedAssigns.length - submitted;
    return '<tr><td>'+escapeHtml(t.name)+'</td><td>'+assigns.length+'</td><td>'+submitted+'</td>'+
      '<td>'+(incompleteSubmitted ? '<span class="chip chip-warn">'+incompleteSubmitted+' missing scores</span>' : '<span class="muted">—</span>')+'</td>'+
      '<td>'+(assigns.length ? Math.round((submitted/assigns.length)*100)+"%" : "—")+'</td></tr>';
  }).join("");

  return ''+
  '<div class="page-header"><h2>Analytics</h2><p>'+escapeHtml(sessionName(sessionId))+' &middot; '+escapeHtml(termName(termId))+'</p></div>'+
  '<div class="stat-grid">'+
    statCard("Subjects fully scored", totals.complete+" / "+totals.subjects, totals.complete===totals.subjects && totals.subjects ? "good" : "info")+
    statCard("Completion rate", completionPct+"%", completionPct===100 && totals.subjects ? "good" : "warn")+
    statCard("Unassigned", totals.unassigned, totals.unassigned ? "warn" : "good")+
    statCard("Awaiting submission", totals.pending+totals.returned, totals.pending+totals.returned ? "warn" : "good")+
    statCard("In review", totals.submitted+totals.review, "info")+
    statCard("Published subjects", totals.published, "good")+
  '</div>'+
  '<div class="card analytics-completion-card"><div class="card-header"><div><h3>Overall result completion</h3><p class="muted small">Share of active class-subject combinations with complete scores.</p></div><strong class="analytics-completion-value">'+completionPct+'%</strong></div>'+
    '<div class="analytics-completion-track" role="progressbar" aria-label="Overall result completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+completionPct+'" aria-valuetext="'+totals.complete+' of '+totals.subjects+' class-subject combinations complete"><span style="width:'+completionPct+'%"></span></div>'+
    '<p class="muted small">'+totals.complete+' of '+totals.subjects+' class-subject combinations complete</p>'+
  '</div>'+
  '<div class="card"><div class="card-header"><h3>Class Completion &amp; Approval Pipeline</h3><span class="muted">Fully scored subjects are counted separately from workflow status.</span></div>'+
    (classCompletionRows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Class</th><th>Students</th><th>Scores complete</th><th>Unassigned</th><th>Pending</th><th>Returned</th><th>Submitted</th><th>Admin review</th><th>Published</th><th>Class avg</th><th>Class stage</th></tr></thead><tbody>'+classCompletionRows+'</tbody></table></div>' : '<div class="empty-inline">No active classes.</div>')+
  '</div>'+
  '<div class="grid-2">'+
    '<div class="card"><div class="card-header"><h3>Subject Performance</h3></div>'+
      (subjectRows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Results</th><th>Average</th><th>Pass Rate</th></tr></thead><tbody>'+subjectRows+'</tbody></table></div>' : '<div class="empty-inline">No complete results yet.</div>')+
    '</div>'+
    '<div class="card"><div class="card-header"><h3>Teacher Submission Status</h3></div>'+
      (teacherRows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Teacher</th><th>Assignments</th><th>Submitted (complete)</th><th>Submitted, scores missing</th><th>%</th></tr></thead><tbody>'+teacherRows+'</tbody></table></div>' : '<div class="empty-inline">No teacher assignments this term.</div>')+
    '</div>'+
  '</div>';
}

function renderAuditView(){
  var user = state.currentUser;
  assertPermission(user.role==="SUPER_ADMIN" || user.role==="ADMIN", "Only Admin/Super Admin can view the audit log.");
  var rows = state.auditLog.slice(0,200).map(function(l){
    var d = new Date(l.time);
    return '<tr><td>'+d.toLocaleString()+'</td><td>'+escapeHtml(l.user)+'</td><td>'+escapeHtml(ROLE_LABELS[l.role]||l.role||"")+'</td><td>'+escapeHtml(l.action)+'</td><td>'+escapeHtml(l.details)+'</td></tr>';
  }).join("");
  return ''+
  '<div class="page-header"><h2>Audit Log</h2><p>Most recent 200 actions across the whole school.</p></div>'+
  '<div class="card">'+
    (rows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Time</th><th>User</th><th>Role</th><th>Action</th><th>Details</th></tr></thead><tbody>'+rows+'</tbody></table></div>' : '<div class="empty-state"><h3>No activity recorded yet</h3></div>')+
  '</div>';
}
