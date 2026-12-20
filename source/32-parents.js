/* ==========================================================================
   32 - PARENTS & ANNOUNCEMENTS (UPGRADE, slice 4)
   Administrators create parent accounts (with a one-time temporary password), link children, issue
   one-time reset codes and deactivate accounts. The Principal, Administrators and Form Teachers
   (own class only) send announcements. Parents sign in at /portal.html - a separate page.
   Passwords and codes are shown ONCE, here, and are never stored or shown again.
   ========================================================================== */

var PAR = { tab:"parents", list:null, requests:null, requestsLoading:false, search:"", loading:false, pick:[], pickClass:"" };

function parGet(action, params){
  var q = "?action=" + encodeURIComponent(action);
  Object.keys(params||{}).forEach(function(k){ var v = params[k]; if (v !== undefined && v !== null && v !== "") q += "&" + k + "=" + encodeURIComponent(v); });
  return apiCall("/portal-admin" + q, { method:"GET" });
}
function parPost(body){ return apiCall("/portal-admin", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(body) }); }
function parCanManage(){ return ["SUPER_ADMIN","ADMIN"].indexOf(state.currentUser.role) > -1; }
function parCanAnnounce(){
  var u = state.currentUser;
  return ["SUPER_ADMIN","ADMIN","PRINCIPAL"].indexOf(u.role) > -1 || (u.role === "TEACHER" && myFormClassArmIds(u.id).length > 0);
}
function parPortalUrl(){ return location.origin + "/?portal=parent"; }

function renderParentsView(){
  var user = state.currentUser;
  assertPermission(parCanManage() || parCanAnnounce(), "You do not have access to parents and announcements.");
  if (!parCanManage()) PAR.tab = "announce";
  var tabs = (parCanManage() ? [["parents","Parent accounts"],["requests","Registration requests"]] : []).concat([["announce","Announcements"]]);
  var tabHtml = tabs.map(function(t){ return '<button class="tab-btn'+(PAR.tab===t[0]?' active':'')+'" onclick="parSwitchTab(\''+t[0]+'\')">'+t[1]+'</button>'; }).join("");
  return '<div class="page-header"><h2>Parents &amp; Announcements</h2><p>Parents sign in at <b>'+escapeHtml(parPortalUrl())+'</b></p></div><div class="tab-bar tab-bar-wrap">'+tabHtml+'</div>' +
    (PAR.tab === "announce" ? renderParAnnounce() : PAR.tab === "requests" ? renderParRequests() : renderParList());
}
function parSwitchTab(t){ PAR.tab = t; renderApp(); }

function parLoadRequests(){
  if(PAR.requests||PAR.requestsLoading)return;
  PAR.requestsLoading=true;
  parGet("registration-requests").then(function(r){PAR.requestsLoading=false;PAR.requests=r.ok?r:{error:r.error||"Could not load requests."};if(state.view==="parents"&&PAR.tab==="requests")renderApp();});
}
function renderParRequests(){
  assertPermission(parCanManage(),"Only an Administrator can review registration requests.");
  parLoadRequests();
  if(!PAR.requests)return '<div class="card"><p class="muted">Loading registration requests…</p></div>';
  if(PAR.requests.error)return '<div class="card"><p>'+escapeHtml(PAR.requests.error)+'</p><button class="btn btn-secondary" onclick="PAR.requests=null;renderApp()">Retry</button></div>';
  var rows=PAR.requests.requests||[];
  if(!rows.length)return '<div class="card"><div class="empty-state"><h3>No pending requests</h3><p>New parent and staff account requests will appear here.</p></div></div>';
  return '<div class="card"><div class="card-header"><h3>Pending account requests</h3><button class="btn btn-secondary btn-sm" onclick="PAR.requests=null;renderApp()">Refresh</button></div>'+
    rows.map(function(r){return '<article class="list-row" style="align-items:flex-start"><div class="grow"><strong>'+escapeHtml(r.fullName)+'</strong><div class="muted">'+escapeHtml(r.accountType)+' · '+escapeHtml(r.phone||r.email||"")+'</div>'+
      (r.accountType==="PARENT"?'<div class="muted">Child: '+escapeHtml(r.childName)+' · Admission: '+escapeHtml(r.admissionNo)+' · '+escapeHtml(r.relationship||"Guardian")+'</div>':'<div class="muted">New staff account (Teacher role; class and subject assignment required after approval).</div>')+
      '<div class="muted">'+escapeHtml(String(r.createdAt||"").slice(0,16).replace("T"," "))+'</div></div>'+
      '<div class="form-actions"><button class="btn btn-primary btn-sm" onclick="parReviewRegistration(\''+escapeHtml(r.id)+'\',\'APPROVE\')">Approve</button><button class="btn btn-ghost btn-sm" onclick="parReviewRegistration(\''+escapeHtml(r.id)+'\',\'REJECT\')">Reject</button></div></article>';}).join("")+'</div>';
}
function parReviewRegistration(id,decision){
  if(!window.confirm(decision==="APPROVE"?"Approve this request and create the account?":"Reject this registration request?"))return;
  parPost({action:"registration-review",id:id,decision:decision}).then(function(r){
    if(!r.ok){toast(r.error||"Could not review request.","error");return;}
    PAR.requests=null;
    if(r.status==="APPROVED")parSecretModal("Account approved",r.name,[["Portal",r.accountType],["Username",r.username],["Temporary password",r.temporaryPassword]],r.accountType==="PARENT"?"Give these credentials to the verified parent. They must change the password at first sign-in.":"Give these credentials to the staff member. Assign their classes and subjects before they begin work.");
    else {toast("Request rejected.","success");renderApp();}
  });
}

/* ---------------- parent list ---------------- */
function parLoad(){
  if (PAR.list || PAR.loading) return;
  PAR.loading = true;
  parGet("parents", { search: PAR.search }).then(function(res){
    PAR.loading = false; PAR.list = res.ok ? res : { error: res.error || "Could not load.", code: res.code };
    if (state.view === "parents") renderApp();
  });
}
function renderParList(){
  assertPermission(parCanManage(), "Only an Administrator can manage parent accounts.");
  parLoad();
  var bar = '<div class="card fees-toolbar"><div class="grow"><label class="field-label">Search</label><input type="search" class="field-input field-input-sm" placeholder="Parent, phone or child" value="'+escapeHtml(PAR.search)+'" onkeydown="if(event.key===\'Enter\')parSearch(this.value)" onchange="parSearch(this.value)"/></div>'+
    '<div><button class="btn btn-primary" onclick="parOpenCreate()">'+ICONS("plus")+' Add parent</button></div></div>';
  var l = PAR.list;
  if (!l) return bar + '<div class="empty-state"><p>Loading&hellip;</p></div>';
  if (l.error) return bar + (l.code === "NOT_MIGRATED" ? '<div class="empty-state"><h3>Parent accounts are not switched on yet</h3><p>The database update (migration 0004) has not been applied.</p></div>' : '<div class="empty-state"><p>'+escapeHtml(l.error)+'</p></div>');
  if (!l.parents.length) return bar + '<div class="empty-state"><h3>No parent accounts yet</h3><p>Press <b>Add parent</b>, choose the child, and give the parent the username and temporary password shown.</p></div>';
  return bar + feesTable(["Parent","Sign-in","Children","Status",""], l.parents.map(function(p){
    return ['<strong>'+escapeHtml(p.name)+'</strong>', escapeHtml(p.username || p.phone || p.email || ""), escapeHtml(p.children.map(function(c){ return c.name; }).join(", ") || "-"),
      '<span class="status-badge '+(p.active?'status-active':'status-inactive')+'">'+(p.active?'Active':'Off')+'</span>', '<button class="btn btn-sm btn-secondary" onclick="parOpen(\''+escapeHtml(p.id)+'\')">Open</button>'];
  }));
}
function parSearch(v){ PAR.search = v; PAR.list = null; renderApp(); }

/* ---------------- child picker (shared) ---------------- */
function parPickerHtml(){
  return '<select class="field-input field-input-sm" id="pp-class" onchange="parRenderPicker()">'+feesClassOptions(PAR.pickClass, "All classes")+'</select>'+
    '<input class="field-input field-input-sm" id="pp-q" placeholder="Search name or admission no." style="margin-top:8px" oninput="parRenderPicker()"/>'+
    '<div id="pp-list" class="fees-picker"></div><p class="muted" id="pp-count"></p>';
}
function parRenderPicker(){
  var host = el("pp-list"); if (!host) return;
  var cls = el("pp-class").value, q = (el("pp-q").value || "").toLowerCase();
  PAR.pickClass = cls;
  var list = state.students.filter(function(s){ return (s.status==="Active"||s.status==="Repeated") && (!cls || s.classArmId===cls) && (!q || (s.name+" "+s.admissionNo).toLowerCase().indexOf(q) > -1); }).slice(0, 300);
  host.innerHTML = list.map(function(s){ return '<label class="fees-pick"><input type="checkbox" value="'+escapeHtml(s.id)+'" '+(PAR.pick.indexOf(s.id)>-1?'checked':'')+' onchange="parTogglePick(this)"/> '+escapeHtml(s.name)+' <span class="muted">'+escapeHtml(classArmName(s.classArmId))+' &middot; '+escapeHtml(s.admissionNo)+'</span></label>'; }).join("") || '<p class="muted">No students.</p>';
  el("pp-count").textContent = PAR.pick.length + " selected";
}
function parTogglePick(cb){ var i = PAR.pick.indexOf(cb.value); if (cb.checked && i < 0) PAR.pick.push(cb.value); if (!cb.checked && i > -1) PAR.pick.splice(i,1); el("pp-count").textContent = PAR.pick.length + " selected"; }

/* ---------------- create ---------------- */
function parOpenCreate(){
  assertPermission(parCanManage(), "Only an Administrator can create parent accounts.");
  PAR.pick = []; PAR.pickClass = "";
  openModal('<div class="modal-header"><h3>Add parent / guardian</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><div class="form-grid"><div><label class="field-label">Full name *</label><input class="field-input" id="pc-name" maxlength="100"/></div>'+
    '<div><label class="field-label">Relationship</label><select class="field-input" id="pc-rel">'+feesOptions([["Mother","Mother"],["Father","Father"],["Guardian","Guardian"],["Other","Other"]],"Guardian")+'</select></div>'+
    '<div><label class="field-label">Phone number</label><input class="field-input" id="pc-phone" inputmode="tel" placeholder="e.g. 08031234567"/></div>'+
    '<div><label class="field-label">Email (optional)</label><input class="field-input" id="pc-email" type="email"/></div></div>'+
    '<label class="form-check"><input type="checkbox" id="pc-sms"/> Parent has agreed to receive school SMS messages on this number</label>'+
    '<p class="muted">The phone number becomes the parent\'s username (or the email, if there is no phone).</p>'+
    '<label class="field-label">Children *</label>'+parPickerHtml()+'<p class="muted" id="pc-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="pc-go" onclick="parDoCreate()">Create account</button></div>', { wide:true });
  parRenderPicker();
}
function parDoCreate(){
  var name = el("pc-name").value.trim(), phone = el("pc-phone").value.trim(), email = el("pc-email").value.trim(), msg = el("pc-msg");
  if (!name){ msg.textContent = "Enter the parent's name."; return; }
  if (!phone && !email){ msg.textContent = "Enter a phone number or an email address."; return; }
  if (!PAR.pick.length){ msg.textContent = "Choose at least one child."; return; }
  el("pc-go").disabled = true;
  parPost({ action:"parent-create", name: name, phone: phone, email: email, smsOptIn: !!(el("pc-sms") && el("pc-sms").checked), relationship: el("pc-rel").value, studentIds: PAR.pick }).then(function(res){
    if (!res.ok){ el("pc-go").disabled = false; msg.textContent = res.error || "Could not create the account."; return; }
    PAR.list = null;
    parSecretModal("Account created", res.account.name, [["Username", res.username], ["Temporary password", res.temporaryPassword]],
      "Give these to the parent now. They must choose a new password the first time they sign in at " + parPortalUrl() + ". This password is shown only once and cannot be looked up later.");
  });
}
/* shows a one-time secret in a large, easy-to-read box */
function parSecretModal(title, who, rows, note){
  openModal('<div class="modal-header"><h3>'+escapeHtml(title)+'</h3><button class="icon-btn" onclick="closeModal();renderApp()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p><b>'+escapeHtml(who)+'</b></p>'+rows.map(function(r){ return '<div class="par-secret"><span>'+escapeHtml(r[0])+'</span><code>'+escapeHtml(r[1])+'</code></div>'; }).join("")+'<p class="muted" style="margin-top:14px">'+escapeHtml(note)+'</p></div>'+
    '<div class="modal-footer"><button class="btn btn-primary" onclick="closeModal();renderApp()">Done</button></div>');
}

/* ---------------- open / manage one parent ---------------- */
function parFind(id){ return PAR.list && PAR.list.parents ? PAR.list.parents.filter(function(p){ return p.id === id; })[0] : null; }
function parOpen(id){
  var p = parFind(id); if (!p) return;
  PAR.openId = id;
  openModal('<div class="modal-header"><h3>'+escapeHtml(p.name)+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p class="muted">'+escapeHtml(p.username||"")+(p.phone?' &middot; '+escapeHtml(p.phone):'')+(p.email?' &middot; '+escapeHtml(p.email):'')+' &middot; <span class="status-badge '+(p.active?'status-active':'status-inactive')+'">'+(p.active?'Active':'Off')+'</span></p>'+
    '<p class="muted">SMS notifications: <b>'+(p.smsOptIn?'Opted in':'Not opted in')+'</b></p><button class="btn btn-sm btn-secondary" onclick="parSetSmsConsent(\''+escapeHtml(p.id)+'\','+(!p.smsOptIn)+')">'+(p.smsOptIn?'Disable SMS':'Enable SMS with parent consent')+'</button>'+
    '<h4 class="fees-h">Children</h4>'+(p.children.length ? p.children.map(function(c){ return '<div class="par-child"><span>'+escapeHtml(c.name)+' <span class="muted">'+escapeHtml(c.relationship||"")+'</span></span><button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="parUnlink(\''+escapeHtml(p.id)+'\',\''+escapeHtml(c.studentId)+'\')">Remove</button></div>'; }).join("") : '<p class="muted">No children linked.</p>')+
    '<h4 class="fees-h">Link another child</h4>'+parPickerHtmlSingle()+
    '<p class="muted" id="po-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer fees-actions"><button class="btn btn-secondary" onclick="parReset(\''+escapeHtml(p.id)+'\')">Forgot password: get a reset code</button>'+
    '<button class="btn btn-ghost" onclick="parSetActive(\''+escapeHtml(p.id)+'\','+(p.active?'false':'true')+')">'+(p.active?'Deactivate account':'Activate account')+'</button><button class="btn btn-ghost" onclick="closeModal()">Close</button></div>', { wide:true });
  PAR.pick = []; parRenderPicker();
}
function parPickerHtmlSingle(){ return parPickerHtml() + '<button class="btn btn-sm btn-secondary" id="po-link" onclick="parDoLink()" style="margin-top:8px">Link selected child</button>'; }
function parDoLink(){
  var id = PAR.openId, msg = el("po-msg");
  if (PAR.pick.length !== 1){ msg.textContent = "Select exactly one child to link."; return; }
  el("po-link").disabled = true;
  parPost({ action:"parent-link", accountId: id, studentId: PAR.pick[0] }).then(function(res){
    if (res.ok){ toast("Child linked.", "success"); PAR.list = null; closeModal(); renderApp(); }
    else { el("po-link").disabled = false; msg.textContent = res.error || "Could not link the child."; }
  });
}
function parUnlink(accountId, studentId){
  parPost({ action:"parent-unlink", accountId: accountId, studentId: studentId }).then(function(res){
    if (res.ok){ toast("Child removed from this parent. They can no longer see that child.", "success"); PAR.list = null; closeModal(); renderApp(); } else feesFail(res);
  });
}
function parSetSmsConsent(accountId, smsOptIn){
  if(!window.confirm(smsOptIn?"Confirm that this parent has agreed to receive SMS messages?":"Disable SMS messages for this parent?"))return;
  parPost({action:"parent-sms-consent",accountId:accountId,smsOptIn:!!smsOptIn}).then(function(r){if(r.ok){PAR.list=null;closeModal();renderApp();toast(smsOptIn?"SMS consent enabled.":"SMS consent disabled.");}else feesFail(r);});
}
function parSetActive(accountId, active){
  parPost({ action:"parent-active", accountId: accountId, active: active }).then(function(res){
    if (res.ok){ toast(active ? "Account activated." : "Account deactivated. The parent is signed out everywhere.", "success"); PAR.list = null; closeModal(); renderApp(); } else feesFail(res);
  });
}
function parReset(accountId){
  var p = parFind(accountId);
  parPost({ action:"parent-reset-code", accountId: accountId }).then(function(res){
    if (!res.ok){ feesFail(res); return; }
    parSecretModal("One-time reset code", p ? p.name : "", [["Username", res.username || ""], ["Reset code", res.code]],
      "Give this code to the parent. On the sign-in page they choose 'I forgot my password', enter their username, this code and a new password. It works once and expires in " + res.expiresInHours + " hours. It is shown only now.");
  });
}

/* ---------------- announcements ---------------- */
function renderParAnnounce(){
  assertPermission(parCanAnnounce(), "You cannot send announcements.");
  var u = state.currentUser, whole = ["SUPER_ADMIN","ADMIN","PRINCIPAL"].indexOf(u.role) > -1;
  var arms = u.role === "TEACHER" ? state.classArms.filter(function(c){ return myFormClassArmIds(u.id).indexOf(c.id) > -1; }) : state.classArms.filter(function(c){ return c.active !== false; });
  var audiences = (whole ? [["PARENTS","All parents"]] : []).concat([["CLASS", whole ? "Parents of one class" : "Parents of my class"]]);
  return '<div class="card"><h3>New announcement</h3><div class="form-grid"><div><label class="field-label">Send to *</label><select class="field-input" id="an-aud" onchange="parAudChanged()">'+feesOptions(audiences, audiences[0][0])+'</select></div>'+
    '<div id="an-class-wrap" style="display:'+(audiences[0][0]==="CLASS"?'block':'none')+'"><label class="field-label">Class *</label><select class="field-input" id="an-class">'+feesOptions(arms.map(function(c){ return [c.id,c.name]; }), arms.length?arms[0].id:"")+'</select></div></div>'+
    '<label class="field-label">Title *</label><input class="field-input" id="an-title" maxlength="120" placeholder="e.g. Resumption date"/>'+
    '<label class="field-label">Message *</label><textarea class="field-input" id="an-body" rows="5" maxlength="2000" placeholder="Write your message to parents"></textarea>'+
    '<p class="muted" id="an-msg" style="color:#8E2A3B"></p><button class="btn btn-primary" id="an-go" onclick="parSendAnnouncement()">Send announcement</button>'+
    (whole ? '<label class="form-check"><input type="checkbox" id="an-sms"/> Also send SMS to parents who have opted in (Termii charges may apply)</label>' : '')+
    '<p class="muted" style="margin-top:10px">Parents receive an in-portal alert. SMS goes only to parents who have opted in and have a valid phone number.</p></div>';
}
function parAudChanged(){ el("an-class-wrap").style.display = el("an-aud").value === "CLASS" ? "block" : "none"; }
function parSendAnnouncement(){
  var aud = el("an-aud").value, title = el("an-title").value.trim(), body = el("an-body").value.trim(), msg = el("an-msg");
  if (!title || !body){ msg.textContent = "Write a title and a message."; return; }
  if (aud === "CLASS" && !el("an-class").value){ msg.textContent = "Choose a class."; return; }
  el("an-go").disabled = true;
  parPost({ action:"announcement-post", audience: aud, classArmId: aud === "CLASS" ? el("an-class").value : undefined, title: title, body: body, sendSms: !!(el("an-sms")&&el("an-sms").checked) }).then(function(res){
    el("an-go").disabled = false;
    if (res.ok){ el("an-title").value = ""; el("an-body").value = ""; if(el("an-sms"))el("an-sms").checked=false; msg.textContent = ""; var sm=res.sms?(" SMS: "+res.sms.sent+" sent, "+res.sms.failed+" failed."):""; toast("Sent. " + res.notified + " parent account(s) were alerted."+sm, res.sms&&res.sms.failed?"warn":"success"); }
    else msg.textContent = res.error || "Could not send the announcement.";
  });
}
