/* Slice 6 — timetable staff view. Server is authoritative for all access and validation. */
var _ttData = null, _ttLoading = false, _ttEditingId = null, _ttError = "";
function renderTimetableView(){
  if (!_ttData && !_ttLoading && !_ttError) loadTimetable();
  if (_ttLoading) return '<div class="page-header"><h2>Timetable</h2><p>Published teaching schedule</p></div><div class="card" role="status" aria-busy="true"><div class="card-header"><h3>Loading timetable</h3></div><div class="lb-skeleton-list"><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span></div><span class="sr-only">Loading published timetable</span></div>';
  if (_ttError) return '<div class="page-header"><h2>Timetable</h2><p>Published teaching schedule</p></div><div class="empty-state lb-error-state" role="alert"><h3>Unable to load the timetable</h3><p>'+escapeHtml(_ttError)+'</p><button class="btn btn-secondary" type="button" onclick="retryTimetableLoad()">Try again</button></div>';
  var v = _ttData && _ttData.version, slots = (_ttData && _ttData.slots) || [];
  var days = ["","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  var rows = slots.map(function(s){
    var cl=byId(state.classArms,s.classArmId)||{}, sub=byId(state.subjects,s.subjectId)||{}, teacher=byId(state.users,s.teacherId)||{};
    return '<tr><td>'+escapeHtml(days[s.dayOfWeek]||"")+'</td><td>'+s.periodNo+'</td><td>'+escapeHtml(s.startsAt)+'–'+escapeHtml(s.endsAt)+'</td><td>'+escapeHtml(cl.name||"")+'</td><td>'+escapeHtml(sub.name||"")+'</td><td>'+escapeHtml(teacher.name||"")+'</td><td>'+escapeHtml(s.room||"")+'</td></tr>';
  }).join("");
  var manager = state.currentUser && ["SUPER_ADMIN","ADMIN"].indexOf(state.currentUser.role)>-1;
  return '<div class="page-header"><h2>Timetable</h2><p>Published teaching schedule. Your access is limited to your authorized teaching assignments.</p></div>'+
    (v&&rows?'<button class="btn btn-secondary" type="button" onclick="printTimetable()">Print / Save as PDF</button>':'')+'<div class="card"><div class="card-header"><h3>'+(v?escapeHtml(v.title||"Published timetable"):"Published timetable")+'</h3><span class="status-badge '+(v?'status-active':'status-inactive')+'">'+(v?'Published':'Not published')+'</span></div>'+
    (rows?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Day</th><th>Period</th><th>Time</th><th>Class</th><th>Subject</th><th>Teacher</th><th>Room</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty-state"><h3>No published timetable yet</h3><p>Your school timetable will appear here after an administrator publishes it.</p></div>')+'</div>'+
    (manager?renderTimetableManager():'');
}
function loadTimetable(){
  _ttLoading=true;_ttError="";
  fetch("/.netlify/functions/timetable",{credentials:"same-origin"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load timetable.");return j;});})
  .then(function(j){_ttData=j;}).catch(function(e){console.warn("Timetable request failed:",e);_ttData=null;_ttError="Check your connection and try again. If the problem continues, contact your school administrator.";})
  .finally(function(){_ttLoading=false;if(state&&state.view==="timetable")renderApp();});
}
function retryTimetableLoad(){
  _ttData=null;_ttError="";_ttLoading=false;
  loadTimetable();
  if(state&&state.view==="timetable")renderApp();
}
function loadTimetableDrafts(){
  fetch("/.netlify/functions/timetable?action=drafts",{credentials:"same-origin"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load drafts.");return j;});})
  .then(function(j){var el=document.getElementById("tt-drafts");if(!el)return;el.innerHTML=(j.drafts||[]).map(function(d){return '<div class="list-row"><strong>'+escapeHtml(d.title)+'</strong><span>'+d.slots+' periods</span><button class="btn btn-secondary btn-sm" onclick="editTimetableDraft(&quot;'+escapeHtml(d.id)+'&quot;)">Edit</button> <button class="btn btn-primary btn-sm" onclick="publishTimetableDraft(&quot;'+escapeHtml(d.id)+'&quot;)">Publish</button></div>';}).join("")||'<p class="muted">No draft timetables.</p>';})
  .catch(function(e){toast(e.message||"Could not load drafts.","error");});
}
function loadTimetableVersions(){
  fetch("/.netlify/functions/timetable?action=versions",{credentials:"same-origin"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load versions.");return j;});})
  .then(function(j){var el=document.getElementById("tt-versions");if(!el)return;var list=j.versions||[];
    el.innerHTML=list.length?list.map(function(v){return '<div class="list-row"><strong>'+escapeHtml(v.title||"School timetable")+'</strong><span>'+escapeHtml(v.status)+' · '+v.slots+' periods'+(v.published_at?' · published '+escapeHtml(String(v.published_at).slice(0,10)):'')+'</span><button class="btn btn-secondary btn-sm" onclick="restoreTimetableVersion(\''+escapeHtml(v.id)+'\')">Restore as new draft</button></div>';}).join(""):'<p class="muted">No published versions yet.</p>';})
  .catch(function(e){toast(e.message||"Could not load versions.","error");});
}
function restoreTimetableVersion(id){
  if(!window.confirm("Copy this version into a new draft? The published timetable is not changed until you publish the draft."))return;
  fetch("/.netlify/functions/timetable",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"restore-version",versionId:id})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Restore failed.");return j;});})
  .then(function(){toast("Restored as a new draft. Review it, then publish when ready.");loadTimetableDrafts();})
  .catch(function(e){toast(e.message||"Could not restore this version.","error");});
}
function publishTimetableDraft(id){
  if(!window.confirm("Publish this timetable? Published versions cannot be edited."))return;
  fetch("/.netlify/functions/timetable",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"publish",versionId:id})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Publish failed.");return j;});})
  .then(function(){toast("Timetable published.");_ttData=null;loadTimetable();})
  .catch(function(e){toast(e.message||"Could not publish timetable.","error");});
}


/* Manager-only timetable draft editor. The server revalidates every selected
   class, subject, teacher assignment and clash before storing the draft. */
function renderTimetableManager(){
  setTimeout(function(){var root=document.getElementById("tt-editor-rows");if(root&&!root.children.length)addTimetableEditorRow();},0);
  return '<div class="tt-manager-stack"><div class="card"><div class="card-header"><h3 id="tt-editor-heading">Create timetable draft</h3><span class="muted">Drafts are private until published</span></div>'+
    '<label>Timetable title<input id="tt-title" class="form-control" maxlength="100" value="School timetable"></label>'+
    '<div id="tt-editor-rows"></div>'+
    '<div class="form-actions"><button class="btn btn-secondary" onclick="addTimetableEditorRow()">Add period</button> <button class="btn btn-primary" onclick="saveTimetableDraft()">Save draft</button></div></div>'+
    '<div class="card"><div class="card-header"><h3>Timetable drafts</h3><button class="btn btn-ghost btn-sm" onclick="loadTimetableDrafts()">Refresh drafts</button></div><div id="tt-drafts"><p class="muted">Load drafts to manage timetable versions.</p></div></div>'+
    '<div class="card"><div class="card-header"><h3>Previous timetable versions</h3><button class="btn btn-ghost btn-sm" onclick="loadTimetableVersions()">Load versions</button></div><div id="tt-versions"><p class="muted">Published versions stay unchanged. Restoring one copies it into a new draft for you to review and publish.</p></div></div></div>'+
    '<script>/* rows are initialized after the page render */</script>';
}
function timetableOptions(items, label){
  return (items||[]).map(function(x){return '<option value="'+escapeHtml(x.id)+'">'+escapeHtml(x.name||x.fullName||x.username||x.id)+'</option>';}).join('');
}
var _ttDragRow=null;
function renumberTimetableGroup(day,classId){var root=document.getElementById("tt-editor-rows");if(!root)return;var n=1;Array.prototype.forEach.call(root.querySelectorAll(".tt-editor-row"),function(row){var d=row.querySelector('[data-tt="day"]').value,c=row.querySelector('[data-tt="class"]').value;if(d===day&&c===classId)row.querySelector('[data-tt="period"]').value=n++;});}
function ttMoveDraggedRow(target,clientY){
  if(!_ttDragRow||!target||target===_ttDragRow)return;
  var oldDay=_ttDragRow.querySelector('[data-tt="day"]').value,oldClass=_ttDragRow.querySelector('[data-tt="class"]').value;
  var newDay=target.querySelector('[data-tt="day"]').value,newClass=target.querySelector('[data-tt="class"]').value;
  var rect=target.getBoundingClientRect(),after=clientY>rect.top+rect.height/2;
  _ttDragRow.querySelector('[data-tt="day"]').value=newDay;
  _ttDragRow.querySelector('[data-tt="class"]').value=newClass;
  target.parentNode.insertBefore(_ttDragRow,after?target.nextSibling:target);
  renumberTimetableGroup(oldDay,oldClass);
  if(oldDay!==newDay||oldClass!==newClass)renumberTimetableGroup(newDay,newClass);
}
function ttPointerMove(e){
  if(!_ttDragRow)return;
  if(e.cancelable)e.preventDefault();
  var hit=document.elementFromPoint(e.clientX,e.clientY);
  var target=hit&&hit.closest?hit.closest(".tt-editor-row"):null;
  if(target)ttMoveDraggedRow(target,e.clientY);
}
function ttPointerEnd(){
  if(_ttDragRow){_ttDragRow.classList.remove("tt-dragging");_ttDragRow=null;}
  if(document.body)document.body.style.userSelect="";
}
var _ttPointerDragBound=false;
function addTimetableEditorRow(initial){
  var root=document.getElementById("tt-editor-rows");if(!root)return;
  var nextPeriod=1;
  Array.prototype.forEach.call(root.querySelectorAll('[data-tt="period"]'),function(field){var n=Number(field.value);if(Number.isFinite(n)&&n>=nextPeriod)nextPeriod=n+1;});
  var row=document.createElement("div");row.className="tt-editor-row card";row.draggable=true;row.setAttribute("aria-label","Timetable period. Drag the handle to reorder or move between day and class slots.");
  row.addEventListener("dragstart",function(e){_ttDragRow=row;row.classList.add("tt-dragging");if(e.dataTransfer){e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain","timetable-period");}});
  row.addEventListener("dragend",function(){row.classList.remove("tt-dragging");_ttDragRow=null;});
  row.addEventListener("dragover",function(e){if(_ttDragRow&&_ttDragRow!==row)e.preventDefault();});
  row.addEventListener("drop",function(e){if(!_ttDragRow||_ttDragRow===row)return;e.preventDefault();ttMoveDraggedRow(row,e.clientY);});
  row.innerHTML='<div class="tt-drag-handle" title="Drag to reorder" aria-hidden="true">⠿ Drag to reorder</div><div class="form-grid">'+
    '<label>Day<select data-tt="day"><option value="1">Monday</option><option value="2">Tuesday</option><option value="3">Wednesday</option><option value="4">Thursday</option><option value="5">Friday</option><option value="6">Saturday</option><option value="7">Sunday</option></select></label>'+
    '<label>Period<input data-tt="period" type="number" min="1" max="20" value="'+(initial?escapeHtml(initial.periodNo):nextPeriod)+'"></label>'+
    '<label>Start<input data-tt="start" type="time" value="08:00"></label>'+
    '<label>End<input data-tt="end" type="time" value="08:40"></label>'+
    '<label>Class <span class="tt-required" aria-hidden="true">*</span><select data-tt="class" required><option value="">Select class</option>'+timetableOptions(state.classArms)+'</select></label>'+
    '<label>Subject <span class="tt-required" aria-hidden="true">*</span><select data-tt="subject" required><option value="">Select subject</option>'+timetableOptions(state.subjects)+'</select></label>'+
    '<label>Teacher <span class="tt-required" aria-hidden="true">*</span><select data-tt="teacher" required><option value="">Select teacher</option>'+timetableOptions((state.users||[]).filter(function(u){return u.active&&u.role==="TEACHER";}))+'</select></label>'+
    '<label>Room <span class="muted">(Optional)</span><input data-tt="room" maxlength="40" placeholder="Optional"></label></div>'+
    '<div class="tt-row-error" role="alert" aria-live="polite"></div>'+
    '<button type="button" class="btn btn-ghost btn-sm" onclick="this.parentNode.remove()">Remove period</button>';
  var handle=row.querySelector(".tt-drag-handle");
  if(handle){
    handle.addEventListener("pointerdown",function(e){
      if(e.pointerType==="mouse"&&e.button!==0)return;
      e.preventDefault();_ttDragRow=row;row.classList.add("tt-dragging");document.body.style.userSelect="none";
      if(!_ttPointerDragBound){document.addEventListener("pointermove",ttPointerMove,{passive:false});document.addEventListener("pointerup",ttPointerEnd);document.addEventListener("pointercancel",ttPointerEnd);_ttPointerDragBound=true;}
    });
  }
  root.appendChild(row);
  if(initial){
    var values={day:initial.dayOfWeek,period:initial.periodNo,start:initial.startsAt,end:initial.endsAt,class:initial.classArmId,subject:initial.subjectId,teacher:initial.teacherId,room:initial.room||""};
    Object.keys(values).forEach(function(k){var field=row.querySelector('[data-tt="'+k+'"]');if(field)field.value=values[k];});
  }
}
function editTimetableDraft(id){
  fetch("/.netlify/functions/timetable?action=draft&id="+encodeURIComponent(id),{credentials:"same-origin"})
    .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load draft.");return j;});})
    .then(function(j){
      _ttEditingId=id;
      var root=document.getElementById("tt-editor-rows");if(!root)return;
      root.innerHTML="";
      var title=document.getElementById("tt-title");if(title)title.value=j.draft.title||"School timetable";
      (j.slots||[]).forEach(function(slot){addTimetableEditorRow(slot);});
      if(!j.slots||!j.slots.length)addTimetableEditorRow();
      var heading=document.getElementById("tt-editor-heading");if(heading)heading.textContent="Edit timetable draft";
      toast("Draft loaded for editing.");
    }).catch(function(e){toast(e.message||"Could not load draft.","error");});
}
function saveTimetableDraft(){
  var root=document.getElementById("tt-editor-rows"), rows=root?Array.prototype.slice.call(root.querySelectorAll(".tt-editor-row")):[];
  if(!rows.length){toast("Add at least one timetable period.","warn");return;}
  var slots=[], invalid=false;
  rows.forEach(function(row,index){
    function val(k){var x=row.querySelector('[data-tt="'+k+'"]');return x?x.value:"";}
    var slot={dayOfWeek:Number(val("day")),periodNo:Number(val("period")),startsAt:val("start"),endsAt:val("end"),classArmId:val("class"),subjectId:val("subject"),teacherId:val("teacher"),room:val("room")};
    var errors=[];
    if(!Number.isInteger(slot.periodNo)||slot.periodNo<1||slot.periodNo>20)errors.push("Period number must be between 1 and 20.");
    if(!slot.classArmId)errors.push("Select a class.");
    if(!slot.subjectId)errors.push("Select a subject.");
    if(!slot.teacherId)errors.push("Select a teacher.");
    if(!slot.startsAt||!slot.endsAt)errors.push("Enter both start and end times.");
    else if(slot.endsAt<=slot.startsAt)errors.push("End time must be later than start time.");
    var errorBox=row.querySelector(".tt-row-error");
    if(errorBox){errorBox.textContent=errors.join(" ");errorBox.style.display=errors.length?"block":"none";}
    row.classList.toggle("tt-row-invalid",errors.length>0);
    if(errors.length)invalid=true;
    slots.push(slot);
  });
  for(var i=0;i<slots.length;i++){
    for(var j=i+1;j<slots.length;j++){
      var a=slots[i],b=slots[j];
      if(a.dayOfWeek!==b.dayOfWeek||!(a.startsAt<b.endsAt&&b.startsAt<a.endsAt))continue;
      var clashes=[];
      if(a.classArmId&&a.classArmId===b.classArmId)clashes.push("the same class");
      if(a.teacherId&&a.teacherId===b.teacherId)clashes.push("the same teacher");
      if(a.room&&b.room&&a.room.trim().toLowerCase()===b.room.trim().toLowerCase())clashes.push("room "+a.room);
      if(clashes.length){
        invalid=true;
        [i,j].forEach(function(index){
          var box=rows[index].querySelector(".tt-row-error");
          var msg="This time overlaps another period for "+clashes.join(", ")+".";
          if(box){box.textContent+=(box.textContent?" ":"")+msg;box.style.display="block";}
          rows[index].classList.add("tt-row-invalid");
        });
      }
    }
  }
  if(invalid){var first=root.querySelector(".tt-row-invalid");if(first)first.scrollIntoView({behavior:"smooth",block:"center"});toast("Please correct the highlighted timetable periods before saving.","warn");return;}

  fetch("/.netlify/functions/timetable",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"save-draft",versionId:_ttEditingId||undefined,title:(document.getElementById("tt-title")||{}).value||"School timetable",slots:slots})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not save timetable draft.");return j;});})
  .then(function(j){toast("Draft saved with "+j.slots+" periods.");_ttEditingId=null;root.innerHTML="";addTimetableEditorRow();var heading=document.getElementById("tt-editor-heading");if(heading)heading.textContent="Create timetable draft";loadTimetableDrafts();})
  .catch(function(e){toast(e.message||"Could not save timetable draft.","error");});
}

/* Print only the currently authorized, server-filtered timetable view. */
function printTimetable(){
  var data=_ttData||{}, slots=data.slots||[];
  if(!data.version||!slots.length){toast("There is no published timetable to print.","warn");return;}
  var area=document.getElementById("print-area");
  if(!area){toast("The print area is unavailable.","error");return;}
  var days=["","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  var rows=slots.map(function(s){
    var cl=byId(state.classArms,s.classArmId)||{},sub=byId(state.subjects,s.subjectId)||{},teacher=byId(state.users,s.teacherId)||{};
    return "<tr><td>"+escapeHtml(days[s.dayOfWeek]||"")+"</td><td>"+escapeHtml(s.periodNo)+"</td><td>"+escapeHtml(s.startsAt)+"–"+escapeHtml(s.endsAt)+"</td><td>"+escapeHtml(cl.name||"")+"</td><td>"+escapeHtml(sub.name||"")+"</td><td>"+escapeHtml(teacher.name||"")+"</td><td>"+escapeHtml(s.room||"")+"</td></tr>";
  }).join("");
  var previous=area.innerHTML, restored=false;
  function restore(){if(restored)return;restored=true;area.innerHTML=previous;window.removeEventListener("afterprint",restore);}
  area.innerHTML='<section class="timetable-print-sheet"><h1>'+escapeHtml(data.version.title||"Published timetable")+'</h1><p>'+escapeHtml((state.school&&state.school.name)||"")+'</p><table><thead><tr><th>Day</th><th>Period</th><th>Time</th><th>Class</th><th>Subject</th><th>Teacher</th><th>Room</th></tr></thead><tbody>'+rows+'</tbody></table></section>';
  window.addEventListener("afterprint",restore);
  try{window.print();}catch(e){restore();toast("Could not open the print dialog.","error");}
}
