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
        '<td>'+count+' key records</td><td><span class="status-badge status-active">Read-only</span> <button class="btn btn-sm btn-secondary" onclick="printArchivedClass(\''+a.id+'\')">Print PDF</button></td></tr>';
    }).join("")+'</tbody></table></div>';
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


function printArchivedClass(archiveId){
  toast("Loading archived report data…");
  apiCall("/term-archives?id="+encodeURIComponent(archiveId), {method:"GET"}).then(function(r){
    if (!r.ok || !r.archive || !r.archive.snapshot){ toast(r.error || "Could not open this archive.", "error"); return; }
    var snap = r.archive.snapshot;
    var refs = snap.referenceData || {};
    var academic = snap.academic || {};
    var classes = (refs.classArms || []).filter(function(c){
      return (academic.scores || []).some(function(score){return score.classArmId===c.id;});
    });
    if (!classes.length){ toast("No scored classes were found in this archive.", "error"); return; }
    var names = classes.map(function(c){return c.name;});
    var picked = window.prompt("Enter the exact class name to print:\n"+names.join("\n"), names[0]);
    if (!picked) return;
    var ca = classes.find(function(c){return c.name.toLowerCase()===picked.trim().toLowerCase();});
    if (!ca){ toast("Class name not found in this archive.", "error"); return; }
    var oldState = state;
    var merged = Object.assign({}, oldState, refs, academic, {
      sessions: (oldState.sessions || []).concat([snap.session]).filter(function(x,i,a){return a.findIndex(function(y){return y.id===x.id;})===i;}),
      terms: (oldState.terms || []).concat([snap.term]).filter(function(x,i,a){return a.findIndex(function(y){return y.id===x.id;})===i;}),
      currentSessionId: snap.session.id,
      currentTermId: snap.term.id
    });
    try {
      state = merged;
      var classStudents = (refs.students || []).filter(function(stu){
        return stu.classArmId===ca.id || (academic.scores || []).some(function(sc){return sc.studentId===stu.id && sc.classArmId===ca.id;});
      });
      if (!classStudents.length){ toast("No students were found for this class.", "error"); return; }
      var studentName = window.prompt("Enter a student name for one report card, or leave blank to print the whole class:", "");
      if (studentName === null) return;
      if (studentName.trim()) classStudents = classStudents.filter(function(stu){return String(stu.name||"").toLowerCase()===studentName.trim().toLowerCase();});
      if (!classStudents.length){ toast("No matching student was found in this class.", "error"); return; }
      var ids = classStudents.map(function(stu){return stu.id;});
      var html = ids.map(function(id){return generateReportCardHtml(id, ca.id, snap.session.id, snap.term.id);}).join("");
      var printArea = el("print-area");
      printArea.innerHTML = html;
      fitInPrintArea(printArea);
      toast("Use your browser's Print menu and choose Save as PDF.");
      setTimeout(function(){ window.print(); }, 250);
    } catch(e) {
      console.error("archive report rendering failed", e);
      toast("Could not prepare the archived report cards.", "error");
    } finally {
      state = oldState;
    }
  });
}
