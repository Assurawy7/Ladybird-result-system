/* ==========================================================================
   33 - TERM ARCHIVES
   Immutable historical term snapshots; records stay out of the active state.
   ========================================================================== */
var _termArchiveRows = [];
var _termArchivesLoaded = false;

function renderTermArchivesPanel(){
  var options = (state.terms || []).filter(function(t){
    return !(t.id === state.currentTermId && t.sessionId === state.currentSessionId);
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
        '<td>'+count+' key records</td><td><span class="status-badge status-active">Read-only</span></td></tr>';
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
    _termArchivesLoaded = false;
    loadTermArchives();
    apiGetState(-1).then(function(sync){
      if (sync && sync.ok && sync.state){ state = Object.assign({}, state, sync.state); renderApp(); }
    });
  }).finally(function(){ if (button){ button.disabled = false; button.textContent = "Create Archive"; } });
}
