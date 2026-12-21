/* ==========================================================================
   23 - BOOT
   ========================================================================== */

var deferredInstallPrompt = null;
var installPromptAvailable = false;
window.addEventListener("beforeinstallprompt", function(e){
  e.preventDefault();
  deferredInstallPrompt = e;
  installPromptAvailable = true;
  qsa(".install-app-btn").forEach(function(btn){ btn.style.display = ""; });
});
function triggerInstall(){
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  deferredInstallPrompt.userChoice.then(function(){
    deferredInstallPrompt = null;
    installPromptAvailable = false;
    qsa(".install-app-btn").forEach(function(btn){ btn.style.display = "none"; });
  });
}

/* app.js is loaded dynamically by index.html so it may finish AFTER the
   browser's DOMContentLoaded event on slower mobile connections. Listening
   only for that event can leave the entire page blank forever. Start now
   when parsing has already completed; otherwise wait for the event. */
function bootEscapeHtml(value){
  if(typeof escapeHtml==="function") return escapeHtml(value);
  return String(value===undefined||value===null?"":value).replace(/[&<>"']/g,function(ch){
    return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];
  });
}

function showBootConnectionError(){
  var root=el("app-root");
  if(!root)return;
  root.innerHTML='<section class="boot-loading boot-error-screen" role="alert" aria-live="assertive">'+
    '<div class="boot-brand"><img src="icons/icon-192.png" alt="School crest" decoding="async"/><strong>Connection problem</strong><span>Ladybird School Management</span></div>'+
    '<div class="boot-error-card"><div class="boot-error-icon" aria-hidden="true">!</div>'+
    '<h2>We could not connect to the school server</h2>'+
    '<p>Check your internet connection and try again. Your school records have not been deleted or changed.</p>'+
    '<p class="boot-network-status">'+(navigator.onLine===false?'Your device appears to be offline.':'The server may be temporarily unavailable.')+'</p>'+
    '<button type="button" class="btn btn-primary boot-retry-btn" onclick="window.location.reload()">Try again</button>'+
    '</div></section>';
}

function bootLadybirdApp(){
  var root = el("app-root");
  if (root){
    var splashTitle=String(document.title||"").toLowerCase().indexOf("ladybird")>-1?"Ladybird School":String(document.title||"School Portal").split(" - ")[0];
    var splashSubtitle=splashTitle.toLowerCase().indexOf("ladybird")>-1?"Audu Bako Memorial College":"Secure academic workspace";
    root.innerHTML = '<div class="boot-loading"><div class="boot-brand"><img src="icons/icon-192.png" alt="School crest" decoding="async"/><strong>'+bootEscapeHtml(splashTitle)+'</strong><span>'+bootEscapeHtml(splashSubtitle)+'</span></div><div class="boot-spinner"></div><p>Connecting to the live school database…</p></div>';
  }
  loadState(function(){
    /* Apply the configured school identity once school settings have loaded. */
    if (root && typeof root.querySelector === "function" && state && state.school){
      var splashBrand=root.querySelector(".boot-brand");
      var splashLogo=splashBrand && splashBrand.querySelector("img");
      var splashName=splashBrand && splashBrand.querySelector("strong");
      var splashSub=splashBrand && splashBrand.querySelector("span");
      if (splashLogo && state.school.logo) splashLogo.src=state.school.logo;
      if (splashLogo) splashLogo.alt="School crest";
      if (splashName && state.school.name) splashName.textContent=state.school.name;
      if (splashSub) splashSub.textContent=schoolBrandSubtitle();
    }
    restoreLocalSession();
    renderApp();
  });
  if ("serviceWorker" in navigator){
    navigator.serviceWorker.register("service-worker.js").catch(function(){ /* offline install optional */ });
  }
  window.addEventListener("online", function(){ toast("Back online — syncing with the live database."); });
  window.addEventListener("offline", function(){ toast("You're offline — changes will sync once you're back online.", "warn"); });
}

if (document.readyState === "loading"){
  document.addEventListener("DOMContentLoaded", bootLadybirdApp, { once:true });
} else {
  bootLadybirdApp();
}
