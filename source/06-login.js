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
function renderLoginView(){
  var showDemo = !!(state.publicInfo && state.publicInfo.demo);
  var selected = LOGIN_PORTAL || "ADMIN";
  var demoRows = DEMO_ACCOUNTS_DISPLAY.filter(function(a){return a.portal===selected;}).map(function(a){
    return '<button class="demo-account" data-action="fill-demo" data-username="'+a.u+'"><strong>'+a.u+'</strong><span>'+a.label+'</span></button>';
  }).join("");
  var cards = [
    {id:"ADMIN",title:"Admin Portal",desc:"School leadership and administration",mark:"A"},
    {id:"STAFF",title:"Staff Portal",desc:"Teachers and authorized staff members",mark:"S"},
    {id:"PARENT",title:"Parent Portal",desc:"Parents and guardians",mark:"P"}
  ].map(function(c){
    return '<button type="button" class="login-portal-card'+(selected===c.id?' selected':'')+'" data-login-portal="'+c.id+'"><span class="login-portal-mark">'+c.mark+'</span><span><strong>'+c.title+'</strong><small>'+c.desc+'</small></span><span class="login-portal-arrow">›</span></button>';
  }).join("");
  return ''+
  '<div class="login-screen"><div class="login-card">'+
    '<div class="login-brand">'+
      (state.school.logo ? '<img src="'+state.school.logo+'" class="login-logo" data-pk="logo" decoding="async"/>' : '<div class="login-logo login-logo-fallback" data-pk="logo">'+escapeHtml((state.school.name||"L")[0])+'</div>')+
      '<h1>'+escapeHtml(state.school.name)+'</h1><p>'+escapeHtml(state.school.motto||"")+'</p>'+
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
      '<p class="login-help">Forgot your password? Contact the school administrator to request a secure password reset.</p>'+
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
  var toggle=el("pw-toggle");
  if(toggle)toggle.addEventListener("click",function(){var pw=el("login-password"),showing=pw.type==="text";pw.type=showing?"password":"text";this.textContent=showing?"Show":"Hide";});
  qsa(".demo-account").forEach(function(btn){btn.addEventListener("click",function(){el("login-username").value=btn.dataset.username;el("login-password").value="demo123";});});
}
