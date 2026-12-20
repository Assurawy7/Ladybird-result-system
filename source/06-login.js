/* ==========================================================================
   06 - LOGIN VIEW: role-aware entry points on one school website.
   ========================================================================== */
var LOGIN_PORTAL = "ADMIN";
var DEMO_ACCOUNTS_DISPLAY = [
  { u:"superadmin", label:"Super Admin", portal:"ADMIN" },
  { u:"admin", label:"Admin", portal:"ADMIN" },
  { u:"principal", label:"Principal", portal:"ADMIN" },
  { u:"supervisor", label:"Academic Supervisor", portal:"ADMIN" },
  { u:"teachera", label:"Teacher (Mr. Ahmad - English, JSS1A/B)", portal:"STAFF" },
  { u:"teacherb", label:"Teacher (Mrs. Bimpe - Maths, JSS1A)", portal:"STAFF" },
  { u:"teacherc", label:"Teacher + Form Teacher (Mrs. Aisha - JSS1A)", portal:"STAFF" }
];
function selectLoginPortal(portal){
  if(portal==="PARENT"){ window.location.href="/?portal=parent"; return; }
  LOGIN_PORTAL = portal==="STAFF" ? "STAFF" : "ADMIN";
  renderApp();
}
function loginSchoolSubtitle(){
  var school=state&&state.school||{};
  var name=String(school.name||"").toLowerCase();
  return name.indexOf("ladybird")>-1 ? "Audu Bako Memorial College" : String(school.motto||"");
}

function renderLoginView(){
  var showDemo = !!(state.publicInfo && state.publicInfo.demo);
  var selected = LOGIN_PORTAL || "ADMIN";
  var demoRows = DEMO_ACCOUNTS_DISPLAY.filter(function(a){return a.portal===selected;}).map(function(a){
    return '<button class="demo-account" data-action="fill-demo" data-username="'+a.u+'"><strong>'+a.u+'</strong><span>'+a.label+'</span></button>';
  }).join("");
  var cards = [
    {id:"ADMIN",title:"Admin Portal",desc:"School leadership and administration",icon:"shield"},
    {id:"STAFF",title:"Staff Portal",desc:"Teachers and authorized staff members",icon:"graduation"},
    {id:"PARENT",title:"Parent Portal",desc:"Parents and guardians",icon:"heart"}
  ].map(function(c){
    return '<button type="button" class="login-portal-card'+(selected===c.id?' selected':'')+'" data-login-portal="'+c.id+'"><span class="login-portal-mark">'+ICONS(c.icon)+'</span><span><strong>'+c.title+'</strong><small>'+c.desc+'</small></span><span class="login-portal-arrow">›</span></button>';
  }).join("");
  return ''+
  '<div class="login-screen"><div class="login-card">'+
    '<div class="login-brand">'+
      (state.school.logo ? '<img src="'+state.school.logo+'" class="login-logo" data-pk="logo" decoding="async" alt="School crest"/>' : '<img src="icons/icon-192.png" class="login-logo" data-pk="logo" decoding="async" alt="School crest or app icon"/>')+
      '<h1>'+escapeHtml(state.school.name)+'</h1><p class="login-school-subtitle">'+escapeHtml(loginSchoolSubtitle())+'</p>'+
    '</div>'+
    '<div class="login-portal-choices">'+cards+'</div>'+
    '<form id="login-form">'+
      '<h3 class="login-form-title">'+(selected==="ADMIN"?"Administrator sign in":"Staff sign in")+'</h3>'+
      '<label class="field-label">Username, phone number or email</label>'+
      '<input type="text" id="login-username" class="field-input" placeholder="Enter username, phone or email" autocomplete="username" autocapitalize="none" required/>'+
      '<label class="field-label">Password</label>'+
      '<div class="password-wrap"><input type="password" id="login-password" class="field-input" placeholder="Enter password" autocomplete="current-password" required/><button type="button" class="password-toggle" id="pw-toggle">Show</button></div>'+
      '<div id="login-error" class="login-error" style="display:none"></div>'+
      '<button type="submit" class="btn btn-primary btn-block" id="login-submit">Sign In</button>'+
      '<button type="button" class="login-forgot-link" id="login-forgot">Forgot password?</button>'+
      (selected==="STAFF" ? '<button type="button" class="login-create-link" id="staff-create">Create a staff account</button>' : '')+
    '</form>'+
    (showDemo ? '<div class="login-demo-note">Demo accounts (password: <code>demo123</code>)</div><div class="demo-accounts">'+demoRows+'</div>' : '')+
    '<button class="btn btn-secondary btn-block install-app-btn" style="display:'+(installPromptAvailable?'':'none')+';margin-top:14px" onclick="triggerInstall()">'+ICONS("plus")+' Install App</button>'+
  '</div><div class="login-footer">'+(state.offlineMode ? 'Offline sign-in screen. Connect to the internet and sign in to unlock school records.' : 'Secure school access — sign in through your assigned portal.')+'</div></div>';
}
function bindLoginEvents(){
  qsa("[data-login-portal]").forEach(function(btn){btn.addEventListener("click",function(){selectLoginPortal(btn.dataset.loginPortal);});});
  var form=el("login-form");
  if(form)form.addEventListener("submit",function(e){
    e.preventDefault();
    var u=el("login-username").value.trim(),p=el("login-password").value,submitBtn=el("login-submit"),err=el("login-error");
    err.style.display="none";submitBtn.disabled=true;submitBtn.textContent="Signing In...";
    tryLogin(u,p,LOGIN_PORTAL).then(function(result){
      if(result.ok){renderApp();return;}
      submitBtn.disabled=false;submitBtn.textContent="Sign In";err.textContent=result.error;err.style.display="block";
    });
  });
  var staffCreate=el("staff-create");
  if(staffCreate)staffCreate.addEventListener("click",function(){
    openModal('<div class="modal-header"><h3>Request a staff account</h3><button class="icon-btn" onclick="closeModal()">×</button></div>'+
      '<div class="modal-body"><p class="muted">Staff registration is reviewed by the school administrator. Approved staff receive a temporary sign-in password.</p>'+
      '<label class="field-label">Full name *</label><input class="field-input" id="sr-name" maxlength="100"/>'+
      '<label class="field-label">Phone number</label><input class="field-input" id="sr-phone" inputmode="tel"/>'+
      '<label class="field-label">Email</label><input class="field-input" id="sr-email" type="email"/>'+
      '<p class="muted" id="sr-msg"></p></div><div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="sr-submit">Submit request</button></div>');
    el("sr-submit").onclick=function(){var b=this;b.disabled=true;fetch("/.netlify/functions/account-registration",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({accountType:"STAFF",fullName:el("sr-name").value,phone:el("sr-phone").value,email:el("sr-email").value})}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not submit request.");return j;});}).then(function(j){el("sr-msg").textContent=j.message||"Request submitted.";}).catch(function(e){el("sr-msg").textContent=e.message;}).finally(function(){b.disabled=false;});};
  });
  var forgot=el("login-forgot");
  if(forgot)forgot.addEventListener("click",function(){
    openModal('<div class="modal-header"><h3>Reset your password</h3><button class="icon-btn" onclick="closeModal()">×</button></div>'+
      '<div class="modal-body"><p class="muted">A one-time code will be sent to the phone number or email address on your staff account.</p>'+
      '<label class="field-label">Username, phone or email</label><input class="field-input" id="lr-ident" value="'+escapeHtml((el("login-username")||{}).value||"")+'"/>'+
      '<div class="form-actions"><button class="btn btn-secondary" id="lr-send">Send reset code</button></div>'+
      '<label class="field-label">Six-digit reset code</label><input class="field-input" id="lr-code" inputmode="numeric" maxlength="6"/>'+
      '<label class="field-label">New password</label><input class="field-input" id="lr-password" type="password" autocomplete="new-password"/>'+
      '<p id="lr-message" class="muted"></p></div>'+
      '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="lr-reset">Set new password</button></div>');
    el("lr-send").onclick=function(){var btn=this;btn.disabled=true;fetch("/.netlify/functions/auth-reset",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"request",identifier:el("lr-ident").value})}).then(function(r){return r.json();}).then(function(r){el("lr-message").textContent=r.message||r.error||"If the account exists, instructions will be sent.";}).catch(function(){el("lr-message").textContent="Could not contact the school server.";}).finally(function(){btn.disabled=false;});};
    el("lr-reset").onclick=function(){var btn=this;btn.disabled=true;fetch("/.netlify/functions/auth-reset",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"reset",identifier:el("lr-ident").value,code:el("lr-code").value,newPassword:el("lr-password").value})}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not reset password.");return j;});}).then(function(){closeModal();toast("Password changed. Sign in with your new password.","success");}).catch(function(e){el("lr-message").textContent=e.message;}).finally(function(){btn.disabled=false;});};
  });
  var toggle=el("pw-toggle");
  if(toggle)toggle.addEventListener("click",function(){var pw=el("login-password"),showing=pw.type==="text";pw.type=showing?"password":"text";this.textContent=showing?"Show":"Hide";});
  qsa(".demo-account").forEach(function(btn){btn.addEventListener("click",function(){el("login-username").value=btn.dataset.username;el("login-password").value="demo123";});});
}
