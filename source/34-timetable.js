/* Slice 6 — timetable staff view. Server is authoritative for all access and validation. */
var _ttData = null, _ttLoading = false;
function renderTimetableView(){
  if (!_ttData && !_ttLoading) loadTimetable();
  if (_ttLoading) return '<div class="page-header"><h2>Timetable</h2><p>Loading the published school timetable…</p></div>';
  var v = _ttData && _ttData.version, slots = (_ttData && _ttData.slots) || [];
  var days = ["","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  var rows = slots.map(function(s){
    var cl=byId(state.classArms,s.classArmId)||{}, sub=byId(state.subjects,s.subjectId)||{}, teacher=byId(state.users,s.teacherId)||{};
    return '<tr><td>'+escapeHtml(days[s.dayOfWeek]||"")+'</td><td>'+s.periodNo+'</td><td>'+escapeHtml(s.startsAt)+'–'+escapeHtml(s.endsAt)+'</td><td>'+escapeHtml(cl.name||"")+'</td><td>'+escapeHtml(sub.name||"")+'</td><td>'+escapeHtml(teacher.name||"")+'</td><td>'+escapeHtml(s.room||"")+'</td></tr>';
  }).join("");
  var manager = state.currentUser && ["SUPER_ADMIN","ADMIN"].indexOf(state.currentUser.role)>-1;
  return '<div class="page-header"><h2>Timetable</h2><p>Published teaching schedule. Your access is limited to your authorized teaching assignments.</p></div>'+
    '<div class="card"><div class="card-header"><h3>'+(v?escapeHtml(v.title||"Published timetable"):"Published timetable")+'</h3><span class="status-badge '+(v?'status-active':'status-inactive')+'">'+(v?'Published':'Not published')+'</span></div>'+
    (rows?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Day</th><th>Period</th><th>Time</th><th>Class</th><th>Subject</th><th>Teacher</th><th>Room</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty-state"><h3>No published timetable yet</h3><p>Your school timetable will appear here after an administrator publishes it.</p></div>')+'</div>'+
    (manager?'<div class="card"><div class="card-header"><h3>Timetable drafts</h3><button class="btn btn-ghost btn-sm" onclick="loadTimetableDrafts()">Refresh drafts</button></div><div id="tt-drafts"><p class="muted">Load drafts to manage timetable versions.</p></div></div>':'');
}
function loadTimetable(){
  _ttLoading=true;
  fetch("/.netlify/functions/timetable",{credentials:"same-origin"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load timetable.");return j;});})
  .then(function(j){_ttData=j;}).catch(function(e){toast(e.message||"Could not load timetable.","error");_ttData={version:null,slots:[]};})
  .finally(function(){_ttLoading=false;if(state&&state.view==="timetable")renderApp();});
}
function loadTimetableDrafts(){
  fetch("/.netlify/functions/timetable?action=drafts",{credentials:"same-origin"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load drafts.");return j;});})
  .then(function(j){var el=document.getElementById("tt-drafts");if(!el)return;el.innerHTML=(j.drafts||[]).map(function(d){return '<div class="list-row"><strong>'+escapeHtml(d.title)+'</strong><span>'+d.slots+' periods</span><button class="btn btn-primary btn-sm" onclick="publishTimetableDraft(\''+escapeHtml(d.id)+'\')">Publish</button></div>';}).join("")||'<p class="muted">No draft timetables.</p>';})
  .catch(function(e){toast(e.message||"Could not load drafts.","error");});
}
function publishTimetableDraft(id){
  if(!window.confirm("Publish this timetable? Published versions cannot be edited."))return;
  fetch("/.netlify/functions/timetable",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"publish",versionId:id})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Publish failed.");return j;});})
  .then(function(){toast("Timetable published.");_ttData=null;loadTimetable();})
  .catch(function(e){toast(e.message||"Could not publish timetable.","error");});
}
