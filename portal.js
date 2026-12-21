/* ==========================================================================
   Parents' & guardians' portal (UPGRADE, slice 4). Read-only: results, report cards, fees & receipts,
   attendance, notices. Separate from the staff app: its own page, its own sign-in cookie, its own endpoints.
   Everything shown is decided by the server; nothing here can reach another family's child.
   ========================================================================== */
(function () {
  "use strict";
  var API = "/.netlify/functions/";
  var S = { school: { name: "", motto: "" }, account: null, children: [], child: null, tab: "results", cache: {}, notes: null, anns: null, receipt: null };
  var root = document.getElementById("portal");
  document.title = "Parents' & Guardians' Portal";

  /* ---------- helpers ---------- */
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(kobo) { kobo = Math.round(Number(kobo) || 0); var neg = kobo < 0; kobo = Math.abs(kobo); var w = String(Math.floor(kobo / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); return (neg ? "-" : "") + "\u20A6" + w + "." + ("0" + (kobo % 100)).slice(-2); }
  var ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"], TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  function words(n) {
    if (n === 0) return "Zero";
    function b(x) { var o = []; if (x >= 100) { o.push(ONES[Math.floor(x / 100)] + " Hundred"); x = x % 100; if (x) o.push("and"); } if (x >= 20) o.push(TENS[Math.floor(x / 10)] + (x % 10 ? "-" + ONES[x % 10] : "")); else if (x > 0) o.push(ONES[x]); return o.join(" "); }
    var parts = []; [[1000000000, "Billion"], [1000000, "Million"], [1000, "Thousand"]].forEach(function (u) { if (n >= u[0]) { parts.push(b(Math.floor(n / u[0])) + " " + u[1]); n = n % u[0]; } });
    if (n > 0) parts.push((parts.length && n < 100 ? "and " : "") + b(n)); return parts.join(" ");
  }
  function inWords(kobo) { kobo = Math.round(Number(kobo) || 0); var s = words(Math.floor(kobo / 100)) + " Naira"; if (kobo % 100) s += " and " + words(kobo % 100) + " Kobo"; return s + " Only"; }
  function niceDate(iso) { if (!iso) return ""; var p = String(iso).slice(0, 10).split("-"), m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]; return p.length === 3 ? parseInt(p[2], 10) + " " + m[parseInt(p[1], 10) - 1] + " " + p[0] : iso; }
  function method(m) { return { CASH: "Cash", TRANSFER: "Bank transfer", POS: "POS" }[m] || m; }

  function call(action, params, body) {
    var url = API + (body && body.__to ? body.__to : "portal-api"), opts = { credentials: "same-origin", headers: {} };
    if (body) { var b = Object.assign({}, body); delete b.__to; opts.method = "POST"; opts.headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(b); }
    else { var q = "?action=" + encodeURIComponent(action); Object.keys(params || {}).forEach(function (k) { if (params[k] != null) q += "&" + k + "=" + encodeURIComponent(params[k]); }); url += q; }
    return fetch(url, opts).then(function (r) { return r.json().then(function (j) { j._status = r.status; return j; }, function () { return { ok: false, error: "Unexpected reply from the school server.", _status: r.status }; }); }, function () { return { ok: false, error: "No internet connection. Please try again.", _offline: true, _status: 0 }; });
  }
  function auth(action, body) { return call(action, null, Object.assign({ __to: "portal-auth", action: action }, body || {})); }
  function authGet(action) { return fetch(API + "portal-auth" + (action ? "?action=" + action : ""), { credentials: "same-origin" }).then(function (r) { return r.json(); }).catch(function () { return { ok: false }; }); }

  /* ---------- screens ---------- */
  function shell(inner) { root.innerHTML = inner; }
  function loginScreen(mode, msg) {
    var title = '<h1>' + esc(S.school.name || "Parents' Portal") + '</h1><div class="sub">' + esc(S.school.motto || "Parents' & Guardians' Portal") + '</div>';
    if (mode === "reset") {
      shell('<div class="p-login">' + title + '<div class="p-card" style="margin:0"><h2>Set a new password</h2><p class="p-note" style="margin-top:0">Enter the one-time code the school gave you.</p>' +
        '<label class="p-l">Your username, phone or email</label><input class="p-in" id="r-id" autocomplete="username" autocapitalize="none"/>' +
        '<label class="p-l">Reset code</label><input class="p-in" id="r-code" autocomplete="off" autocapitalize="none"/>' +
        '<label class="p-l">New password (at least 8 characters)</label><input class="p-in" id="r-pw" type="password" autocomplete="new-password"/>' +
        '<div class="p-err" id="r-err">' + esc(msg || "") + '</div><button class="p-btn" id="r-go">Save new password</button><button class="p-link" id="r-back">Back to sign in</button></div></div>');
      document.getElementById("r-back").onclick = function () { loginScreen(); };
      document.getElementById("r-go").onclick = function () {
        var b = this; b.disabled = true;
        auth("reset", { identifier: val("r-id"), code: val("r-code"), newPassword: val("r-pw") }).then(function (r) { b.disabled = false; if (r.ok) loginScreen("login", "Password changed. Please sign in.", true); else document.getElementById("r-err").textContent = r.error || "Could not change the password."; });
      };
      return;
    }
    var good = /changed/.test(msg || "");
    shell('<div class="p-login">' + title + '<div class="p-card" style="margin:0"><h2>Sign in</h2>' +
      '<label class="p-l">Username, phone number or email</label><input class="p-in" id="l-id" autocomplete="username" autocapitalize="none" inputmode="email"/>' +
      '<label class="p-l">Password</label><input class="p-in" id="l-pw" type="password" autocomplete="current-password"/>' +
      '<div class="p-err ' + (good ? "p-ok" : "") + '" id="l-err">' + esc(msg || "") + '</div><button class="p-btn" id="l-go">Sign in</button>' +
      '<button class="p-link" id="l-forgot">I forgot my password</button><button class="p-link" id="l-create">Create parent account</button><p class="p-note">New parent accounts are verified by the school before access is granted.</p></div></div>');
    document.getElementById("l-forgot").onclick = function () { loginScreen("reset"); };
    document.getElementById("l-create").onclick = registrationScreen;
    function go() { var b = document.getElementById("l-go"); b.disabled = true;
      auth("login", { identifier: val("l-id"), password: val("l-pw") }).then(function (r) { b.disabled = false; if (r.ok) { S.account = r.account; boot(); } else document.getElementById("l-err").textContent = r.error || "Could not sign in."; }); }
    document.getElementById("l-go").onclick = go; document.getElementById("l-pw").onkeydown = function (e) { if (e.key === "Enter") go(); };
  }
  function registrationScreen(msg) {
    shell('<div class="p-login"><h1>'+esc(S.school.name||"Parent Portal")+'</h1><div class="sub">Request a verified parent account</div><div class="p-card" style="margin:0">'+
      '<label class="p-l">Parent / guardian full name *</label><input class="p-in" id="reg-name"/>'+
      '<label class="p-l">Phone number</label><input class="p-in" id="reg-phone" inputmode="tel"/>'+
      '<label class="p-l">Email address</label><input class="p-in" id="reg-email" type="email"/>'+
      '<label class="p-l">Child full name *</label><input class="p-in" id="reg-child"/>'+
      '<label class="p-l">Child admission number *</label><input class="p-in" id="reg-admission"/>'+
      '<label class="p-l">Relationship</label><select class="p-in" id="reg-rel"><option>Mother</option><option>Father</option><option selected>Guardian</option><option>Other</option></select>'+
      '<div class="p-err" id="reg-error">'+esc(msg||"")+'</div><button class="p-btn" id="reg-go">Submit registration request</button><button class="p-link" id="reg-back">Back to sign in</button>'+
      '<p class="p-note">The school will verify your child’s details before activating access. This form does not reveal student records.</p></div></div>');
    document.getElementById("reg-back").onclick=function(){loginScreen();};
    document.getElementById("reg-go").onclick=function(){var b=this;b.disabled=true;fetch(API+"account-registration",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({accountType:"PARENT",fullName:val("reg-name"),phone:val("reg-phone"),email:val("reg-email"),childName:val("reg-child"),admissionNo:val("reg-admission"),relationship:val("reg-rel")})}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not submit request.");return j;});}).then(function(j){shell('<div class="p-login"><div class="p-card"><h2>Request received</h2><p>'+esc(j.message||"The school office will review your request.")+'</p><button class="p-btn" id="reg-done">Back to sign in</button></div></div>');document.getElementById("reg-done").onclick=function(){loginScreen();};}).catch(function(e){document.getElementById("reg-error").textContent=e.message;b.disabled=false;});};
  }
  function val(id) { return document.getElementById(id).value; }

  function changePasswordScreen(msg) {
    shell('<div class="p-login"><h1>Choose a new password</h1><div class="sub">For your security, replace the temporary password.</div><div class="p-card" style="margin:0">' +
      '<label class="p-l">Temporary password</label><input class="p-in" id="c-old" type="password" autocomplete="current-password"/>' +
      '<label class="p-l">New password (at least 8 characters)</label><input class="p-in" id="c-new" type="password" autocomplete="new-password"/>' +
      '<div class="p-err" id="c-err">' + esc(msg || "") + '</div><button class="p-btn" id="c-go">Save and continue</button><button class="p-link" id="c-out">Sign out</button></div></div>');
    document.getElementById("c-out").onclick = signOut;
    document.getElementById("c-go").onclick = function () { var b = this; b.disabled = true;
      auth("change-password", { currentPassword: val("c-old"), newPassword: val("c-new") }).then(function (r) { b.disabled = false; if (r.ok) { S.account.mustChangePassword = false; boot(); } else document.getElementById("c-err").textContent = r.error || "Could not change the password."; }); };
  }

  function home() {
    var kid = S.child, tabs = [["results", "\uD83C\uDF93", "Results"], ["fees", "\u20A6", "Fees"], ["attendance", "\uD83D\uDCC5", "Attendance"], ["timetable", "\uD83D\uDDD3", "Timetable"], ["notices", "\uD83D\uDD14", "Notices"]];
    var now = new Date(), hour = now.getHours();
    var greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
    var today = now.toLocaleDateString("en-NG", { weekday:"long", day:"numeric", month:"long", year:"numeric" });
    var unread = (S.notes && S.notes.notifications ? S.notes.notifications.filter(function (n) { return !n.readAt; }).length : 0);
    var kids = S.children.length > 1 ? '<div class="p-kids">' + S.children.map(function (c) { return '<button class="p-kid' + (c.id === kid.id ? " on" : "") + '" data-kid="' + esc(c.id) + '"><b>' + esc(c.name) + '</b><span>' + esc(c.classLabel) + '</span></button>'; }).join("") + '</div>' : "";
    shell('<div class="p-top"><h1>' + esc(S.school.name || "Parents' Portal") + '<small>' + esc(S.account.name) + (S.children.length === 1 ? " \u00B7 " + esc(kid.name) + " (" + esc(kid.classLabel) + ")" : "") + '</small></h1><button id="p-out">Sign out</button></div>' + kids +
      '<div class="p-card" style="margin:14px 0;background:linear-gradient(120deg,#FFFFFF,#F2F6FF);border:1px solid #DCE5F5"><div style="font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#2150BE">' + esc(greeting) + '</div><h2 style="margin:4px 0;font-size:21px">Welcome, ' + esc((S.account.name || "Parent").split(/\s+/)[0]) + '!</h2><p class="p-note" style="margin:0 0 8px">Wishing you and your child a happy, successful learning day.</p><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:11px;color:#65738A"><b>Parent / Guardian</b><span>' + esc(today) + '</span></div></div>' +
      '<div id="p-body"></div><div class="p-tabs">' + tabs.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (S.tab === t[0] ? "on" : "") + '"><i>' + t[1] + '</i>' + t[2] + (t[0] === "notices" && unread ? '<span class="p-badge">' + unread + '</span>' : "") + '</button>'; }).join("") + '</div>');
    document.getElementById("p-out").onclick = signOut;
    Array.prototype.forEach.call(root.querySelectorAll("[data-kid]"), function (b) { b.onclick = function () { S.child = S.children.filter(function (c) { return c.id === b.getAttribute("data-kid"); })[0]; home(); }; });
    Array.prototype.forEach.call(root.querySelectorAll("[data-tab]"), function (b) { b.onclick = function () { S.tab = b.getAttribute("data-tab"); home(); }; });
    var body = document.getElementById("p-body");
    ({ results: viewResults, fees: viewFees, attendance: viewAttendance, timetable: viewTimetable, notices: viewNotices })[S.tab](body);
  }
  function loading(el) { el.innerHTML = '<div class="p-card"><div class="p-empty">Loading&hellip;</div></div>'; }
  function failed(el, r) { el.innerHTML = '<div class="p-card"><div class="p-empty">' + esc(r.error || "Could not load.") + '<br/><br/><button class="p-btn-sm" id="p-retry">Try again</button></div></div>'; document.getElementById("p-retry").onclick = home; }
  function cached(key, fetcher, el, render) {
    var id = S.child.id + ":" + key;
    if (S.cache[id]) return render(S.cache[id]);
    loading(el);
    fetcher().then(function (r) { if (!r.ok) return failed(el, r); S.cache[id] = r; if (S.child && id.indexOf(S.child.id + ":") === 0) render(r); });
  }

  function viewResults(el) {
    var kid = S.child;
    cached("results", function () { return call("results", { studentId: kid.id }); }, el, function (r) {
      if (!r.terms.length) { el.innerHTML = '<div class="p-card"><div class="p-empty"><b>No published results yet</b><br/>Results appear here as soon as the school publishes them.</div></div>'; return; }
      el.innerHTML = r.terms.map(function (t) {
        return '<div class="p-card"><h2>' + esc(t.termName) + ' &middot; ' + esc(t.sessionName) + '</h2><div class="p-note" style="margin:-4px 0 10px">' + esc(t.classLabel) + '</div>' +
          '<div class="p-stats"><div class="p-stat"><b>' + (t.average == null ? "-" : esc(t.average)) + '</b><span>Average</span></div><div class="p-stat"><b>' + (t.position ? esc(t.position) + "/" + esc(t.outOf) : "-") + '</b><span>Position</span></div><div class="p-stat"><b>' + esc(t.outOf || "-") + '</b><span>In class</span></div></div>' +
          '<button class="p-btn" data-rc="' + esc(t.sessionId) + '|' + esc(t.termId) + '|' + esc(t.termName) + '">View report card</button></div>';
      }).join("");
      Array.prototype.forEach.call(el.querySelectorAll("[data-rc]"), function (b) { b.onclick = function () { var p = b.getAttribute("data-rc").split("|"); openReportCard(kid, p[0], p[1], p[2]); }; });
    });
  }
  function viewFees(el) {
    var kid = S.child;
    cached("fees", function () { return call("fees", { studentId: kid.id }); }, el, function (r) {
      if (!r.invoices.length) { el.innerHTML = '<div class="p-card"><div class="p-empty"><b>No fee invoices yet</b><br/>When the school bills ' + esc(kid.name.split(" ")[0]) + ', the invoice and your payments will show here.</div></div>'; return; }
      el.innerHTML = '<div class="p-card"><div class="p-stats" style="grid-template-columns:1fr 1fr"><div class="p-stat"><b>' + fmt(r.outstandingKobo) + '</b><span>Total outstanding</span></div><div class="p-stat"><b>' + r.invoices.length + '</b><span>Invoice' + (r.invoices.length === 1 ? "" : "s") + '</span></div></div><p class="p-note" style="margin:0">Payments are recorded by the school office. To pay, please see the Bursar.</p></div>' +
        r.invoices.map(function (x) {
          var i = x.invoice, pill = i.status === "PAID" ? "g" : i.status === "PART_PAID" ? "y" : "r";
          return '<div class="p-card"><div class="p-row" style="border:0;padding-top:0"><div><b>' + esc(i.termName) + ' &middot; ' + esc(i.sessionName) + '</b><small>' + esc(i.invoiceNo) + (i.dueDate ? " \u00B7 due " + niceDate(i.dueDate) : "") + '</small></div><span class="p-pill ' + pill + '">' + ({ PAID: "Paid", PART_PAID: "Part paid", UNPAID: "Unpaid" }[i.status] || i.status) + '</span></div>' +
            x.items.map(function (it) { return '<div class="p-row"><div>' + esc(it.description) + '</div><div class="p-amt">' + fmt(it.amountKobo) + '</div></div>'; }).join("") +
            (i.adjustmentsKobo ? '<div class="p-row"><div>Discounts / waivers</div><div class="p-amt">-' + fmt(i.adjustmentsKobo) + '</div></div>' : "") +
            '<div class="p-row"><div><b>Paid</b></div><div class="p-amt">' + fmt(i.paidKobo) + '</div></div><div class="p-row"><div><b>Balance</b></div><div class="p-amt">' + fmt(i.balanceKobo) + '</div></div>' +
            (x.payments.length ? '<h2 style="margin-top:14px;font-size:14px">Payments</h2>' + x.payments.map(function (p) {
              return '<div class="p-row"><div>' + niceDate(p.paidOn) + ' &middot; ' + esc(method(p.method)) + (p.reversal ? ' <span class="p-pill r">Reversed</span>' : "") + '<small>' + esc(p.receiptNo) + '</small></div><div class="p-amt">' + (p.reversal ? "<s>" : "") + fmt(p.amountKobo) + (p.reversal ? "</s>" : "") + '<br/><button class="p-btn-sm" data-rcpt="' + esc(p.id) + '">Receipt</button></div></div>';
            }).join("") : "") + '</div>';
        }).join("");
      Array.prototype.forEach.call(el.querySelectorAll("[data-rcpt]"), function (b) { b.onclick = function () { openReceipt(b.getAttribute("data-rcpt")); }; });
    });
  }
  function viewAttendance(el) {
    var kid = S.child;
    cached("att", function () { return call("attendance", { studentId: kid.id }); }, el, function (r) {
      var total = r.counts.P + r.counts.A + r.counts.L + r.counts.E;
      if (!total) { el.innerHTML = '<div class="p-card"><div class="p-empty"><b>No attendance recorded yet</b></div></div>'; return; }
      el.innerHTML = '<div class="p-card"><h2>Last ' + Math.round((new Date(r.to) - new Date(r.from)) / 86400000) + ' days</h2><div class="p-stats"><div class="p-stat"><b>' + (r.ratePercent == null ? "-" : r.ratePercent + "%") + '</b><span>Attendance</span></div><div class="p-stat"><b>' + r.counts.P + '</b><span>Present</span></div><div class="p-stat"><b>' + r.counts.A + '</b><span>Absent</span></div></div>' +
        '<div class="p-note">Late: ' + r.counts.L + ' &middot; Excused: ' + r.counts.E + '. Excused days are not counted against the rate.</div></div>' +
        '<div class="p-card"><h2>Recent days</h2>' + r.days.slice(0, 60).map(function (d) { return '<span class="p-day ' + esc(d.status) + '" title="' + esc(niceDate(d.date)) + '">' + esc(d.date.slice(8)) + '</span>'; }).join("") + '<div class="p-note">P present &middot; A absent &middot; L late &middot; E excused (number = day of month)</div></div>';
    });
  }
  function viewTimetable(el) {
    var kid = S.child;
    cached("timetable", function () { return call("timetable", { studentId: kid.id }); }, el, function (r) {
      var slots = (r.slots || []).slice().sort(function (a, b) { return a.dayOfWeek - b.dayOfWeek || a.periodNo - b.periodNo; });
      if (!r.version || !slots.length) {
        el.innerHTML = '<div class="p-card"><div class="p-empty"><b>No published timetable yet</b><br/>The class timetable will appear here when the school publishes it.</div></div>';
        return;
      }
      var days = ["","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
      el.innerHTML = '<div class="p-card"><h2>Class timetable</h2><p class="p-note" style="margin-top:-4px">' + esc(kid.classLabel) + ' · ' + esc(r.version.title || "Published timetable") + '</p>' +
        slots.map(function (s) {
          return '<div class="p-row"><div><b>' + esc(days[s.dayOfWeek] || "") + ' · Period ' + esc(s.periodNo) + '</b><small>' + esc(s.startsAt) + '–' + esc(s.endsAt) + ' · ' + esc(s.subjectName || "Subject") + '</small><small>' + esc(s.teacherName || "Teacher") + (s.room ? ' · Room ' + esc(s.room) : '') + '</small></div></div>';
        }).join("") + '</div>';
    });
  }
  function viewNotices(el) {
    loading(el);
    Promise.all([call("announcements"), call("notifications")]).then(function (rs) {
      if (!rs[0].ok) return failed(el, rs[0]); if (!rs[1].ok) return failed(el, rs[1]);
      S.anns = rs[0]; S.notes = rs[1];
      var unread = rs[1].notifications.filter(function (n) { return !n.readAt; });
      el.innerHTML = (unread.length ? '<div class="p-card"><h2>Alerts</h2>' + rs[1].notifications.slice(0, 20).map(function (n) { return '<div class="p-row ' + (n.readAt ? "" : "p-unread") + '"><div><b>' + esc(n.title) + '</b><small>' + esc(niceDate(n.createdAt)) + '</small></div></div>'; }).join("") + '</div>' : (rs[1].notifications.length ? '<div class="p-card"><h2>Alerts</h2>' + rs[1].notifications.slice(0, 20).map(function (n) { return '<div class="p-row"><div>' + esc(n.title) + '<small>' + esc(niceDate(n.createdAt)) + '</small></div></div>'; }).join("") + '</div>' : "")) +
        '<div class="p-card"><h2>School notices</h2>' + (rs[0].announcements.length ? rs[0].announcements.map(function (a) { return '<div class="p-row"><div><b>' + esc(a.title) + '</b><div style="margin:4px 0;white-space:pre-wrap">' + esc(a.body) + '</div><small>' + esc(a.createdByName) + ' &middot; ' + esc(niceDate(a.createdAt)) + (a.audience === "CLASS" ? " &middot; your child's class" : "") + '</small></div></div>'; }).join("") : '<div class="p-empty">No notices yet.</div>') + '</div>';
      if (unread.length) call(null, null, { action: "mark-read", ids: unread.map(function (n) { return n.id; }) }).then(function () { rs[1].notifications.forEach(function (n) { n.readAt = n.readAt || "now"; }); var b = root.querySelector(".p-badge"); if (b) b.remove(); });
    });
  }

  /* ---------- report card & receipt ---------- */
  function viewer(title, html, fit) {
    var v = document.getElementById("p-viewer"); document.getElementById("p-viewer-title").textContent = title; document.getElementById("p-viewer-body").innerHTML = html; v.style.display = "block"; v.scrollTop = 0;
    document.getElementById("p-close").onclick = function () { v.style.display = "none"; document.getElementById("p-viewer-body").innerHTML = ""; };
    document.getElementById("p-print").onclick = function () { printHtml(html, fit); };
  }
  function printHtml(html, fit) {
    var pa = document.getElementById("print-area"); pa.innerHTML = html;
    if (fit && typeof fitInPrintArea === "function") { try { fitInPrintArea(pa); } catch (e) { /* print anyway */ } }
    var imgs = Array.prototype.slice.call(pa.querySelectorAll("img")), done = false;
    function go() { if (done) return; done = true; window.print(); }
    Promise.all(imgs.map(function (i) { return i.decode ? i.decode().catch(function () {}) : Promise.resolve(); })).then(go, go); setTimeout(go, 1500);
  }
  function openReportCard(kid, sessionId, termId, termName) {
    var b = document.querySelector('[data-rc^="' + sessionId + "|" + termId + '"]'); if (b) { b.disabled = true; b.textContent = "Opening\u2026"; }
    call("report-card", { studentId: kid.id, sessionId: sessionId, termId: termId }).then(function (r) {
      if (b) { b.disabled = false; b.textContent = "View report card"; }
      if (!r.ok) { alert(r.error || "Could not open the report card."); return; }
      viewer(kid.name + " \u2013 " + termName, r.html, true);
    });
  }
  function receiptHtml(r) {
    var p = r.payment, i = r.invoice, sc = S.school || {};
    return '<div class="receipt-sheet' + (p.reversal ? " is-reversed" : "") + '"><div class="rcpt-head"><div><div class="rcpt-school">' + esc(sc.name || "") + '</div>' + (sc.motto ? '<div class="rcpt-motto">' + esc(sc.motto) + '</div>' : "") + '</div></div>' +
      '<div class="rcpt-title"><span>OFFICIAL RECEIPT</span><span>' + esc(p.receiptNo) + '</span></div>' + (p.reversal ? '<div class="rcpt-reversed">THIS RECEIPT HAS BEEN REVERSED AND IS NOT VALID<br/><small>' + esc(p.reversal.reason) + '</small></div>' : "") +
      '<table class="rcpt-info"><tr><td>Received from</td><td><b>' + esc(i.studentName) + '</b></td><td>Date</td><td>' + niceDate(p.paidOn) + '</td></tr><tr><td>Admission no.</td><td>' + esc(i.admissionNo) + '</td><td>Class</td><td>' + esc(i.classLabel) + '</td></tr>' +
      '<tr><td>Session / Term</td><td>' + esc(i.sessionName) + ' &middot; ' + esc(i.termName) + '</td><td>Invoice no.</td><td>' + esc(i.invoiceNo) + '</td></tr><tr><td>Payment method</td><td>' + esc(method(p.method)) + '</td><td>Reference</td><td>' + esc(p.reference || "-") + '</td></tr></table>' +
      '<div class="rcpt-amount"><span>Amount received</span><strong>' + fmt(p.amountKobo) + '</strong></div><div class="rcpt-words">' + esc(inWords(p.amountKobo)) + '</div>' +
      '<table class="rcpt-items"><thead><tr><th>Fee breakdown</th><th class="num">Amount</th></tr></thead><tbody>' + r.items.map(function (x) { return '<tr><td>' + esc(x.description) + '</td><td class="num">' + fmt(x.amountKobo) + '</td></tr>'; }).join("") +
      '<tr class="rcpt-sum"><td>Total billed</td><td class="num">' + fmt(i.itemsKobo) + '</td></tr>' + (i.adjustmentsKobo ? '<tr class="rcpt-sum"><td>Discounts / waivers</td><td class="num">-' + fmt(i.adjustmentsKobo) + '</td></tr>' : "") +
      '<tr class="rcpt-sum"><td><b>Outstanding balance after this payment</b></td><td class="num"><b>' + fmt(r.balanceAfterKobo) + '</b></td></tr></tbody></table>' +
      '<div class="rcpt-sign"><div><div class="rcpt-line"></div>Authorised signature<br/><small>Received by: ' + esc(p.recordedByName || "School office") + '</small></div><div class="rcpt-thanks">Thank you.<br/><small>Keep this receipt as proof of payment.</small></div></div></div>';
  }
  function openReceipt(id) { call("receipt", { id: id }).then(function (r) { if (!r.ok) { alert(r.error || "Could not open the receipt."); return; } viewer("Receipt " + r.payment.receiptNo, receiptHtml(r), false); }); }

  /* ---------- lifecycle ---------- */
  function signOut() { auth("logout").then(function () { S.account = null; S.children = []; S.child = null; S.cache = {}; S.notes = null; loginScreen(); }); }
  function boot() {
    if (S.account && S.account.mustChangePassword) return changePasswordScreen();
    call("children").then(function (r) {
      if (r._status === 401) return loginScreen();
      if (r._status === 403 && r.code === "MUST_CHANGE_PASSWORD") { S.account = S.account || {}; S.account.mustChangePassword = true; return changePasswordScreen(); }
      if (!r.ok) { shell('<div class="p-login"><div class="p-card"><div class="p-empty">' + esc(r.error || "Could not load.") + '<br/><br/><button class="p-btn-sm" id="p-r">Try again</button></div></div></div>'); document.getElementById("p-r").onclick = boot; return; }
      S.children = r.children;
      if (!S.children.length) { shell('<div class="p-top"><h1>' + esc(S.school.name || "Parents' Portal") + '</h1><button id="p-out">Sign out</button></div><div class="p-card"><div class="p-empty"><b>No children are linked to your account yet.</b><br/>Please contact the school office.</div></div>'); document.getElementById("p-out").onclick = signOut; return; }
      S.child = S.children[0]; call("notifications").then(function (n) { if (n.ok) S.notes = n; home(); });
    });
  }
  authGet("public").then(function (p) { if (p && p.ok) { S.school = { name: p.name, motto: p.motto }; document.title = (p.name || "School") + " \u2013 Parents' Portal"; } return authGet(""); }).then(function (me) {
    if (me && me.ok) { S.account = me.account; boot(); } else loginScreen();
  });
})();
