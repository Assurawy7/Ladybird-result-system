/* ==========================================================================
   31 - DAILY ATTENDANCE (UPGRADE, slice 4)
   Daily register per class (P present / A absent / L late / E excused), corrections with a reason,
   monthly summaries with warnings, and one button to copy the term totals into the report card.
   Form Teachers see their own class only; whole-school roles can open any class.
   The server re-checks every permission; this screen only decides what to show.
   Needs an internet connection for now (offline attendance arrives with the offline-sync slice).
   ========================================================================== */

var ATT = { tab:"register", classArmId:"", date:"", reg:null, loadingKey:"", edits:{}, notes:{}, reason:"", month:"", summary:null, saving:false };
var ATT_LABELS = { P:"Present", A:"Absent", L:"Late", E:"Excused" };

function attGet(action, params){
  var q = "?action=" + encodeURIComponent(action);
  Object.keys(params||{}).forEach(function(k){ var v = params[k]; if (v !== undefined && v !== null && v !== "") q += "&" + k + "=" + encodeURIComponent(v); });
  return apiCall("/attendance" + q, { method:"GET" });
}
function attPost(body){ return apiCall("/attendance", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(body) }); }
function attToday(){ var d = new Date(); return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2); }
function attClasses(){
  var u = state.currentUser;
  if (u.role === "TEACHER") return state.classArms.filter(function(c){ return myFormClassArmIds(u.id).indexOf(c.id) > -1; });
  return state.classArms.filter(function(c){ return c.active !== false; });
}
function attInit(){
  var cls = attClasses();
  if (!ATT.classArmId || !cls.some(function(c){ return c.id === ATT.classArmId; })) { ATT.classArmId = cls.length ? cls[0].id : ""; ATT.reg = null; ATT.summary = null; }
  if (!ATT.date) ATT.date = attToday();
  if (!ATT.month) ATT.month = attToday().slice(0,7);
}

function renderAttendanceView(){
  var user = state.currentUser;
  assertPermission(["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR","TEACHER"].indexOf(user.role) > -1, "You do not have access to attendance.");
  attInit();
  var cls = attClasses();
  if (!cls.length) return '<div class="page-header"><h2>Attendance</h2></div><div class="empty-state"><h3>No class assigned</h3><p>Attendance is taken by the Form Teacher of a class.</p></div>';
  var classSel = cls.length > 1 ? '<div><label class="field-label">Class</label><select class="field-input field-input-sm" onchange="attSetClass(this.value)">'+cls.map(function(c){ return '<option value="'+escapeHtml(c.id)+'"'+(c.id===ATT.classArmId?' selected':'')+'>'+escapeHtml(c.name)+'</option>'; }).join("")+'</select></div>' : "";
  var tabs = [["register","Daily register"],["summary","Summary"]].map(function(t){ return '<button class="tab-btn'+(ATT.tab===t[0]?' active':'')+'" onclick="attSwitchTab(\''+t[0]+'\')">'+t[1]+'</button>'; }).join("");
  return '<div class="page-header"><h2>Attendance</h2><p>'+escapeHtml(classArmName(ATT.classArmId))+' &middot; '+escapeHtml(sessionName(state.currentSessionId))+' &middot; '+escapeHtml(termName(state.currentTermId))+'</p></div>'+
    '<div class="tab-bar tab-bar-wrap">'+tabs+'</div>' + (ATT.tab === "summary" ? renderAttSummary(classSel) : renderAttRegister(classSel));
}
function attSwitchTab(t){ ATT.tab = t; renderApp(); }
function attSetClass(id){ ATT.classArmId = id; ATT.reg = null; ATT.summary = null; ATT.edits = {}; ATT.notes = {}; ATT.reason = ""; renderApp(); }

/* ---------------- daily register ---------------- */
function attLoadRegister(){
  var key = ATT.classArmId + "|" + ATT.date;
  if (ATT.reg && ATT.reg._key === key) return;
  if (ATT.loadingKey === key) return;
  ATT.loadingKey = key;
  attGet("register", { classArmId: ATT.classArmId, date: ATT.date }).then(function(res){
    ATT.loadingKey = "";
    if (ATT.classArmId + "|" + ATT.date !== key) return;           // the person already moved on
    ATT.reg = res.ok ? Object.assign({ _key: key }, res) : { _key: key, error: res.error || "Could not load the register.", offline: !!res._networkError };
    ATT.edits = {}; ATT.notes = {}; ATT.reason = "";
    if (ATT.reg.students) ATT.reg.students.forEach(function(s){ if (s.status) ATT.edits[s.id] = s.status; if (s.note) ATT.notes[s.id] = s.note; });
    if (state.view === "attendance") renderApp();
  }).catch(function(err){
    console.warn("Attendance register request failed:",err);
    if (ATT.classArmId + "|" + ATT.date !== key) return;
    ATT.loadingKey = "";
    ATT.reg = { _key:key, error:"Unable to load the attendance register. Check your connection and try again.", offline:true };
    if (state.view === "attendance") renderApp();
  });
}
function renderAttRegister(classSel){
  attLoadRegister();
  var bar = '<div class="card fees-toolbar">'+classSel+'<div><label class="field-label">Date</label><input type="date" class="field-input field-input-sm" max="'+attToday()+'" value="'+ATT.date+'" onchange="attSetDate(this.value)"/></div></div>';
  var r = ATT.reg;
  if (!r || r._key !== ATT.classArmId + "|" + ATT.date) return bar + '<div class="card" role="status" aria-busy="true"><div class="card-header"><h3>Loading attendance register</h3></div><div class="lb-skeleton-list"><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span></div><span class="sr-only">Loading attendance register</span></div>';
  if (r.error) return bar + '<div class="empty-state"><h3>Could not open the register</h3><p>'+escapeHtml(r.error)+'</p><button class="btn btn-secondary" onclick="attReload()">Try again</button></div>';
  if (!r.students.length) return bar + '<div class="empty-state"><p>There are no active students in this class.</p></div>';
  var counts = { P:0, A:0, L:0, E:0, none:0 };
  var rows = r.students.map(function(s, i){
    var st = ATT.edits[s.id] || null; counts[st || "none"]++;
    var btns = ["P","A","L","E"].map(function(k){ return '<button type="button" class="att-btn att-'+k+(st===k?' on':'')+'" aria-pressed="'+(st===k)+'" onclick="attMark(\''+escapeHtml(s.id)+'\',\''+k+'\')" '+(r.canEdit?'':'disabled')+'>'+k+'<span>'+ATT_LABELS[k]+'</span></button>'; }).join("");
    return '<div class="att-row"><div class="att-who"><b>'+(i+1)+'. '+escapeHtml(s.name)+'</b><small>'+escapeHtml(s.admissionNo)+'</small>'+
      (st && st !== "P" ? '<input class="field-input field-input-sm att-note" placeholder="Note (optional)" maxlength="200" value="'+escapeHtml(ATT.notes[s.id]||"")+'" oninput="ATT.notes[\''+escapeHtml(s.id)+'\']=this.value" '+(r.canEdit?'':'disabled')+'/>' : '')+'</div><div class="att-btns">'+btns+'</div></div>';
  }).join("");
  var changed = attChangedCount();
  var head = r.exists ? '<div class="card" style="margin:0 0 12px;padding:12px 16px"><b>Register taken</b> by '+escapeHtml(r.takenBy||"")+(r.takenAt?' &middot; '+escapeHtml(String(r.takenAt).slice(0,16).replace("T"," ")):'')+
      (r.canEdit ? '<div class="muted">You can correct it below. Every correction needs a reason and is recorded.</div>' : '<div class="muted">This day is too old for you to change. Ask an Administrator if a correction is needed.</div>')+'</div>'
    : '<div class="card" style="margin:0 0 12px;padding:12px 16px">Nobody has taken the register for this day yet. <button class="btn btn-sm btn-secondary" onclick="attAllPresent()">Mark everyone present</button></div>';
  var reason = (r.exists && changed) ? '<div class="card" style="margin:12px 0"><label class="field-label">Reason for the correction *</label><input class="field-input" id="att-reason" maxlength="300" placeholder="e.g. Parent phoned: she was ill" value="'+escapeHtml(ATT.reason)+'" oninput="ATT.reason=this.value"/></div>' : '';
  var corr = r.corrections && r.corrections.length ? '<details class="card" style="margin:12px 0;padding:12px 16px"><summary><b>Corrections ('+r.corrections.length+')</b></summary>'+r.corrections.map(function(c){ var s = r.students.filter(function(x){return x.id===c.studentId;})[0]; return '<div class="muted" style="margin-top:6px">'+escapeHtml(s?s.name:c.studentId)+': '+ATT_LABELS[c.oldStatus]+' &rarr; '+ATT_LABELS[c.newStatus]+' &middot; '+escapeHtml(c.reason)+' ('+escapeHtml(c.correctedByName||"")+')</div>'; }).join("")+'</details>' : '';
  var foot = '<div class="att-foot"><span><b>'+counts.P+'</b> present &middot; <b>'+counts.A+'</b> absent &middot; <b>'+counts.L+'</b> late &middot; <b>'+counts.E+'</b> excused'+(counts.none?' &middot; <b style="color:#8E2A3B">'+counts.none+' not marked</b>':'')+'</span>'+
    (r.canEdit ? '<button class="btn btn-primary" id="att-save" onclick="attSave()" '+((r.exists && !changed) || (!r.exists && counts.none) || ATT.saving ? 'disabled' : '')+'>'+(r.exists?'Save corrections':'Save register')+'</button>' : '')+'</div>';
  return bar + head + '<div class="att-list">'+rows+'</div>' + reason + corr + foot;
}
function attSetDate(d){ if (!d) return; ATT.date = d; ATT.reg = null; renderApp(); }
function attReload(){ ATT.reg = null; ATT.loadingKey = ""; renderApp(); }
function attMark(studentId, status){
  if (!ATT.reg || !ATT.reg.canEdit) return;
  ATT.edits[studentId] = status; if (status === "P") delete ATT.notes[studentId];
  renderApp();
}
function attAllPresent(){ ATT.reg.students.forEach(function(s){ ATT.edits[s.id] = "P"; }); renderApp(); }
function attChangedCount(){
  if (!ATT.reg || !ATT.reg.exists) return 0;
  return ATT.reg.students.filter(function(s){ return (ATT.edits[s.id] || null) !== (s.status || null) || (ATT.notes[s.id] || "") !== (s.note || ""); }).length;
}
function attSave(){
  var r = ATT.reg; if (!r || ATT.saving) return;
  var marks = r.students.filter(function(s){ return ATT.edits[s.id]; }).map(function(s){ return { studentId: s.id, status: ATT.edits[s.id], note: ATT.notes[s.id] || "" }; });
  if (r.exists && ATT.reason.trim().length < 5){ toast("Please give a reason for the correction (at least 5 characters).", "error"); var f = el("att-reason"); if (f) f.focus(); return; }
  ATT.saving = true; renderApp();
  attPost({ action:"save", classArmId: ATT.classArmId, date: ATT.date, marks: marks, reason: ATT.reason.trim() }).then(function(res){
    ATT.saving = false;
    if (res.ok){
      toast(res.created ? "Register saved." : (res.changed ? "Correction saved." : "Nothing had changed."), "success");
      ATT.reg = null; ATT.summary = null; renderApp();
    } else {
      toast(res._networkError ? "No internet connection - nothing was saved. Please try again when you are online." : (res.error || "Could not save the register."), "error");
      renderApp();
    }
  });
}

/* ---------------- summary ---------------- */
function attLoadSummary(){
  var key = ATT.classArmId + "|" + ATT.month;
  if (ATT.summary && ATT.summary._key === key) return;
  if (ATT.loadingKey === "s" + key) return;
  ATT.loadingKey = "s" + key;
  attGet("monthly", { classArmId: ATT.classArmId, month: ATT.month }).then(function(res){
    ATT.loadingKey = "";
    ATT.summary = res.ok ? Object.assign({ _key: key }, res) : { _key: key, error: res.error || "Could not load." };
    if (state.view === "attendance" && ATT.tab === "summary") renderApp();
  });
}
function renderAttSummary(classSel){
  attLoadSummary();
  var bar = '<div class="card fees-toolbar">'+classSel+'<div><label class="field-label">Month</label><input type="month" class="field-input field-input-sm" value="'+ATT.month+'" max="'+attToday().slice(0,7)+'" onchange="attSetMonth(this.value)"/></div>'+
    '<div><button class="btn btn-secondary" onclick="attCopyToReportCards()">Use daily totals for report cards</button></div></div>';
  var s = ATT.summary;
  if (!s || s._key !== ATT.classArmId + "|" + ATT.month) return bar + '<div class="empty-state"><p>Loading&hellip;</p></div>';
  if (s.error) return bar + '<div class="empty-state"><p>'+escapeHtml(s.error)+'</p></div>';
  if (!s.registers) return bar + '<div class="empty-state"><p>No register was taken in this month.</p></div>';
  var warn = s.warnings.length ? '<div class="card" style="margin-bottom:14px;border-left:4px solid #C0392B"><h3>Needs attention</h3>'+s.warnings.map(function(w){ return '<div class="p-row-lite"><b>'+escapeHtml(w.name)+'</b> &mdash; '+escapeHtml(w.reasons.join("; "))+'</div>'; }).join("")+'</div>' : "";
  var rows = s.rows.map(function(r){ return ['<strong>'+escapeHtml(r.name)+'</strong><div class="muted">'+escapeHtml(r.admissionNo)+'</div>', r.present, r.absent, r.late, r.excused, r.ratePercent === null ? "-" : r.ratePercent+"%", r.warnings.length ? '<span class="status-badge status-inactive">Check</span>' : ""]; });
  return bar + warn + '<div class="card"><h3>'+s.registers+' day'+(s.registers===1?"":"s")+' recorded &middot; class attendance '+(s.classRatePercent===null?"-":s.classRatePercent+"%")+'</h3>'+
    feesTable(["Student","Present","Absent","Late","Excused","Rate",""], rows, { num:[1,2,3,4,5] })+'<p class="muted">Rate = (present + late) &divide; recorded days. Excused days are not counted against the student.</p></div>';
}
function attSetMonth(m){ if (!m) return; ATT.month = m; ATT.summary = null; renderApp(); }

/* copy this term's daily totals into the report-card attendance boxes (the existing per-term record) */
function attCopyToReportCards(){
  var user = state.currentUser;
  assertPermission(isFormTeacherOf(user, ATT.classArmId), "Only the Form Teacher or an administrator can update report-card attendance.");
  attGet("term-summary", { classArmId: ATT.classArmId }).then(function(res){
    if (!res.ok){ toast(res.error || "Could not read the daily totals.", "error"); return; }
    if (!res.totalDays){ toast("No register has been taken this term yet.", "warn"); return; }
    var n = 0;
    res.students.forEach(function(s){
      var key = [s.studentId, res.sessionId, res.termId].join("::");
      var cur = state.attendance[key] || {};
      state.attendance[key] = Object.assign({}, cur, { totalDays: s.totalDays, present: s.present, absent: s.absent, late: s.late });
      n++;
    });
    addAudit(state, "Report-card attendance updated from daily registers", classArmName(ATT.classArmId) + " (" + n + " students, " + res.totalDays + " days)");
    scheduleSave();
    toast("Report-card attendance updated for " + n + " students (" + res.totalDays + " school days).", "success");
  });
}
