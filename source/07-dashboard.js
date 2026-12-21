/* ==========================================================================
   07 - DASHBOARDS (role-specific)
   ========================================================================== */

function statCard(label, value, tone){
  return '<div class="stat-card'+(tone?(' tone-'+tone):'')+'"><div class="stat-value">'+value+'</div><div class="stat-label">'+label+'</div></div>';
}

function renderLadybirdWelcome(user){
  user=user||state.currentUser||{};
  var now=new Date(),hour=now.getHours();
  var greeting=hour<12?"Good morning":hour<17?"Good afternoon":"Good evening";
  var name=String(user.name||user.username||"there").trim().split(/\s+/)[0]||"there";
  var username=String(user.username||"").trim();
  var role=ROLE_LABELS[user.role]||String(user.role||"User").replace(/_/g," ");
  var wishes={
    ADMIN:"Wishing you a focused day and successful school operations.",
    SUPER_ADMIN:"Wishing you clarity, progress and excellent results today.",
    TEACHER:"Wishing you a rewarding day of teaching and inspiring learners.",
    ACCOUNTANT:"Wishing you an accurate, productive and successful workday.",
    PROPRIETOR:"Wishing you continued growth and success for your school.",
    PARENT:"Wishing your child a happy and successful learning day."
  };
  var date=now.toLocaleDateString("en-NG",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  return '<section class="dashboard-welcome card" aria-label="Personal welcome">'+
    '<div class="dashboard-welcome-copy"><span class="dashboard-welcome-eyebrow">'+escapeHtml(greeting)+'</span>'+
    '<h2>Welcome, '+escapeHtml(name)+'!</h2><p>'+escapeHtml(wishes[user.role]||"Wishing you a positive and productive day.")+'</p></div>'+
    '<div class="dashboard-welcome-meta"><span class="dashboard-role-pill">'+escapeHtml(role)+'</span>'+(username?'<span class="dashboard-welcome-username">@'+escapeHtml(username)+'</span>':'')+'<time>'+escapeHtml(date)+'</time></div></section>';
}

function renderDashboard(){
  var user = state.currentUser;
  var dashboard = isWholeSchoolRole(user.role) ? renderAdminDashboard()
    : (user.role === "PROPRIETOR" || user.role === "ACCOUNTANT") ? renderOversightDashboard()
    : renderTeacherDashboard();
  var sessionOptions = state.sessions.map(function(s){
    return '<option value="'+s.id+'"'+(s.id===state.currentSessionId?' selected':'')+'>'+escapeHtml(s.name)+'</option>';
  }).join("");
  var termOptions = state.terms.filter(function(t){return t.sessionId===state.currentSessionId;}).map(function(t){
    return '<option value="'+t.id+'"'+(t.id===state.currentTermId?' selected':'')+'>'+escapeHtml(t.name)+'</option>';
  }).join("");
  return '<section class="dashboard-period-panel" aria-label="Academic period">'+
    '<div class="dashboard-period-heading">Academic Period</div>'+
    '<div class="dashboard-period-controls">'+
      '<label><span>Academic year</span><select class="pill-select" data-action="change-session" aria-label="Academic year">'+sessionOptions+'</select></label>'+
      '<label><span>Term</span><select class="pill-select" data-action="change-term" aria-label="Academic term">'+termOptions+'</select></label>'+
    '</div></section>'+renderLadybirdWelcome(user)+dashboard;
}

/* Proprietor / Accountant landing page (counts only; richer dashboards arrive with the dashboard module). */
function renderOversightDashboard(){
  var user = state.currentUser;
  var activeStudents = state.students.filter(function(s){return s.status==="Active"||s.status==="Repeated";}).length;
  var teachers = state.users.filter(function(u){return u.role==="TEACHER" && u.active;}).length;
  var classes = state.classArms.filter(function(c){return c.active;}).length;
  var cards = (ladybirdDashboardWidgetVisible(user.role,"students") ? statCard("Active students", activeStudents) : "") +
    (user.role==="PROPRIETOR" && ladybirdDashboardWidgetVisible("PROPRIETOR","staff") ? statCard("Teaching staff", teachers) : "") +
    (ladybirdDashboardWidgetVisible(user.role,"classes") ? statCard("Classes", classes) : "");
  return '<div class="stat-grid">'+cards+'</div>';
}

function renderAdminDashboard(){
  var user = state.currentUser;
  var sessionId = state.currentSessionId, termId = state.currentTermId;
  var totalStudents = state.students.filter(function(s){return s.status==="Active"||s.status==="Repeated";}).length;
  var totalTeachers = state.users.filter(function(u){return u.role==="TEACHER" && u.active;}).length;
  var totalClasses = state.classArms.filter(function(c){return c.active;}).length;

  var allKeys = [];
  state.classArms.forEach(function(ca){
    subjectsForClassArm(ca, termId).forEach(function(su){
      allKeys.push([ca.id, su.id, sessionId, termId].join("::"));
    });
  });
  var submitted=0, approved=0, published=0, pending=0;
  allKeys.forEach(function(k){
    var st = state.classSubjectStatus[k] || "PENDING";
    if (st==="PENDING") pending++;
    else if (st==="SUBMITTED") submitted++;
    else if (st==="APPROVED" || st==="ADMIN_REVIEW") approved++;
    else if (st==="PUBLISHED") published++;
  });

  var gradeDist = {};
  state.classArms.forEach(function(ca){
    subjectsForClassArm(ca, termId).forEach(function(su){
      var res = computeSubjectClassResults(ca.id, su.id, sessionId, termId);
      res.rows.forEach(function(r){
        if (r.grade && r.grade!=="-"){ gradeDist[r.grade] = (gradeDist[r.grade]||0)+1; }
      });
    });
  });
  var gradeMax = Math.max.apply(null, Object.values(gradeDist).concat([1]));
  var gradeBars = Object.keys(gradeDist).sort().map(function(g){
    var count = gradeDist[g];
    var pct = Math.round((count/gradeMax)*100);
    return '<div class="bar-row" role="listitem"><span class="bar-label" aria-hidden="true">'+escapeHtml(g)+'</span><div class="bar-track" role="progressbar" aria-label="Grade '+escapeHtml(g)+' distribution" aria-valuemin="0" aria-valuemax="'+gradeMax+'" aria-valuenow="'+count+'" aria-valuetext="'+count+' results"><div class="bar-fill" style="width:'+pct+'%"></div></div><span class="bar-value">'+count+'</span></div>';
  }).join("") || '<div class="empty-inline" role="status">No scores entered yet this term.</div>';

  var classArmRows = state.classArms.filter(function(c){return c.active;}).map(function(ca){
    var ov = computeClassOverview(ca.id, sessionId, termId);
    // "Done" = submitted/approved AND every student's scores are actually entered.
    var doneSubjects = ov.subjectStatuses.filter(function(s){
      return s.complete && (s.status==="SUBMITTED" || s.status==="APPROVED" || s.status==="ADMIN_REVIEW" || s.status==="PUBLISHED" || s.status==="LOCKED");
    }).length;
    return '<tr>'+
      '<td>'+escapeHtml(ca.name)+' <span class="muted">('+sectionName(ca.sectionId)+')</span></td>'+
      '<td>'+ov.students.length+'</td>'+
      '<td>'+doneSubjects+' / '+ov.subjectStatuses.length+' subjects</td>'+
      '<td>'+(ov.classAverage!==null ? ov.classAverage+'%' : '<span class="muted">—</span>')+'</td>'+
      '<td><button class="btn btn-sm btn-ghost" data-action="goto" data-view="form-review" data-id="'+ca.id+'" onclick="event.stopPropagation();openClassReview(\''+ca.id+'\')">Review</button></td>'+
    '</tr>';
  }).join("");

  return ''+
  ''+
  (ladybirdDashboardWidgetVisible("ADMIN","summary") ? '<div class="stat-grid">'+
    statCard("Total Students", totalStudents)+
    statCard("Total Teachers", totalTeachers)+
    statCard("Classes", totalClasses)+
    statCard("Pending Subjects", pending, pending>0?"warn":"")+
    statCard("Submitted", submitted, "info")+
    statCard("Approved", approved, "info")+
    statCard("Published", published, "good")+
  '</div>' : '')+
  '<div class="grid-2">'+
    (ladybirdDashboardWidgetVisible("ADMIN","completion") ? '<div class="card">'+
      '<div class="card-header"><h3>Class Result Completion</h3></div>'+
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Class</th><th>Students</th><th>Subjects Done</th><th>Class Avg</th><th></th></tr></thead><tbody>'+classArmRows+'</tbody></table></div>'+
    '</div>' : '')+
    (ladybirdDashboardWidgetVisible("ADMIN","grades") ? '<div class="card">'+
      '<div class="card-header"><h3>Grade Distribution (this term)</h3></div>'+
      '<div class="bar-chart" role="list" aria-label="Grade distribution for the current term">'+gradeBars+'</div>'+
    '</div>' : '')+
  '</div>';
}

var _staffDashSchedule = null, _staffDashScheduleLoading = false, _staffDashScheduleUserId = null, _staffDashScheduleRequestId = 0;
function ensureStaffDashSchedule(){
  var uid=state.currentUser&&state.currentUser.id;
  if(_staffDashScheduleUserId!==uid){_staffDashScheduleUserId=uid;_staffDashSchedule=null;_staffDashScheduleLoading=false;_staffDashScheduleRequestId++;}
  if(_staffDashSchedule!==null||_staffDashScheduleLoading)return;
  _staffDashScheduleLoading=true;
  var requestId=++_staffDashScheduleRequestId;
  fetch("/.netlify/functions/timetable",{credentials:"same-origin"})
    .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load today's timetable.");return j;});})
    .then(function(j){if(requestId===_staffDashScheduleRequestId&&state.currentUser&&state.currentUser.id===uid)_staffDashSchedule=j;})
    .catch(function(){if(requestId===_staffDashScheduleRequestId&&state.currentUser&&state.currentUser.id===uid)_staffDashSchedule={version:null,slots:[],loadError:true};})
    .finally(function(){if(requestId===_staffDashScheduleRequestId){_staffDashScheduleLoading=false;if(state&&state.view==="dashboard"&&state.currentUser&&state.currentUser.id===uid)renderApp();}});
}
function renderStaffWorkspace(){
  ensureStaffDashSchedule();
  var user=state.currentUser, day=(new Date().getDay()||7);
  var slots=_staffDashSchedule&&_staffDashSchedule.slots||[];
  var today=slots.filter(function(s){return Number(s.dayOfWeek)===day;}).sort(function(a,b){return a.periodNo-b.periodNo;});
  var rows=today.map(function(s){
    var cl=byId(state.classArms,s.classArmId)||{}, su=byId(state.subjects,s.subjectId)||{};
    return '<tr><td>'+escapeHtml(s.startsAt)+'–'+escapeHtml(s.endsAt)+'</td><td>'+escapeHtml(su.name||"")+'</td><td>'+escapeHtml(cl.name||"")+'</td><td>'+escapeHtml(s.room||"—")+'</td></tr>';
  }).join("");
  var hasForm=myFormClassArmIds(user.id).length>0;
  return '<div class="card"><div class="card-header"><h3>Staff workspace</h3><span class="muted">Your daily teaching hub</span></div>'+
    '<div class="form-actions"><button class="btn btn-secondary btn-sm" data-action="goto" data-view="timetable">My timetable</button>'+
    (hasForm?'<button class="btn btn-secondary btn-sm" data-action="goto" data-view="attendance">Class attendance</button>':'')+
    '<button class="btn btn-secondary btn-sm" data-action="goto" data-view="staff-messages">Staff messages</button>'+
    '<button class="btn btn-secondary btn-sm" data-action="goto" data-view="reports">My reports</button></div>'+
    '<h4>Today&#39;s timetable</h4>'+
    (today.length?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Time</th><th>Subject</th><th>Class</th><th>Room</th></tr></thead><tbody>'+rows+'</tbody></table></div>':
      (_staffDashScheduleLoading?'<div class="lb-skeleton-list" role="status" aria-label="Loading today&#39;s timetable" aria-busy="true"><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="sr-only">Loading today&#39;s timetable</span></div>':
       (_staffDashSchedule&&_staffDashSchedule.loadError?'<div class="lb-inline-error" role="alert">Unable to load today&#39;s timetable. Check your connection and try again later.</div>':
        '<p class="muted">'+(_staffDashSchedule&&_staffDashSchedule.version?'No periods assigned for today.':'No published timetable yet.')+'</p>')))+
    '</div>';
}

function renderTeacherDashboard(){
  var user = state.currentUser;
  var sessionId = state.currentSessionId, termId = state.currentTermId;
  var formClasses = myFormClassArmIds(user.id).map(function(id){ return byId(state.classArms, id); }).filter(Boolean);
  var subjectAssigns = mySubjectAssignments(user.id).filter(function(a){
    if (a.sessionId!==sessionId || a.termId!==termId) return false;
    var su0 = byId(state.subjects, a.subjectId);
    return !!su0 && !subjectOffForClass(su0, a.classArmId, termId);   // hide subjects a class does not take this term
  });

  var formCards = formClasses.map(function(ca){
    var ov = computeClassOverview(ca.id, sessionId, termId);
    var pendingSubjects = ov.subjectStatuses.filter(function(s){return s.status==="PENDING";}).length;
    return '<div class="card">'+
      '<div class="card-header"><h3>'+escapeHtml(ca.name)+' &middot; My Class</h3>'+
        '<button class="btn btn-sm btn-primary" data-action="goto" data-view="form-review" onclick="setFormReviewClass(\''+ca.id+'\')">Open Review</button></div>'+
      '<div class="stat-grid stat-grid-compact">'+
        statCard("Students", ov.students.length)+
        statCard("Class Average", ov.classAverage!==null?ov.classAverage+"%":"—")+
        statCard("Pending Subjects", pendingSubjects, pendingSubjects>0?"warn":"good")+
      '</div>'+
    '</div>';
  }).join("");

  var subjectRows = subjectAssigns.map(function(a){
    var ca = byId(state.classArms, a.classArmId);
    var su = byId(state.subjects, a.subjectId);
    var students = studentsForSubject(su, a.classArmId, termId);   // e.g. only the CRK students for a CRK teacher
    var entered = students.filter(function(stu){
      var rec = getScoreRecord(stu.id, a.subjectId, a.classArmId, sessionId, termId);
      return rec && Object.keys(rec.components).length>0;
    }).length;
    var key = [a.classArmId, a.subjectId, sessionId, termId].join("::");
    var status = state.classSubjectStatus[key] || "PENDING";
    return '<tr>'+
      '<td>'+escapeHtml(su.name)+'</td><td>'+escapeHtml(ca.name)+'</td>'+
      '<td>'+entered+' / '+students.length+'</td>'+
      '<td><span class="status-badge status-'+status.toLowerCase()+'">'+statusLabel(status)+'</span></td>'+
      '<td><button class="btn btn-sm btn-primary" onclick="openScoreEntry(\''+a.subjectId+'\',\''+a.classArmId+'\')">Enter Scores</button></td>'+
    '</tr>';
  }).join("");

  return ''+
  ''+
  (ladybirdDashboardWidgetVisible("TEACHER","workspace")?renderStaffWorkspace():"")+
  (ladybirdDashboardWidgetVisible("TEACHER","classes") ? formCards : '')+
  (ladybirdDashboardWidgetVisible("TEACHER","workload")?'<div class="card">'+
    '<div class="card-header"><h3>My Teaching Workload</h3></div>'+
    (subjectRows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Class</th><th>Entered</th><th>Status</th><th></th></tr></thead><tbody>'+subjectRows+'</tbody></table></div>'
      : '<div class="empty-state"><h3>No subject assignments yet</h3><p>Ask your Admin to assign you to a subject and class for this session/term.</p></div>')+
  '</div>':"");
}

function statusLabel(s){
  var map = { PENDING:"Pending", UNASSIGNED:"Unassigned", DRAFT:"Draft", SUBMITTED:"Submitted", RETURNED:"Returned", FORM_APPROVED:"Form Approved",
              ADMIN_REVIEW:"Admin Review", APPROVED:"Approved", PUBLISHED:"Published", LOCKED:"Locked" };
  return map[s] || s;
}

function openScoreEntry(subjectId, classArmId){
  goto("score-entry", { subjectId: subjectId, classArmId: classArmId });
}
function openClassReview(classArmId){
  goto("form-review", { classArmId: classArmId });
}
function setFormReviewClass(classArmId){
  goto("form-review", { classArmId: classArmId });
}
