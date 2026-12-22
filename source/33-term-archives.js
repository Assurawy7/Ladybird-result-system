/* ==========================================================================
   33 - TERM ARCHIVES
   Immutable historical term snapshots; records stay out of the active state.
   ========================================================================== */
var _termArchiveRows = [];
var _termArchivesLoaded = false;

function renderTermArchivesPanel(){
  var currentSessionIndex = (state.sessions || []).findIndex(function(x){return x.id===state.currentSessionId;});
  var currentTerm = byId(state.terms, state.currentTermId);
  var options = (state.terms || []).filter(function(t){
    var sessionIndex = (state.sessions || []).findIndex(function(x){return x.id===t.sessionId;});
    return sessionIndex < currentSessionIndex ||
      (t.sessionId===state.currentSessionId && currentTerm && t.order < currentTerm.order);
  }).map(function(t){
    var s = byId(state.sessions, t.sessionId);
    return '<option value="'+escapeHtml(t.sessionId+'::'+t.id)+'">'+escapeHtml((s?s.name:"")+' — '+t.name)+'</option>';
  }).join("");
  setTimeout(loadTermArchives, 0);
  return '<div class="card archive-panel" id="term-archives-panel">'+
    '<div class="card-header"><div><h3>Completed Term Archives</h3><p class="muted small">Store a verified, read-only copy before removing old term data from the active workspace.</p></div></div>'+
    '<div class="inline-add inline-add-wrap">'+
      '<select class="field-input" id="archive-term-select"><option value="">Choose a completed term</option>'+options+'</select>'+
      '<button class="btn btn-primary btn-sm" id="archive-term-btn" onclick="archiveSelectedTerm()">Create Archive</button>'+
    '</div>'+
    '<div id="term-archive-list"><div class="empty-inline">Loading archive history…</div></div>'+
  '</div>';
}

function loadTermArchives(){
  var host = el("term-archive-list");
  if (!host || _termArchivesLoaded) return;
  _termArchivesLoaded = true;
  apiCall("/term-archives", { method:"GET" }).then(function(r){
    if (!r.ok){ host.innerHTML = '<div class="empty-inline">Archive history is not available yet. '+escapeHtml(r.error||"")+'</div>'; return; }
    _termArchiveRows = r.archives || [];
    renderTermArchiveList();
  });
}
function renderTermArchiveList(){
  var host = el("term-archive-list"); if (!host) return;
  if (!_termArchiveRows.length){ host.innerHTML = '<div class="empty-inline">No terms have been archived yet.</div>'; return; }
  host.innerHTML = '<div class="table-wrap"><table class="data-table"><thead><tr><th>Session</th><th>Term</th><th>Archived</th><th>Records</th><th>Status</th></tr></thead><tbody>'+
    _termArchiveRows.map(function(a){
      var c = a.record_counts || {};
      var count = Number(c.scores||0)+Number(c.attendanceRegisters||0)+Number(c.invoices||0);
      return '<tr><td>'+escapeHtml(a.session_name)+'</td><td>'+escapeHtml(a.term_name)+'</td>'+
        '<td>'+escapeHtml(new Date(a.archived_at).toLocaleDateString())+'</td>'+
        '<td>'+count+' key records</td><td>'+(a.restored?'<span class="status-badge status-active">Restored · editable</span>':'<span class="status-badge status-inactive">Read-only</span>')+
        ' <button class="btn btn-sm btn-secondary" onclick="viewArchivedClassResults(\\''+a.id+'\\')">View results</button>'+
        (a.restored?'':' <button class="btn btn-sm btn-primary" onclick="restoreTermArchive(\''+a.id+'\')">Restore / Reopen</button>')+
        ' <button class="btn btn-sm btn-secondary" onclick="printArchivedClass(\''+a.id+'\')">Print PDF</button></td></tr>';
    }).join("")+'</tbody></table></div>';
}

function restoreTermArchive(archiveId){
  if (!window.confirm("Restore this completed term to the active school records? Its scores and related academic records will become editable again. The original archive snapshot will remain preserved.")) return;
  apiCall("/term-archives", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"restore",archiveId:archiveId})}).then(function(r){
    if (!r.ok){ toast(r.error || "The term could not be restored.", "error"); return; }
    toast("Term restored. Its results are editable again.");
    apiGetState(-1).then(function(sync){
      if (sync && sync.ok && sync.state) state = Object.assign({}, state, sync.state);
      _termArchivesLoaded = false;
      renderApp();
    });
  });
}

function archiveSelectedTerm(){
  var select = el("archive-term-select");
  if (!select || !select.value){ toast("Choose a completed term first.", "error"); return; }
  var parts = select.value.split("::");
  var sessionId = parts[0], termId = parts[1];
  var term = byId(state.terms, termId);
  if (!term || term.sessionId !== sessionId){ toast("That term could not be found.", "error"); return; }
  if (!window.confirm("Create a permanent read-only archive for "+sessionName(sessionId)+" — "+term.name+"? This will remove its academic records from the active workspace. Student profiles and financial history will be preserved.")) return;
  var button = el("archive-term-btn"); if (button){ button.disabled = true; button.textContent = "Archiving…"; }
  apiCall("/term-archives", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({sessionId:sessionId,termId:termId}) }).then(function(r){
    if (!r.ok){ toast(r.error || "Archive failed.", "error"); return; }
    toast("Term archived safely. Historical data is now read-only.");
    apiGetState(-1).then(function(sync){
      if (sync && sync.ok && sync.state){ state = Object.assign({}, state, sync.state); }
      _termArchivesLoaded = false;
      renderApp();
    });
  }).finally(function(){ if (button){ button.disabled = false; button.textContent = "Create Archive"; } });
}



/* Read-only historical report cards, generated from the checksum-verified
   archive snapshot without writing any historical data back to school_state. */
function viewArchivedClassResults(archiveId){
  var win=window.open("about:blank","_blank");
  if(!win){toast("Allow pop-ups to view archived results.","warn");return;}
  win.document.write("<!doctype html><html><head><title>Loading archived results</title></head><body style='font-family:system-ui;padding:24px'>Loading verified archived results…</body></html>");
  apiCall("/term-archives?id="+encodeURIComponent(archiveId)+"&summary=1",{method:"GET"}).then(function(summary){
    if(!summary.ok)throw new Error(summary.error||"Could not open this archive.");
    var classes=summary.classes||[];
    if(!classes.length)throw new Error("No scored classes were found in this archive.");
    var picked=window.prompt("Enter the exact class name to view:\\n"+classes.map(function(c){return c.name;}).join("\\n"),classes[0].name);
    if(!picked){win.close();return;}
    var ca=classes.find(function(c){return c.name.toLowerCase()===picked.trim().toLowerCase();});
    if(!ca)throw new Error("Class name not found in this archive.");
    return apiCall("/term-archives?id="+encodeURIComponent(archiveId)+"&classArmId="+encodeURIComponent(ca.id),{method:"GET"}).then(function(r){
      if(!r.ok||!r.snapshot)throw new Error(r.error||"Could not load archived class records.");
      var snap=r.snapshot,refs=snap.referenceData||{},academic=snap.academic||{},oldState=state;
      try{
        state=Object.assign({},oldState,refs,academic,{
          sessions:(oldState.sessions||[]).concat([snap.session]).filter(function(x,i,a){return a.findIndex(function(y){return y.id===x.id;})===i;}),
          terms:(oldState.terms||[]).concat([snap.term]).filter(function(x,i,a){return a.findIndex(function(y){return y.id===x.id;})===i;}),
          currentSessionId:snap.session.id,currentTermId:snap.term.id
        });
        var students=(refs.students||[]).filter(function(stu){return stu.classArmId===ca.id||(academic.scores||[]).some(function(sc){return sc.studentId===stu.id;});});
        if(!students.length)throw new Error("No students were found in this archived class.");
        var html=students.map(function(stu){return generateReportCardHtml(stu.id,ca.id,snap.session.id,snap.term.id);}).join("");
        win.document.open();
        win.document.write("<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>"+escapeHtml(ca.name)+" — "+escapeHtml(snap.term.name)+" archived results</title><link rel='stylesheet' href='/styles.css'><style>body{background:#fff;padding:18px}.archive-view-toolbar{position:sticky;top:0;z-index:20;padding:12px;background:#071630;color:#fff;border-radius:10px;margin-bottom:16px;display:flex;justify-content:space-between;gap:12px;align-items:center}.archive-view-toolbar button{padding:9px 14px;border:0;border-radius:8px;background:#D5B05C;color:#071630;font-weight:800}@media print{.archive-view-toolbar{display:none}body{padding:0}}</style></head><body><div class='archive-view-toolbar'><span>"+escapeHtml(snap.session.name)+" · "+escapeHtml(snap.term.name)+" · "+escapeHtml(ca.name)+" · Read-only</span><button onclick='window.print()'>Print / Save PDF</button></div>"+html+"</body></html>");
        win.document.close();
      }finally{state=oldState;}
    });
  }).catch(function(e){try{win.close();}catch(_){}toast(e.message||"Could not display archived results.","error");});
}

function printArchivedClass(archiveId){
  apiCall("/term-archives?id="+encodeURIComponent(archiveId)+"&summary=1", {method:"GET"}).then(function(summary){
    if (!summary.ok){ toast(summary.error || "Could not open this archive.", "error"); return; }
    var classes = summary.classes || [];
    if (!classes.length){ toast("No scored classes were found in this archive.", "error"); return; }
    var picked = window.prompt("Enter the exact class name to print:\\n"+classes.map(function(c){return c.name;}).join("\\n"), classes[0].name);
    if (!picked) return;
    var ca = classes.find(function(c){return c.name.toLowerCase()===picked.trim().toLowerCase();});
    if (!ca){ toast("Class name not found in this archive.", "error"); return; }
    toast("Loading only "+ca.name+" archive records…");
    return apiCall("/term-archives?id="+encodeURIComponent(archiveId)+"&classArmId="+encodeURIComponent(ca.id), {method:"GET"}).then(function(r){
      if (!r.ok || !r.snapshot){ toast(r.error || "Could not load this class archive.", "error"); return; }
      var snap = r.snapshot;
      var refs = snap.referenceData || {};
      var academic = snap.academic || {};
      var oldState = state;
      var merged = Object.assign({}, oldState, refs, academic, {
        sessions: (oldState.sessions || []).concat([snap.session]).filter(function(x,i,a){return a.findIndex(function(y){return y.id===x.id;})===i;}),
        terms: (oldState.terms || []).concat([snap.term]).filter(function(x,i,a){return a.findIndex(function(y){return y.id===x.id;})===i;}),
        currentSessionId: snap.session.id,
        currentTermId: snap.term.id
      });
      try {
        state = merged;
        var students = refs.students || [];
        var studentName = window.prompt("Enter a student name for one report card, or leave blank to print the whole class:", "");
        if (studentName === null) return;
        if (studentName.trim()) students = students.filter(function(stu){return String(stu.name||"").toLowerCase()===studentName.trim().toLowerCase();});
        if (!students.length){ toast("No matching student was found in this class.", "error"); return; }
        var html = students.map(function(stu){return generateReportCardHtml(stu.id, ca.id, snap.session.id, snap.term.id);}).join("");
        var printArea = el("print-area");
        printArea.innerHTML = html;
        fitInPrintArea(printArea);
        toast("Use Print and choose Save as PDF.");
        setTimeout(function(){ window.print(); }, 250);
      } catch(e) {
        console.error("archive report rendering failed", e);
        toast("Could not prepare the archived report cards.", "error");
      } finally {
        state = oldState;
      }
    });
  });
}
