/* ==========================================================================
   30 - SCHOOL FEES (UPGRADE, slice 3)
   Fee setup, invoices, MANUAL payments (cash / bank transfer / POS), discounts &
   waivers with approval, receipts, reversals and collection reports.
   All money is whole KOBO on the wire; people type and read Naira.
   No online payments exist anywhere in this module (decision D5).
   The server re-checks every permission - the checks below only decide what to show.
   ========================================================================== */

var FEES_ROLES = {
  config:  ["SUPER_ADMIN","ADMIN","ACCOUNTANT"],
  invoice: ["SUPER_ADMIN","ADMIN","ACCOUNTANT"],
  money:   ["SUPER_ADMIN","ACCOUNTANT"],
  approve: ["SUPER_ADMIN","ADMIN"],
  voidInv: ["SUPER_ADMIN","ADMIN"],
  editInv: ["SUPER_ADMIN","ADMIN"],
  read:    ["SUPER_ADMIN","ADMIN","ACCOUNTANT"],
  report:  ["SUPER_ADMIN","ADMIN","ACCOUNTANT","PROPRIETOR"],
  bulkVoid: ["SUPER_ADMIN","ADMIN","ACCOUNTANT"]
};
function feesCan(kind){ return !!state.currentUser && FEES_ROLES[kind].indexOf(state.currentUser.role) > -1; }

/* Receipt presentation is school-configurable, but deliberately allow-listed.
   Invalid or legacy values fall back to a safe, readable receipt design. */
function normalizeLadybirdReceiptDesign(input){
  input = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  var accent = typeof input.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(input.accent) ? input.accent.toUpperCase() : "#14213D";
  return {
    accent:accent,
    density:input.density === "compact" ? "compact" : "standard",
    showMotto:input.showMotto !== false,
    showContact:input.showContact !== false
  };
}

var FEES = { tab:"overview", ctx:"", loading:{}, summary:null, debtors:null, pending:null, cats:null, structs:null,
             invoices:null, filter:{ classArmId:"", status:"", search:"" }, report:null, repForm:null, detail:null, opId:null, receipt:null };

/* ---------- money (integers only - no floating point maths on money) ---------- */
function feesFmt(kobo){
  kobo = Math.round(Number(kobo)||0);
  var neg = kobo < 0; kobo = Math.abs(kobo);
  var whole = String(Math.floor(kobo/100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (neg?"-":"") + "\u20A6" + whole + "." + ("0"+(kobo%100)).slice(-2);
}
/* "15,000.50" -> 1500050 ; returns null for anything that is not a valid amount */
function feesParseNaira(text){
  var s = String(text==null?"":text).replace(/[,\s\u20A6]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  var p = s.split(".");
  var k = parseInt(p[0],10)*100 + (p[1] ? parseInt((p[1]+"0").slice(0,2),10) : 0);
  return (isFinite(k) && k <= 10000000000000) ? k : null;
}
function feesNairaInput(kobo){ kobo = Number(kobo)||0; return String(Math.floor(kobo/100)) + ((kobo%100) ? "." + ("0"+(kobo%100)).slice(-2) : ""); }

var FEES_ONES = ["","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"];
var FEES_TENS = ["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];
function feesWords(n){
  if (n === 0) return "Zero";
  function below1000(x){
    var out = [];
    if (x >= 100){ out.push(FEES_ONES[Math.floor(x/100)] + " Hundred"); x = x % 100; if (x) out.push("and"); }
    if (x >= 20){ out.push(FEES_TENS[Math.floor(x/10)] + (x%10 ? "-" + FEES_ONES[x%10] : "")); }
    else if (x > 0){ out.push(FEES_ONES[x]); }
    return out.join(" ");
  }
  var units = [[1000000000,"Billion"],[1000000,"Million"],[1000,"Thousand"]];
  var parts = [];
  units.forEach(function(u){ if (n >= u[0]){ parts.push(below1000(Math.floor(n/u[0])) + " " + u[1]); n = n % u[0]; } });
  if (n > 0){ var tail = below1000(n); parts.push((parts.length && n < 100 ? "and " : "") + tail); }
  return parts.join(" ");
}
function feesAmountInWords(kobo){
  kobo = Math.round(Number(kobo)||0);
  var naira = Math.floor(kobo/100), k = kobo % 100;
  var s = feesWords(naira) + " Naira";
  if (k) s += " and " + feesWords(k) + " Kobo";
  return s + " Only";
}

/* ---------- server calls ---------- */
function feesGet(action, params){
  var q = "?action=" + encodeURIComponent(action);
  Object.keys(params||{}).forEach(function(k){ var v = params[k]; if (v !== undefined && v !== null && v !== "") q += "&" + k + "=" + encodeURIComponent(v); });
  return apiCall("/fees" + q, { method:"GET" });
}
function feesPost(body){
  return apiCall("/fees", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(body) });
}
function feesFail(res){ toast((res && res.error) || "Something went wrong. Please try again.", "error"); }
function feesRefresh(){ if (state.view === "fees") renderApp(); }
function feesCtx(){ return { sessionId: state.currentSessionId, termId: state.currentTermId }; }
function feesSyncCtx(){
  var key = state.currentSessionId + "|" + state.currentTermId;
  if (FEES.ctx !== key){ FEES.ctx = key; FEES.summary = null; FEES.debtors = null; FEES.invoices = null; FEES.report = null; FEES.structs = null; FEES.pending = null; FEES.loading = {}; }
}
/* load once; on failure remember the error so we never retry in a loop */
function feesEnsure(key, loader){
  if (FEES[key] !== null || FEES.loading[key]) return;
  FEES.loading[key] = true;
  Promise.resolve().then(loader).then(function(res){
    FEES[key] = res && res.ok ? res : { error: (res && res.error) || "Could not load.", code: res && res.code };
  }).catch(function(err){
    console.warn("Fees data request failed:", key, err);
    FEES[key] = { error:"We could not load this fees information. Check your connection and try again." };
  }).finally(function(){
    FEES.loading[key] = false;
    feesRefresh();
  });
}
function feesLoadSummary(){ feesEnsure("summary", function(){ return feesGet("summary", feesCtx()); }); }
function feesLoadDebtors(){ feesEnsure("debtors", function(){ return feesGet("report", { type:"debtors", sessionId: state.currentSessionId, termId: state.currentTermId }); }); }
function feesLoadPending(){ if (feesCan("approve") || feesCan("money")) feesEnsure("pending", function(){ return feesGet("pending-adjustments"); }); }
function feesLoadCats(){ feesEnsure("cats", function(){ return feesGet("categories"); }); }
function feesLoadStructs(){ feesEnsure("structs", function(){ return feesGet("structures", { sessionId: state.currentSessionId }); }); }
function feesInvoiceQuery(offset){
  return feesGet("invoices", { sessionId: state.currentSessionId, termId: state.currentTermId,
    classArmId: FEES.filter.classArmId, status: FEES.filter.status, search: FEES.filter.search,
    limit: 300, offset: offset || 0 });
}
function feesLoadInvoices(){
  feesEnsure("invoices", function(){ return feesInvoiceQuery(0); });
}
function feesLoadMoreInvoices(){
  var current = FEES.invoices;
  if (!current || current.error || !current.hasMore || FEES.loading.more) return;
  FEES.loading.more = true;
  var requestedFilter = [state.currentSessionId, state.currentTermId, FEES.filter.classArmId, FEES.filter.status, FEES.filter.search].join("|");
  feesInvoiceQuery(current.offset + current.invoices.length).then(function(res){
    var liveFilter = [state.currentSessionId, state.currentTermId, FEES.filter.classArmId, FEES.filter.status, FEES.filter.search].join("|");
    if (FEES.invoices !== current || liveFilter !== requestedFilter) return;
    if (!res || !res.ok) { toast((res && res.error) || "Could not load more invoices.", "error"); return; }
    var seen = {};
    (current.invoices || []).forEach(function(x){ seen[x.id] = true; });
    var next = (res.invoices || []).filter(function(x){ if (seen[x.id]) return false; seen[x.id] = true; return true; });
    FEES.invoices = Object.assign({}, res, { invoices:(current.invoices || []).concat(next) });
  }).catch(function(){ toast("Could not load more invoices. Check your connection and try again.", "error"); })
    .finally(function(){ FEES.loading.more = false; feesRefresh(); });
}
function feesReload(keys){ keys.forEach(function(k){ FEES[k] = null; FEES.loading[k] = false; }); }
function feesErrorBox(res){
  if (res && res.code === "NOT_MIGRATED") return '<div class="empty-state"><h3>Fees are not switched on for this school yet</h3><p>The database update (migration 0003) has not been applied. Ask the person who manages your deployment to apply it.</p></div>';
  return '<div class="empty-state"><h3>Could not load</h3><p>'+escapeHtml(res.error)+'</p><button class="btn btn-secondary" onclick="feesRetry()">Try again</button></div>';
}
function feesRetry(){ FEES.summary = FEES.debtors = FEES.pending = FEES.cats = FEES.structs = FEES.invoices = null; FEES.loading = {}; renderApp(); }

/* ---------- small html helpers ---------- */
function feesStatusBadge(status){
  var map = { PAID:["status-active","Paid"], PART_PAID:["status-repeated","Part paid"], UNPAID:["status-pending","Unpaid"], VOID:["status-inactive","Void"] };
  var m = map[status] || ["status-pending", status];
  return '<span class="status-badge '+m[0]+'">'+m[1]+'</span>';
}
function feesTable(headers, rows, opts){
  opts = opts || {};
  var num = opts.num || [];
  var head = headers.map(function(h,i){ return '<th'+(num.indexOf(i)>-1?' class="num"':'')+'>'+h+'</th>'; }).join("");
  var body = rows.map(function(r){
    return '<tr>'+r.map(function(c,i){ return '<td data-label="'+escapeHtml(headers[i].replace(/<[^>]*>/g,""))+'"'+(num.indexOf(i)>-1?' class="num"':'')+'>'+c+'</td>'; }).join("")+'</tr>';
  }).join("");
  return '<div class="table-wrap"><table class="data-table stack-mobile"><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}
function feesOptions(list, selected, blankLabel){
  return (blankLabel!==undefined ? '<option value="">'+escapeHtml(blankLabel)+'</option>' : '') +
    list.map(function(x){ return '<option value="'+escapeHtml(x[0])+'"'+(String(x[0])===String(selected)?' selected':'')+'>'+escapeHtml(x[1])+'</option>'; }).join("");
}
function feesClassOptions(selected, blank){ return feesOptions(state.classArms.filter(function(c){return c.active!==false;}).map(function(c){ return [c.id, c.name]; }), selected, blank); }
function feesContextLine(){ return escapeHtml(sessionName(state.currentSessionId)) + " &middot; " + escapeHtml(termName(state.currentTermId)); }
function feesToday(){ var d = new Date(); return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2); }
function feesDateNice(iso){ if (!iso) return ""; var p = String(iso).slice(0,10).split("-"); var m = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]; return p.length===3 ? (parseInt(p[2],10)+" "+m[parseInt(p[1],10)-1]+" "+p[0]) : iso; }
function feesUserName(id){ return userName(id) || id || ""; }
function feesMethodLabel(m){ return { CASH:"Cash", TRANSFER:"Bank transfer", POS:"POS" }[m] || m; }

/* ==========================================================================
   MAIN VIEW
   ========================================================================== */
function renderFeesView(){
  var user = state.currentUser;
  assertPermission(FEES_ROLES.report.indexOf(user.role) > -1, "You do not have access to school fees.");
  feesSyncCtx();
  var tabs = user.role === "PROPRIETOR" ? [["overview","Overview"],["reports","Reports"]] : [["overview","Overview"],["invoices","Invoices"],["setup","Fee Setup"],["reports","Reports"]];
  if (!tabs.some(function(t){ return t[0] === FEES.tab; })) FEES.tab = "overview";
  var tabHtml = tabs.map(function(t){ return '<button class="tab-btn'+(FEES.tab===t[0]?' active':'')+'" onclick="feesSwitchTab(\''+t[0]+'\')">'+t[1]+'</button>'; }).join("");
  var body = FEES.tab === "invoices" ? renderFeesInvoices() : FEES.tab === "setup" ? renderFeesSetup() : FEES.tab === "reports" ? renderFeesReports() : renderFeesOverview();
  return '<div class="page-header"><h2>School Fees</h2><p>'+feesContextLine()+' &middot; amounts in Naira (&#8358;)</p></div><div class="tab-bar tab-bar-wrap">'+tabHtml+'</div>'+body;
}
function feesSwitchTab(tab){ FEES.tab = tab; renderApp(); }

/* ---------------- overview ---------------- */
function renderFeesOverview(){
  feesLoadSummary(); feesLoadDebtors(); feesLoadPending();
  var s = FEES.summary, html = "";
  if (!s) return '<div class="card fees-loading-card" role="status" aria-busy="true"><div class="card-header"><h3>Loading fees overview</h3></div><div class="lb-skeleton-list"><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span></div><span class="sr-only">Loading fees overview</span></div>';
  if (s.error) return feesErrorBox(s);
  html += '<div class="stat-grid">'+
    statCard("Total billed", feesFmt(s.billedKobo), "info") +
    statCard("Collected", feesFmt(s.collectedKobo), "good") +
    statCard("Outstanding", feesFmt(s.outstandingKobo), s.outstandingKobo>0?"warn":"good") +
    statCard("Students owing", s.studentsOwing) + '</div>';
  var pend = FEES.pending;
  if (pend && !pend.error && pend.adjustments && pend.adjustments.length){
    html += '<div class="card" style="margin-top:18px"><h3>Waiting for approval ('+pend.adjustments.length+')</h3>'+
      feesTable(["Student","Invoice","Type","Amount","Reason", feesCan("approve")?"Decision":""], pend.adjustments.map(function(a){
        return [escapeHtml(a.studentName)+'<div class="muted">'+escapeHtml(a.classLabel)+'</div>', escapeHtml(a.invoiceNo), escapeHtml(a.kind.toLowerCase()), feesFmt(a.amountKobo), escapeHtml(a.reason),
          feesCan("approve") ? '<button class="btn btn-sm btn-primary" onclick="feesDecide(\''+escapeHtml(a.id)+'\',true)">Approve</button> <button class="btn btn-sm btn-ghost" onclick="feesDecide(\''+escapeHtml(a.id)+'\',false)">Reject</button>' : '<span class="muted">Pending</span>'];
      }), { num:[3] }) + '</div>';
  }
  var d = FEES.debtors;
  html += '<div class="card" style="margin-top:18px"><div class="page-header-row"><h3>Biggest outstanding balances</h3>'+(feesCan("read")?'<button class="btn btn-sm btn-secondary" onclick="feesSwitchTab(\'invoices\')">Open invoices</button>':'')+'</div>';
  if (!d) html += '<p class="muted">Loading&hellip;</p>';
  else if (d.error) html += '<p class="muted">'+escapeHtml(d.error)+'</p>';
  else if (!d.rows.length) html += '<div class="empty-state"><p>'+(s.invoices ? 'Nobody owes anything for this term.' : 'No invoices yet for this term. Set up the fees, then generate invoices.')+'</p></div>';
  else html += feesTable(["Student","Class","Billed","Paid","Balance"], d.rows.slice(0,10).map(function(r){ return [escapeHtml(r.studentName)+'<div class="muted">'+escapeHtml(r.admissionNo)+'</div>', escapeHtml(r.classLabel), feesFmt(r.billedKobo), feesFmt(r.paidKobo), '<strong>'+feesFmt(r.balanceKobo)+'</strong>']; }), { num:[2,3,4] });
  return html + '</div>';
}

/* ---------------- invoices ---------------- */
function renderFeesInvoices(){
  assertPermission(feesCan("read"), "You do not have access to invoices.");
  feesLoadInvoices(); feesLoadPending();
  var f = FEES.filter, inv = FEES.invoices;
  var bar = '<div class="card fees-toolbar">'+
    '<div><label class="field-label">Class</label><select class="field-input field-input-sm" onchange="feesSetFilter(\'classArmId\',this.value)">'+feesClassOptions(f.classArmId,"All classes")+'</select></div>'+
    '<div><label class="field-label">Status</label><select class="field-input field-input-sm" onchange="feesSetFilter(\'status\',this.value)">'+feesOptions([["UNPAID","Unpaid"],["PART_PAID","Part paid"],["PAID","Paid"],["VOID","Void"]], f.status, "All statuses")+'</select></div>'+
    '<div class="grow"><label class="field-label">Search</label><input class="field-input field-input-sm" type="search" id="fees-search" placeholder="Name, admission no. or invoice no." value="'+escapeHtml(f.search)+'" onkeydown="if(event.key===\'Enter\')feesSetFilter(\'search\',this.value)" onchange="feesSetFilter(\'search\',this.value)"/></div>'+
    (feesCan("invoice") ? '<div><button class="btn btn-primary" onclick="feesOpenGenerate()">'+ICONS("plus")+' Generate invoices</button></div>' : '')+
    (feesCan("bulkVoid") ? '<div><button class="btn btn-ghost" style="color:#8E2A3B" onclick="feesOpenBulkVoid()">Delete invoices</button></div>' : '')+'</div>';
  if (!inv) return bar + '<div class="empty-state"><p>Loading&hellip;</p></div>';
  if (inv.error) return bar + feesErrorBox(inv);
  if (!inv.invoices.length) return bar + '<div class="empty-state"><h3>No invoices to show</h3><p>'+(f.classArmId||f.status||f.search ? 'Nothing matches these filters.' : 'Set up the fees in the <b>Fee Setup</b> tab, then press <b>Generate invoices</b>.')+'</p></div>';
  var rows = inv.invoices.map(function(i){
    return [ '<strong>'+escapeHtml(i.studentName)+'</strong><div class="muted">'+escapeHtml(i.admissionNo)+' &middot; '+escapeHtml(i.invoiceNo)+'</div>', escapeHtml(i.classLabel), feesFmt(i.totalKobo), feesFmt(i.paidKobo),
      '<strong>'+feesFmt(i.balanceKobo)+'</strong>', feesStatusBadge(i.status), '<button class="btn btn-sm btn-secondary" onclick="feesOpenInvoice(\''+escapeHtml(i.id)+'\')">Open</button>' ];
  });
  return bar + '<p class="muted" style="margin:6px 2px 10px">Showing '+inv.invoices.length+' of '+inv.total+' invoice'+(inv.total===1?'':'s')+'.</p>' +
    feesTable(["Student","Class","Billed","Paid","Balance","Status",""], rows, { num:[2,3,4] }) +
    (inv.hasMore ? '<div class="card-actions" style="display:flex;justify-content:center;padding:14px"><button class="btn btn-secondary" '+(FEES.loading.more?'disabled':'')+' onclick="feesLoadMoreInvoices()">'+(FEES.loading.more?'Loading…':'Load more invoices')+'</button></div>' : '');
}
function feesSetFilter(key, value){ FEES.filter[key] = value; feesReload(["invoices"]); renderApp(); }

/* Bulk invoice deletion is an audited void, never a physical delete. The
   selected class filter scopes the operation; an empty class means all
   invoices in the currently selected session and term. */
function feesOpenBulkVoid(){
  assertPermission(feesCan("bulkVoid"),"Only Admin, Accountant or Super Admin can bulk-delete invoices.");
  var classId=FEES.filter.classArmId||"";
  var className=classId?(state.classArms.filter(function(c){return c.id===classId;})[0]||{}).name:"All classes";
  openModal('<div class="modal-header"><h3>Bulk delete invoices</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p>This will void eligible invoices for <b>'+escapeHtml(className)+'</b> in <b>'+feesContextLine()+'</b>. Paid or part-paid invoices will be skipped. Original invoice and audit records will be retained.</p>'+
    '<label class="field-label">Reason for this bulk action *</label><textarea class="field-input" id="fbv-reason" rows="3" placeholder="Explain why these invoices are being voided"></textarea><p class="muted" id="fbv-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="fbv-go" style="background:#8E2A3B" onclick="feesDoBulkVoid()">Void eligible invoices</button></div>');
}
function feesDoBulkVoid(){
  assertPermission(feesCan("bulkVoid"),"You cannot bulk-delete invoices.");
  var reason=el("fbv-reason").value.trim();
  if(reason.length<5){el("fbv-msg").textContent="Please give a reason (at least 5 characters).";return;}
  var go=el("fbv-go");go.disabled=true;
  feesPost({action:"invoices-bulk-void",sessionId:state.currentSessionId,termId:state.currentTermId,classArmId:FEES.filter.classArmId||"",reason:reason}).then(function(res){
    if(!res.ok){go.disabled=false;el("fbv-msg").textContent=res.error||"Could not complete the bulk action.";return;}
    closeModal();feesReload(["invoices","summary","debtors","pending"]);renderApp();
    toast(res.voided+" invoice(s) voided; "+res.skippedPaid+" paid/part-paid and "+res.skippedVoid+" already void were skipped.","success");
  }).catch(function(){go.disabled=false;el("fbv-msg").textContent="Connection problem. Please try again.";});
}

/* generate invoices */
function feesOpenGenerate(){
  assertPermission(feesCan("invoice"), "You cannot generate invoices.");
  openModal('<div class="modal-header"><h3>Generate invoices</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p>Creates an invoice for every active student who has fees for <b>'+feesContextLine()+'</b>, and adds any fee that is missing from an existing invoice. It is safe to run again: nothing is ever duplicated, and invoices already issued keep their prices.</p>'+
    '<label class="field-label">Class (optional)</label><select class="field-input" id="fg-class">'+feesClassOptions("","All classes")+'</select>'+
    '<p id="fg-progress" class="muted" style="margin-top:14px"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="fg-go" onclick="feesRunGenerate()">Generate</button></div>');
}
function feesRunGenerate(){
  var go = el("fg-go"); go.disabled = true;
  var classArmId = el("fg-class").value, totals = { invoicesCreated:0, itemsAdded:0, studentsWithoutFees:0 }, rounds = 0;
  function step(){
    rounds++;
    feesPost({ action:"invoices-generate", sessionId: state.currentSessionId, termId: state.currentTermId, classArmId: classArmId || undefined }).then(function(res){
      if (!res.ok){ feesFail(res); go.disabled = false; return; }
      totals.invoicesCreated += res.invoicesCreated; totals.itemsAdded += res.itemsAdded; totals.studentsWithoutFees = res.studentsWithoutFees;
      var pr = el("fg-progress"); if (pr) pr.textContent = totals.invoicesCreated + " invoice(s) created so far" + (res.done ? "" : " - " + res.remaining + " to go...");
      if (!res.done && (res.invoicesCreated + res.itemsAdded) > 0 && rounds < 200) step();
      else {
        closeModal(); feesReload(["invoices","summary","debtors"]); renderApp();
        toast(totals.invoicesCreated || totals.itemsAdded ? (totals.invoicesCreated + " invoice(s) created, " + totals.itemsAdded + " fee line(s) added." + (totals.studentsWithoutFees ? " " + totals.studentsWithoutFees + " student(s) have no fees assigned." : "")) : "Everything was already up to date." + (totals.studentsWithoutFees ? " " + totals.studentsWithoutFees + " student(s) have no fees assigned." : ""), "success");
      }
    });
  }
  step();
}

/* ---------------- invoice detail ---------------- */
function feesOpenInvoice(id){
  feesGet("invoice", { id: id }).then(function(res){
    if (!res.ok){ feesFail(res); return; }
    FEES.detail = res; feesShowInvoice();
  });
}
function feesShowInvoice(){
  var d = FEES.detail, i = d.invoice, canMoney = feesCan("money");
  var items = feesTable(["Fee","Amount"], d.items.map(function(x){ return [escapeHtml(x.description)+(x.category?'<div class="muted">'+escapeHtml(x.category)+'</div>':''), feesFmt(x.amountKobo)]; }), { num:[1] });
  var adj = d.adjustments.length ? feesTable(["Adjustment","Amount","Status",""], d.adjustments.map(function(a){
    var act = (a.status==="PENDING" && feesCan("approve")) ? '<button class="btn btn-sm btn-primary" onclick="feesDecide(\''+escapeHtml(a.id)+'\',true,true)">Approve</button> <button class="btn btn-sm btn-ghost" onclick="feesDecide(\''+escapeHtml(a.id)+'\',false,true)">Reject</button>' : "";
    return [escapeHtml(a.kind.toLowerCase())+'<div class="muted">'+escapeHtml(a.reason)+'</div>', "-"+feesFmt(a.amountKobo), '<span class="status-badge '+(a.status==="APPROVED"?"status-active":a.status==="REJECTED"?"status-inactive":"status-pending")+'">'+a.status.toLowerCase()+'</span>', act];
  }), { num:[1] }) : '<p class="muted">No discounts or waivers.</p>';
  var pays = d.payments.length ? feesTable(["Receipt","Date","Method","Amount",""], d.payments.map(function(p){
    var acts = '<button class="btn btn-sm btn-secondary" onclick="feesShowReceipt(\''+escapeHtml(p.id)+'\')">Receipt</button>' +
      ((canMoney && !p.reversal) ? ' <button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="feesOpenReverse(\''+escapeHtml(p.id)+'\')">Reverse</button>' : '');
    return [escapeHtml(p.receiptNo)+(p.reversal?'<div><span class="status-badge status-inactive">Reversed</span></div><div class="muted">'+escapeHtml(p.reversal.reason)+'</div>':''), feesDateNice(p.paidOn), escapeHtml(feesMethodLabel(p.method))+(p.reference?'<div class="muted">'+escapeHtml(p.reference)+'</div>':''), (p.reversal?'<s>':'')+feesFmt(p.amountKobo)+(p.reversal?'</s>':''), acts];
  }), { num:[3] }) : '<p class="muted">No payments yet.</p>';
  var actions = "";
  if (i.status !== "VOID"){
    if (feesCan("editInv") && i.paidKobo === 0) actions += '<button class="btn btn-secondary" onclick="feesOpenEditInvoice()">Edit due date</button> ';
    if (canMoney && i.balanceKobo > 0) actions += '<button class="btn btn-primary" onclick="feesOpenPayment()">Record payment</button> ';
    if (canMoney && i.balanceKobo > 0) actions += '<button class="btn btn-secondary" onclick="feesOpenAdjust()">Discount / waiver</button> ';
    if (feesCan("voidInv")) actions += '<button class="btn btn-ghost" style="color:#8E2A3B" onclick="feesOpenVoid()">Delete invoice</button>';
  } else actions = '<span class="muted">Voided: '+escapeHtml(i.voidReason||"")+'</span>';
  openModal('<div class="modal-header"><h3>'+escapeHtml(i.studentName)+' &middot; '+escapeHtml(i.invoiceNo)+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p class="muted">'+escapeHtml(i.admissionNo)+' &middot; '+escapeHtml(i.classLabel)+' &middot; '+escapeHtml(i.sessionName)+' &middot; '+escapeHtml(i.termName)+(i.dueDate?' &middot; due '+feesDateNice(i.dueDate):'')+'</p>'+
    '<div class="stat-grid stat-grid-compact">'+statCard("Billed",feesFmt(i.totalKobo),"info")+statCard("Paid",feesFmt(i.paidKobo),"good")+statCard("Balance",feesFmt(i.balanceKobo),i.balanceKobo>0?"warn":"good")+'</div>'+
    '<h4 class="fees-h">Fees</h4>'+items+'<h4 class="fees-h">Discounts &amp; waivers</h4>'+adj+'<h4 class="fees-h">Payments</h4>'+pays+'</div>'+
    '<div class="modal-footer fees-actions">'+actions+'<button class="btn btn-secondary" onclick="feesPrintInvoice()">Print invoice</button><button class="btn btn-ghost" onclick="closeModal()">Close</button></div>', { wide:true });
}
function feesReopen(){ var id = FEES.detail && FEES.detail.invoice.id; feesReload(["invoices","summary","debtors","pending"]); if (id) feesOpenInvoice(id); else { closeModal(); renderApp(); } }

/* ---------------- record payment ---------------- */
function feesOpenPayment(){
  assertPermission(feesCan("money"), "You cannot record payments.");
  var i = FEES.detail.invoice;
  FEES.opId = uid("op");          // one id per form: pressing Save twice, or retrying after a bad network, can never record twice
  openModal('<div class="modal-header"><h3>Record payment</h3><button class="icon-btn" onclick="feesShowInvoice()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p class="muted">'+escapeHtml(i.studentName)+' &middot; '+escapeHtml(i.invoiceNo)+' &middot; balance <b>'+feesFmt(i.balanceKobo)+'</b></p>'+
    '<div class="form-grid"><div><label class="field-label">Amount received (&#8358;) *</label><input class="field-input" id="fp-amount" inputmode="decimal" placeholder="e.g. 25000" />'+
    '<button type="button" class="btn btn-sm btn-ghost" onclick="el(\'fp-amount\').value=\''+feesNairaInput(i.balanceKobo)+'\'">Pay full balance</button></div>'+
    '<div><label class="field-label">Payment method *</label><select class="field-input" id="fp-method" onchange="feesPayMethodChanged()">'+feesOptions([["CASH","Cash"],["TRANSFER","Bank transfer"],["POS","POS"]],"CASH")+'</select></div>'+
    '<div><label class="field-label" id="fp-ref-label">Reference (optional for cash)</label><input class="field-input" id="fp-ref" placeholder="Bank / POS reference" autocomplete="off"/></div>'+
    '<div><label class="field-label">Date received *</label><input type="date" class="field-input" id="fp-date" max="'+feesToday()+'" value="'+feesToday()+'"/></div></div>'+
    '<label class="field-label">Note (optional)</label><input class="field-input" id="fp-note" maxlength="200"/>'+
    '<p class="muted" id="fp-msg" style="margin-top:10px"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="feesShowInvoice()">Back</button><button class="btn btn-primary" id="fp-save" onclick="feesSavePayment()">Save payment</button></div>');
}
function feesPayMethodChanged(){ var m = el("fp-method").value; el("fp-ref-label").textContent = m === "CASH" ? "Reference (optional for cash)" : "Transaction reference *"; }
function feesSavePayment(){
  var i = FEES.detail.invoice, msg = el("fp-msg");
  var kobo = feesParseNaira(el("fp-amount").value), method = el("fp-method").value, ref = el("fp-ref").value.trim(), date = el("fp-date").value;
  msg.style.color = "#8E2A3B";
  if (!kobo || kobo <= 0){ msg.textContent = "Enter the amount received, for example 25000 or 25000.50."; return; }
  if (kobo > i.balanceKobo){ msg.textContent = "That is more than the outstanding balance of " + feesFmt(i.balanceKobo) + "."; return; }
  if (method !== "CASH" && !ref){ msg.textContent = "Enter the bank / POS transaction reference."; return; }
  if (!date){ msg.textContent = "Choose the date the money was received."; return; }
  var btn = el("fp-save"); btn.disabled = true; msg.style.color = ""; msg.textContent = "Saving...";
  feesPost({ action:"payment-record", invoiceId: i.id, amountKobo: kobo, method: method, reference: ref, paidOn: date, note: el("fp-note").value.trim(), opId: FEES.opId }).then(function(res){
    if (res.ok){
      toast("Payment recorded - receipt " + res.payment.receiptNo + (res.duplicate ? " (it had already been saved)" : "") + ".", "success");
      feesReload(["invoices","summary","debtors"]);
      feesShowReceipt(res.payment.id, true);
      return;
    }
    btn.disabled = false; msg.style.color = "#8E2A3B";
    msg.textContent = res._networkError ? "No connection. If you are not sure it saved, press Save again - it will never be recorded twice." : (res.error || "Could not save the payment.");
  });
}

/* ---------------- reverse / adjust / void ---------------- */
function feesOpenReverse(paymentId){
  var p = FEES.detail.payments.filter(function(x){ return x.id === paymentId; })[0]; if (!p) return;
  openModal('<div class="modal-header"><h3>Reverse payment</h3><button class="icon-btn" onclick="feesShowInvoice()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p>Reverse receipt <b>'+escapeHtml(p.receiptNo)+'</b> ('+feesFmt(p.amountKobo)+')? The payment stays on record, marked reversed, and the balance goes back up. This cannot be undone; if it was a mistake, record the payment again.</p>'+
    '<label class="field-label">Reason *</label><textarea class="field-input" id="fr-reason" placeholder="e.g. Entered against the wrong student"></textarea><p class="muted" id="fr-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="feesShowInvoice()">Back</button><button class="btn btn-primary" id="fr-go" onclick="feesDoReverse(\''+escapeHtml(paymentId)+'\')">Reverse payment</button></div>');
}
function feesDoReverse(paymentId){
  var reason = el("fr-reason").value.trim();
  if (reason.length < 5){ el("fr-msg").textContent = "Please give a reason (at least 5 characters)."; return; }
  el("fr-go").disabled = true;
  feesPost({ action:"payment-reverse", paymentId: paymentId, reason: reason }).then(function(res){
    if (res.ok){ toast("Payment reversed.", "success"); feesReopen(); } else { el("fr-go").disabled = false; el("fr-msg").textContent = res.error || "Could not reverse."; }
  });
}
function feesOpenAdjust(){
  var i = FEES.detail.invoice;
  openModal('<div class="modal-header"><h3>Discount, scholarship or waiver</h3><button class="icon-btn" onclick="feesShowInvoice()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p class="muted">'+escapeHtml(i.studentName)+' &middot; balance '+feesFmt(i.balanceKobo)+'. '+(state.currentUser.role==="SUPER_ADMIN"?'As Super Admin your request is applied immediately.':'An Administrator must approve it before the balance changes.')+'</p>'+
    '<div class="form-grid"><div><label class="field-label">Type *</label><select class="field-input" id="fa-kind">'+feesOptions([["DISCOUNT","Discount"],["SCHOLARSHIP","Scholarship"],["WAIVER","Waiver"],["REDUCTION","Special reduction"]],"DISCOUNT")+'</select></div>'+
    '<div><label class="field-label">Amount to reduce (&#8358;) *</label><input class="field-input" id="fa-amount" inputmode="decimal"/></div></div>'+
    '<label class="field-label">Reason *</label><textarea class="field-input" id="fa-reason"></textarea><p class="muted" id="fa-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="feesShowInvoice()">Back</button><button class="btn btn-primary" id="fa-go" onclick="feesDoAdjust()">Submit</button></div>');
}
function feesDoAdjust(){
  var i = FEES.detail.invoice, kobo = feesParseNaira(el("fa-amount").value), reason = el("fa-reason").value.trim();
  if (!kobo || kobo <= 0){ el("fa-msg").textContent = "Enter the amount."; return; }
  if (kobo > i.balanceKobo){ el("fa-msg").textContent = "That is more than the outstanding balance."; return; }
  if (reason.length < 5){ el("fa-msg").textContent = "Please give a reason (at least 5 characters)."; return; }
  el("fa-go").disabled = true;
  feesPost({ action:"adjustment-request", invoiceId: i.id, kind: el("fa-kind").value, amountKobo: kobo, reason: reason }).then(function(res){
    if (res.ok){ toast(res.adjustment.status === "APPROVED" ? "Applied." : "Sent for approval.", "success"); feesReopen(); } else { el("fa-go").disabled = false; el("fa-msg").textContent = res.error || "Could not submit."; }
  });
}
function feesDecide(adjustmentId, approve, fromInvoice){
  feesPost({ action:"adjustment-decide", adjustmentId: adjustmentId, approve: !!approve }).then(function(res){
    if (!res.ok){ feesFail(res); return; }
    toast(approve ? "Approved." : "Rejected.", "success");
    feesReload(["pending","summary","debtors","invoices"]);
    if (fromInvoice) feesReopen(); else renderApp();
  });
}
function feesOpenEditInvoice(){
  assertPermission(feesCan("editInv"),"Only an Administrator can edit an invoice.");
  var i=FEES.detail.invoice;
  if(i.paidKobo>0){toast("Invoices with payments cannot be edited.","warn");return;}
  openModal('<div class="modal-header"><h3>Edit invoice</h3><button class="icon-btn" onclick="feesShowInvoice()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p class="muted">You can update the due date. Issued fee lines and amounts are immutable for financial audit. To correct amounts, update Fee Setup, then delete/void and regenerate the invoice.</p>'+
    '<label class="field-label">Due date</label><input class="field-input" type="date" id="fe-due" value="'+escapeHtml(i.dueDate||"")+'"/><p class="muted" id="fe-msg"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="feesShowInvoice()">Cancel</button><button class="btn btn-primary" id="fe-save" onclick="feesSaveInvoiceEdit()">Save changes</button></div>');
}
function feesSaveInvoiceEdit(){
  var dueDate=el("fe-due").value||null,button=el("fe-save");button.disabled=true;
  feesPost({action:"invoice-edit",invoiceId:FEES.detail.invoice.id,dueDate:dueDate}).then(function(res){
    if(res.ok){toast("Invoice updated.","success");feesReopen();}
    else{button.disabled=false;el("fe-msg").textContent=res.error||"Could not update invoice.";}
  });
}
function feesOpenVoid(){
  var i = FEES.detail.invoice;
  openModal('<div class="modal-header"><h3>Delete invoice</h3><button class="icon-btn" onclick="feesShowInvoice()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p>Delete <b>'+escapeHtml(i.invoiceNo)+'</b> for '+escapeHtml(i.studentName)+' from active use? The system will void it and preserve the original financial record for audit. Only possible when it has no live payments. To correct amounts, update Fee Setup and generate a replacement invoice.</p>'+
    '<label class="field-label">Reason *</label><textarea class="field-input" id="fv-reason"></textarea><p class="muted" id="fv-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="feesShowInvoice()">Back</button><button class="btn btn-primary" id="fv-go" onclick="feesDoVoid()">Delete invoice</button></div>');
}
function feesDoVoid(){
  var reason = el("fv-reason").value.trim();
  if (reason.length < 5){ el("fv-msg").textContent = "Please give a reason (at least 5 characters)."; return; }
  el("fv-go").disabled = true;
  feesPost({ action:"invoice-void", invoiceId: FEES.detail.invoice.id, reason: reason }).then(function(res){
    if (res.ok){ toast("Invoice deleted from active use. Audit history retained.", "success"); closeModal(); feesReload(["invoices","summary","debtors"]); renderApp(); } else { el("fv-go").disabled = false; el("fv-msg").textContent = res.error || "Could not void."; }
  });
}

/* ---------------- receipts ---------------- */
function feesShowReceipt(paymentId, justRecorded){
  feesGet("receipt", { id: paymentId }).then(function(res){
    if (!res.ok){ feesFail(res); return; }
    FEES.receipt = res;
    openModal('<div class="modal-header"><h3>'+(justRecorded?'Payment recorded':'Receipt')+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
      '<div class="modal-body receipt-preview">'+feesReceiptHtml(res)+'</div>'+
      '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Close</button>'+(FEES.detail?'<button class="btn btn-ghost" onclick="feesReopen()">Back to invoice</button>':'')+'<button class="btn btn-primary" onclick="feesPrintReceipt()">Print / Save as PDF</button></div>', { wide:true });
  });
}
function feesReceiptHtml(r){
  var p = r.payment, i = r.invoice, sc = state.school || {};
  var logo = (typeof rcImgSrc === "function") ? rcImgSrc(sc.logo) : "";
  var contact = [sc.address, sc.phone, sc.email].filter(Boolean).map(escapeHtml).join(" &middot; ");
  var rd = (typeof normalizeLadybirdReceiptDesign==="function") ? normalizeLadybirdReceiptDesign(sc.receiptDesign) : {accent:"#14213d",density:"standard",showMotto:true,showContact:true};
  var receiptStyle = " style=\"--receipt-accent:"+rd.accent+"\"";
  var rows = r.items.map(function(x){ return '<tr><td>'+escapeHtml(x.description)+'</td><td class="num">'+feesFmt(x.amountKobo)+'</td></tr>'; }).join("");
  return '<div class="receipt-sheet'+(p.reversal?' is-reversed':'')+(rd.density==='compact'?' rcpt-compact':'')+'"'+receiptStyle+'>' +
    '<div class="rcpt-head">'+(logo?'<img class="rcpt-logo" src="'+escapeHtml(logo)+'" alt=""/>':'')+'<div><div class="rcpt-school">'+escapeHtml(sc.name||"")+'</div>'+(rd.showMotto&&sc.motto?'<div class="rcpt-motto">'+escapeHtml(sc.motto)+'</div>':'')+(rd.showContact&&contact?'<div class="rcpt-contact">'+contact+'</div>':'')+'</div></div>'+
    '<div class="rcpt-title"><span>OFFICIAL RECEIPT</span><span>'+escapeHtml(p.receiptNo)+'</span></div>'+
    (p.reversal ? '<div class="rcpt-reversed">THIS RECEIPT HAS BEEN REVERSED AND IS NOT VALID<br/><small>'+escapeHtml(p.reversal.reason)+'</small></div>' : '')+
    '<table class="rcpt-info"><tr><td>Received from</td><td><b>'+escapeHtml(i.studentName)+'</b></td><td>Date</td><td>'+feesDateNice(p.paidOn)+'</td></tr>'+
    '<tr><td>Admission no.</td><td>'+escapeHtml(i.admissionNo)+'</td><td>Class</td><td>'+escapeHtml(i.classLabel)+'</td></tr>'+
    '<tr><td>Session / Term</td><td>'+escapeHtml(i.sessionName)+' &middot; '+escapeHtml(i.termName)+'</td><td>Invoice no.</td><td>'+escapeHtml(i.invoiceNo)+'</td></tr>'+
    '<tr><td>Payment method</td><td>'+escapeHtml(feesMethodLabel(p.method))+'</td><td>Reference</td><td>'+escapeHtml(p.reference||"-")+'</td></tr></table>'+
    '<div class="rcpt-amount"><span>Amount received</span><strong>'+feesFmt(p.amountKobo)+'</strong></div>'+
    '<div class="rcpt-words">'+escapeHtml(feesAmountInWords(p.amountKobo))+'</div>'+
    '<table class="rcpt-items"><thead><tr><th>Fee breakdown</th><th class="num">Amount</th></tr></thead><tbody>'+rows+
    '<tr class="rcpt-sum"><td>Total billed</td><td class="num">'+feesFmt(i.itemsKobo)+'</td></tr>'+
    (i.adjustmentsKobo?'<tr class="rcpt-sum"><td>Discounts / waivers</td><td class="num">-'+feesFmt(i.adjustmentsKobo)+'</td></tr>':'')+
    '<tr class="rcpt-sum"><td><b>Outstanding balance after this payment</b></td><td class="num"><b>'+feesFmt(r.balanceAfterKobo)+'</b></td></tr></tbody></table>'+
    (p.note?'<div class="rcpt-note">Note: '+escapeHtml(p.note)+'</div>':'')+
    '<div class="rcpt-sign"><div><div class="rcpt-line"></div>Authorised signature<br/><small>Received by: '+escapeHtml(p.recordedByName||feesUserName(p.recordedBy))+'</small></div><div class="rcpt-thanks">Thank you.<br/><small>Keep this receipt as proof of payment.</small></div></div>'+
    '</div>';
}
function feesPrint(html){
  var area = el("print-area"); area.innerHTML = html;
  var imgs = Array.prototype.slice.call(area.querySelectorAll("img"));
  var waits = imgs.map(function(im){ return im.decode ? im.decode().catch(function(){}) : Promise.resolve(); });
  var done = false, once = function(){ if (done) return; done = true; window.print(); };
  Promise.all(waits).then(once, once); setTimeout(once, 1500);
}
/* Printable INVOICE. Uses the same school branding and the same fee-document design settings as receipts
   (accent colour, density, motto, contact line), so one Design Studio setting styles both. Only APPROVED discounts and
   NON-reversed payments are shown, so the figures on paper always equal the invoice's server-computed totals. */
function feesInvoiceHtml(d){
  var i = d.invoice, sc = state.school || {};
  var logo = (typeof rcImgSrc === "function") ? rcImgSrc(sc.logo) : "";
  var contact = [sc.address, sc.phone, sc.email].filter(Boolean).map(escapeHtml).join(" &middot; ");
  var rd = (typeof normalizeLadybirdReceiptDesign==="function") ? normalizeLadybirdReceiptDesign(sc.receiptDesign) : {accent:"#14213D",density:"standard",showMotto:true,showContact:true};
  var voided = i.status === "VOID", paid = !voided && i.balanceKobo <= 0;
  var items = (d.items||[]).map(function(x){ return '<tr><td>'+escapeHtml(x.description)+(x.category?'<div class="muted">'+escapeHtml(x.category)+'</div>':'')+'</td><td class="num">'+feesFmt(x.amountKobo)+'</td></tr>'; }).join("");
  var adj = (d.adjustments||[]).filter(function(a){ return a.status === "APPROVED"; }).map(function(a){ return '<tr class="rcpt-sum"><td>'+escapeHtml(String(a.kind||"Adjustment").toLowerCase().replace(/^./,function(c){return c.toUpperCase();}))+(a.reason?': '+escapeHtml(a.reason):'')+'</td><td class="num">-'+feesFmt(a.amountKobo)+'</td></tr>'; }).join("");
  var pays = (d.payments||[]).filter(function(p){ return !p.reversal; }).map(function(p){ return '<tr><td>'+escapeHtml(p.receiptNo)+' &middot; '+feesDateNice(p.paidOn)+' &middot; '+escapeHtml(feesMethodLabel(p.method))+'</td><td class="num">'+feesFmt(p.amountKobo)+'</td></tr>'; }).join("");
  return '<div class="receipt-sheet'+(voided?' is-reversed':'')+(rd.density==='compact'?' rcpt-compact':'')+'" style="--receipt-accent:'+rd.accent+'">' +
    '<div class="rcpt-head">'+(logo?'<img class="rcpt-logo" src="'+escapeHtml(logo)+'" alt=""/>':'')+'<div><div class="rcpt-school">'+escapeHtml(sc.name||"")+'</div>'+(rd.showMotto&&sc.motto?'<div class="rcpt-motto">'+escapeHtml(sc.motto)+'</div>':'')+(rd.showContact&&contact?'<div class="rcpt-contact">'+contact+'</div>':'')+'</div></div>'+
    '<div class="rcpt-title"><span>INVOICE</span><span>'+escapeHtml(i.invoiceNo)+'</span></div>'+
    (voided ? '<div class="rcpt-reversed">THIS INVOICE HAS BEEN VOIDED AND IS NOT PAYABLE<br/><small>'+escapeHtml(i.voidReason||"")+'</small></div>' : '')+
    '<table class="rcpt-info"><tr><td>Billed to</td><td><b>'+escapeHtml(i.studentName)+'</b></td><td>Due date</td><td>'+(i.dueDate?feesDateNice(i.dueDate):'-')+'</td></tr>'+
    '<tr><td>Admission no.</td><td>'+escapeHtml(i.admissionNo)+'</td><td>Class</td><td>'+escapeHtml(i.classLabel)+'</td></tr>'+
    '<tr><td>Session / Term</td><td>'+escapeHtml(i.sessionName)+' &middot; '+escapeHtml(i.termName)+'</td><td>Status</td><td>'+(voided?'Void':paid?'Paid in full':String(i.status||"").replace(/_/g," ").toLowerCase().replace(/^./,function(c){return c.toUpperCase();}))+'</td></tr></table>'+
    '<table class="rcpt-items"><thead><tr><th>Fee description</th><th class="num">Amount</th></tr></thead><tbody>'+items+
    '<tr class="rcpt-sum"><td>Total fees</td><td class="num">'+feesFmt(i.itemsKobo)+'</td></tr>'+adj+
    (i.adjustmentsKobo?'<tr class="rcpt-sum"><td>Total after discounts / waivers</td><td class="num">'+feesFmt(i.totalKobo)+'</td></tr>':'')+
    pays+(pays?'<tr class="rcpt-sum"><td>Total paid</td><td class="num">'+feesFmt(i.paidKobo)+'</td></tr>':'')+
    '<tr class="rcpt-sum"><td><b>Balance due</b></td><td class="num"><b>'+feesFmt(voided?0:i.balanceKobo)+'</b></td></tr></tbody></table>'+
    '<div class="rcpt-sign"><div><div class="rcpt-line"></div>Authorised signature</div><div class="rcpt-thanks">Please quote the invoice number with every payment.<br/><small>Receipts are issued for each payment received.</small></div></div>'+
    '</div>';
}
function feesPrintInvoice(){ if (FEES.detail) feesPrint(feesInvoiceHtml(FEES.detail)); }
function feesPrintReceipt(){ if (FEES.receipt) feesPrint(feesReceiptHtml(FEES.receipt)); }

/* ==========================================================================
   FEE SETUP
   ========================================================================== */
function renderFeesSetup(){
  assertPermission(feesCan("config"), "You do not have access to fee setup.");
  feesLoadCats(); feesLoadStructs();
  var cats = FEES.cats, st = FEES.structs;
  if (!cats || !st) return '<div class="empty-state"><p>Loading&hellip;</p></div>';
  if (cats.error) return feesErrorBox(cats);
  if (st.error) return feesErrorBox(st);
  var catName = {}; cats.categories.forEach(function(c){ catName[c.id] = c.name; });
  var html = '<div class="card"><div class="page-header-row"><h3>Fee categories</h3><button class="btn btn-sm btn-secondary" onclick="feesOpenCategory()">'+ICONS("plus")+' Add category</button></div>'+
    (cats.categories.length ? '<div class="fees-chips">'+cats.categories.map(function(c){ return '<button class="chip'+(c.active?'':' off')+'" onclick="feesOpenCategory(\''+escapeHtml(c.id)+'\')">'+escapeHtml(c.name)+(c.active?'':' (off)')+'</button>'; }).join("")+'</div>' : '<p class="muted">No categories yet. Start with <b>School Fees</b> - then add any others your school charges (registration, uniform, excursion...).</p>')+'</div>';
  html += '<div class="card" style="margin-top:18px"><div class="page-header-row"><h3>Fees for '+escapeHtml(sessionName(state.currentSessionId))+'</h3><button class="btn btn-primary" onclick="feesOpenStructure()" '+(cats.categories.length?'':'disabled title="Add a category first"')+'>'+ICONS("plus")+' Add fee</button></div>';
  if (!st.structures.length) html += '<div class="empty-state"><p>No fees set up for this session yet.</p></div>';
  else html += feesTable(["Fee","Category","Amount","Applies to","Term","Deadline","Status",""], st.structures.map(function(f){
    var who = f.scope === "ALL" ? "All students" : f.scope === "CLASS" ? escapeHtml(classArmName(f.classArmId)) : (f.studentIds||[]).length + " selected student(s)";
    return ['<strong>'+escapeHtml(f.name)+'</strong>'+(f.description?'<div class="muted">'+escapeHtml(f.description)+'</div>':''), escapeHtml(catName[f.categoryId]||""), feesFmt(f.amountKobo), who, f.termId?escapeHtml(termName(f.termId)):"Every term", f.dueDate?feesDateNice(f.dueDate):"-",
      '<span class="status-badge '+(f.active?'status-active':'status-inactive')+'">'+(f.active?'Active':'Off')+'</span>',
      '<button class="btn btn-sm btn-secondary" onclick="feesOpenStructure(\''+escapeHtml(f.id)+'\')">Edit</button> <button class="btn btn-sm btn-ghost" onclick="feesToggleStructure(\''+escapeHtml(f.id)+'\','+(f.active?'false':'true')+')">'+(f.active?'Turn off':'Turn on')+'</button> <button class="btn btn-sm btn-ghost" onclick="feesOpenHistory(\''+escapeHtml(f.id)+'\')">History</button>'];
  }), { num:[2] });
  html += '<p class="muted" style="margin-top:12px">Changing a price affects only invoices generated <b>after</b> the change; invoices already issued keep the price they were issued with.</p></div>';
  return html;
}
function feesOpenCategory(id){
  var c = id ? FEES.cats.categories.filter(function(x){ return x.id === id; })[0] : null;
  openModal('<div class="modal-header"><h3>'+(c?'Edit category':'Add fee category')+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><label class="field-label">Name *</label><input class="field-input" id="fc-name" maxlength="80" value="'+escapeHtml(c?c.name:"")+'" placeholder="e.g. School Fees, Uniform, Excursion"/>'+
    '<label class="field-label">Description</label><input class="field-input" id="fc-desc" maxlength="300" value="'+escapeHtml(c?c.description:"")+'"/>'+
    (c?'<label class="field-label"><input type="checkbox" id="fc-active" '+(c.active?'checked':'')+'/> Active</label>':'')+'<p class="muted" id="fc-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="fc-go" onclick="feesSaveCategory('+(c?"'"+escapeHtml(c.id)+"'":"null")+')">Save</button></div>');
}
function feesSaveCategory(id){
  var name = el("fc-name").value.trim(); if (!name){ el("fc-msg").textContent = "Give the category a name."; return; }
  el("fc-go").disabled = true;
  feesPost({ action:"category-save", id: id || undefined, name: name, description: el("fc-desc").value.trim(), active: id ? el("fc-active").checked : true }).then(function(res){
    if (res.ok){ closeModal(); feesReload(["cats"]); renderApp(); toast("Saved.", "success"); } else { el("fc-go").disabled = false; el("fc-msg").textContent = res.error || "Could not save."; }
  });
}
function feesOpenStructure(id){
  var f = id ? FEES.structs.structures.filter(function(x){ return x.id === id; })[0] : null;
  var terms = state.terms.filter(function(t){ return t.sessionId === state.currentSessionId; }).map(function(t){ return [t.id, t.name]; });
  var scope = f ? f.scope : "ALL";
  FEES.pickStudents = f ? (f.studentIds||[]).slice() : [];
  openModal('<div class="modal-header"><h3>'+(f?'Edit fee':'Add fee')+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><div class="form-grid">'+
    '<div><label class="field-label">Fee name *</label><input class="field-input" id="ff-name" maxlength="120" value="'+escapeHtml(f?f.name:"")+'" placeholder="e.g. Tuition"/></div>'+
    '<div><label class="field-label">Category *</label><select class="field-input" id="ff-cat">'+feesOptions(FEES.cats.categories.filter(function(c){return c.active||(f&&f.categoryId===c.id);}).map(function(c){ return [c.id,c.name]; }), f?f.categoryId:"")+'</select></div>'+
    '<div><label class="field-label">Amount (&#8358;) *</label><input class="field-input" id="ff-amount" inputmode="decimal" value="'+(f?feesNairaInput(f.amountKobo):"")+'"/></div>'+
    '<div><label class="field-label">Deadline</label><input type="date" class="field-input" id="ff-due" value="'+(f&&f.dueDate?f.dueDate:"")+'"/></div>'+
    '<div><label class="field-label">Applies to *</label><select class="field-input" id="ff-scope" onchange="feesScopeChanged()">'+feesOptions([["ALL","All students"],["CLASS","One class"],["STUDENTS","Selected students"]], scope)+'</select></div>'+
    '<div><label class="field-label">Term</label><select class="field-input" id="ff-term">'+feesOptions(terms, f?f.termId||"":"", "Every term of this session")+'</select></div></div>'+
    '<div id="ff-class-wrap" style="display:'+(scope==="CLASS"?'block':'none')+'"><label class="field-label">Class *</label><select class="field-input" id="ff-class">'+feesClassOptions(f?f.classArmId:"")+'</select></div>'+
    '<div id="ff-stu-wrap" style="display:'+(scope==="STUDENTS"?'block':'none')+'"><label class="field-label">Students *</label>'+
      '<select class="field-input field-input-sm" id="ff-stu-class" onchange="feesRenderStudentPicker()">'+feesClassOptions("", "All classes")+'</select><div id="ff-stu-list" class="fees-picker"></div><p class="muted" id="ff-stu-count"></p></div>'+
    '<label class="field-label">Description</label><input class="field-input" id="ff-desc" maxlength="300" value="'+escapeHtml(f?f.description:"")+'"/>'+
    '<label class="field-label"><input type="checkbox" id="ff-active" '+(!f||f.active?'checked':'')+'/> Active (included when invoices are generated)</label>'+
    '<p class="muted" id="ff-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="ff-go" onclick="feesSaveStructure('+(f?"'"+escapeHtml(f.id)+"'":"null")+')">Save</button></div>', { wide:true });
  feesRenderStudentPicker();
}
function feesScopeChanged(){ var s = el("ff-scope").value; el("ff-class-wrap").style.display = s==="CLASS"?"block":"none"; el("ff-stu-wrap").style.display = s==="STUDENTS"?"block":"none"; }
function feesRenderStudentPicker(){
  var host = el("ff-stu-list"); if (!host) return;
  var cls = el("ff-stu-class").value;
  var list = state.students.filter(function(s){ return (s.status==="Active"||s.status==="Repeated") && (!cls || s.classArmId===cls); }).slice(0, 400);
  host.innerHTML = list.map(function(s){ return '<label class="fees-pick"><input type="checkbox" value="'+escapeHtml(s.id)+'" '+(FEES.pickStudents.indexOf(s.id)>-1?'checked':'')+' onchange="feesTogglePick(this)"/> '+escapeHtml(s.name)+' <span class="muted">'+escapeHtml(classArmName(s.classArmId))+'</span></label>'; }).join("") || '<p class="muted">No students.</p>';
  feesPickCount();
}
function feesTogglePick(cb){ var i = FEES.pickStudents.indexOf(cb.value); if (cb.checked && i < 0) FEES.pickStudents.push(cb.value); if (!cb.checked && i > -1) FEES.pickStudents.splice(i,1); feesPickCount(); }
function feesPickCount(){ var c = el("ff-stu-count"); if (c) c.textContent = FEES.pickStudents.length + " selected"; }
function feesSaveStructure(id){
  var msg = el("ff-msg"), kobo = feesParseNaira(el("ff-amount").value), scope = el("ff-scope").value, name = el("ff-name").value.trim();
  if (!name){ msg.textContent = "Give the fee a name."; return; }
  if (kobo === null){ msg.textContent = "Enter a valid amount, for example 85000 or 85000.50."; return; }
  if (scope === "STUDENTS" && !FEES.pickStudents.length){ msg.textContent = "Select at least one student."; return; }
  el("ff-go").disabled = true;
  feesPost({ action:"structure-save", id: id || undefined, categoryId: el("ff-cat").value, name: name, description: el("ff-desc").value.trim(), amountKobo: kobo, scope: scope,
    classArmId: scope==="CLASS" ? el("ff-class").value : undefined, studentIds: scope==="STUDENTS" ? FEES.pickStudents : undefined, sessionId: state.currentSessionId, termId: el("ff-term").value || undefined,
    dueDate: el("ff-due").value || undefined, active: el("ff-active").checked }).then(function(res){
    if (res.ok){ closeModal(); feesReload(["structs"]); renderApp(); toast("Fee saved. Press Generate invoices (Invoices tab) to apply it.", "success"); }
    else { el("ff-go").disabled = false; msg.textContent = res.error || "Could not save."; }
  });
}
function feesToggleStructure(id, active){
  feesPost({ action:"structure-active", id: id, active: active }).then(function(res){ if (res.ok){ feesReload(["structs"]); renderApp(); } else feesFail(res); });
}
function feesOpenHistory(id){
  feesGet("structure-history", { id: id }).then(function(res){
    if (!res.ok){ feesFail(res); return; }
    var rows = res.history.slice().reverse().map(function(h){ var s = h.snapshot || {}; return [escapeHtml(String(h.changedAt||"").slice(0,16).replace("T"," ")), escapeHtml(feesUserName(h.changedBy)), escapeHtml(String(h.action).replace("FEE_","").toLowerCase()), s.amountKobo!==undefined ? feesFmt(s.amountKobo) : "-"]; });
    openModal('<div class="modal-header"><h3>Change history</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div><div class="modal-body">'+feesTable(["When","By","Change","Amount"], rows, { num:[3] })+'</div><div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Close</button></div>');
  });
}

/* ==========================================================================
   REPORTS
   ========================================================================== */
var FEES_REPORTS = [["collections","Collections (daily, weekly, monthly...)"],["methods","Payment methods"],["outstanding","Outstanding balances"],["debtors","Student debtors"],["class","Class collection summary"]];
function renderFeesReports(){
  assertPermission(feesCan("report"), "You do not have access to fee reports.");
  if (!FEES.repForm){ var t = feesToday(); FEES.repForm = { type:"collections", groupBy:"day", from: t.slice(0,8)+"01", to: t, classArmId:"" }; }
  var f = FEES.repForm, needsDates = f.type === "collections" || f.type === "methods";
  var form = '<div class="card fees-toolbar"><div class="grow"><label class="field-label">Report</label><select class="field-input field-input-sm" onchange="feesRepSet(\'type\',this.value)">'+feesOptions(FEES_REPORTS, f.type)+'</select></div>'+
    (f.type==="collections" ? '<div><label class="field-label">Group by</label><select class="field-input field-input-sm" onchange="feesRepSet(\'groupBy\',this.value)">'+feesOptions([["day","Day"],["week","Week"],["month","Month"],["term","Term"],["year","Year"]], f.groupBy)+'</select></div>' : '')+
    (needsDates ? '<div><label class="field-label">From</label><input type="date" class="field-input field-input-sm" value="'+f.from+'" onchange="feesRepSet(\'from\',this.value)"/></div><div><label class="field-label">To</label><input type="date" class="field-input field-input-sm" value="'+f.to+'" onchange="feesRepSet(\'to\',this.value)"/></div>'
      : '<div><label class="field-label">Class</label><select class="field-input field-input-sm" onchange="feesRepSet(\'classArmId\',this.value)">'+feesClassOptions(f.classArmId,"All classes")+'</select></div>')+
    '<div><button class="btn btn-primary" onclick="feesRunReport()">Show report</button></div></div>';
  var r = FEES.report;
  if (!r) return form + '<div class="empty-state"><p>Choose a report and press <b>Show report</b>.</p></div>';
  if (r.loading) return form + '<div class="empty-state"><p>Loading&hellip;</p></div>';
  if (r.error) return form + feesErrorBox(r);
  return form + feesReportBody(r);
}
function feesRepSet(k, v){ FEES.repForm[k] = v; if (k === "type"){ FEES.report = null; renderApp(); } }
function feesRunReport(){
  var f = FEES.repForm; FEES.report = { loading:true }; renderApp();
  var q = { type: f.type };
  if (f.type === "collections" || f.type === "methods"){ q.from = f.from; q.to = f.to; if (f.type === "collections") q.groupBy = f.groupBy; }
  else { q.sessionId = state.currentSessionId; q.termId = state.currentTermId; q.classArmId = f.classArmId; }
  feesGet("report", q).then(function(res){ FEES.report = res.ok ? Object.assign({ _type: f.type, _form: Object.assign({}, f) }, res) : { error: res.error, code: res.code }; renderApp(); });
}
function feesReportTable(r){
  var t = r._type;
  if (t === "collections") return { head:["Period","Receipts","Cash","Bank transfer","POS","Total"], num:[1,2,3,4,5], rows: r.rows.map(function(x){ return [x.key, x.count, feesFmt(x.byMethod.CASH), feesFmt(x.byMethod.TRANSFER), feesFmt(x.byMethod.POS), feesFmt(x.totalKobo)]; }), foot:"Total collected: " + feesFmt(r.totalKobo) + (r.reversedKobo ? "  (excludes " + feesFmt(r.reversedKobo) + " reversed)" : "") };
  if (t === "methods") return { head:["Method","Receipts","Total"], num:[1,2], rows: r.rows.map(function(x){ return [feesMethodLabel(x.method), x.count, feesFmt(x.totalKobo)]; }), foot:"Total collected: " + feesFmt(r.totalKobo) + (r.reversedKobo ? "  (excludes " + feesFmt(r.reversedKobo) + " reversed)" : "") };
  if (t === "outstanding") return { head:["Student","Admission no.","Class","Invoice","Billed","Paid","Balance"], num:[4,5,6], rows: r.rows.map(function(x){ return [x.studentName, x.admissionNo, x.classLabel, x.invoiceNo, feesFmt(x.totalKobo), feesFmt(x.paidKobo), feesFmt(x.balanceKobo)]; }), foot:"Total outstanding: " + feesFmt(r.totalKobo) };
  if (t === "debtors") return { head:["Student","Admission no.","Class","Invoices","Billed","Paid","Owes"], num:[3,4,5,6], rows: r.rows.map(function(x){ return [x.studentName, x.admissionNo, x.classLabel, x.invoices, feesFmt(x.billedKobo), feesFmt(x.paidKobo), feesFmt(x.balanceKobo)]; }), foot:"Total owed: " + feesFmt(r.totalKobo) + " by " + r.rows.length + " student(s)" };
  return { head:["Class","Invoices","Billed","Collected","Outstanding"], num:[1,2,3,4], rows: r.rows.map(function(x){ return [x.classLabel, x.invoices, feesFmt(x.billedKobo), feesFmt(x.collectedKobo), feesFmt(x.outstandingKobo)]; }), foot:"Billed " + feesFmt(r.billedKobo) + " - collected " + feesFmt(r.collectedKobo) + " - outstanding " + feesFmt(r.outstandingKobo) };
}
function feesReportBody(r){
  var tb = feesReportTable(r);
  if (!tb.rows.length) return '<div class="empty-state"><p>Nothing to show for these choices.</p></div>';
  return '<div class="card" style="margin-top:14px"><div class="page-header-row"><h3>'+escapeHtml((FEES_REPORTS.filter(function(x){return x[0]===r._type;})[0]||[,""])[1])+'</h3><div class="page-header-actions"><button class="btn btn-sm btn-secondary" onclick="feesPrintReport()">Print</button> <button class="btn btn-sm btn-secondary" onclick="feesExportReport()">Download CSV</button></div></div>'+
    feesTable(tb.head.map(escapeHtml), tb.rows.map(function(row){ return row.map(function(c){ return escapeHtml(String(c)); }); }), { num: tb.num }) + '<p style="margin-top:10px"><strong>'+escapeHtml(tb.foot)+'</strong></p></div>';
}
function feesPrintReport(){
  var r = FEES.report; if (!r || !r.rows) return;
  var tb = feesReportTable(r), sc = state.school || {};
  var th = tb.head.map(function(h,i){ return '<th'+(tb.num.indexOf(i)>-1?' class="num"':'')+'>'+escapeHtml(h)+'</th>'; }).join("");
  var tr = tb.rows.map(function(row){ return '<tr>'+row.map(function(c,i){ return '<td'+(tb.num.indexOf(i)>-1?' class="num"':'')+'>'+escapeHtml(String(c))+'</td>'; }).join("")+'</tr>'; }).join("");
  feesPrint('<div class="receipt-sheet fees-report-sheet"><div class="rcpt-head"><div><div class="rcpt-school">'+escapeHtml(sc.name||"")+'</div><div class="rcpt-contact">'+escapeHtml((FEES_REPORTS.filter(function(x){return x[0]===r._type;})[0]||[,""])[1])+' &middot; printed '+feesDateNice(feesToday())+'</div></div></div><table class="rcpt-items"><thead><tr>'+th+'</tr></thead><tbody>'+tr+'</tbody></table><p><b>'+escapeHtml(tb.foot)+'</b></p></div>');
}
function feesCsvCell(v){
  var s = String(v == null ? "" : v).replace(/\u20A6/g, "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;              // stop spreadsheet formula injection
  return '"' + s.replace(/"/g, '""') + '"';
}
function feesExportReport(){
  var r = FEES.report; if (!r || !r.rows) return;
  var tb = feesReportTable(r);
  var csv = [tb.head].concat(tb.rows).map(function(row){ return row.map(feesCsvCell).join(","); }).join("\r\n");
  var blob = new Blob(["\uFEFF" + csv], { type:"text/csv;charset=utf-8" });
  var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "fees-" + r._type + "-" + feesToday() + ".csv";
  document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
