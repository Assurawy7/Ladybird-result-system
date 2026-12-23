/* Regression: dynamically loaded app.js must boot even if DOMContentLoaded
   fired before the script finished downloading on a slow mobile connection. */
"use strict";
const fs = require("fs"), vm = require("vm"), path = require("path");
const source = fs.readFileSync(path.join(__dirname, "../source/23-boot.js"), "utf8");
let passed = 0, failed = 0;
function check(name, ok){ if(ok) passed++; else failed++; console.log((ok ? "PASS " : "FAIL ") + name); }
function run(readyState){
  let domReady = null, bootCalls = 0;
  const context = {
    state: {school:{name:"Test School",logo:""}},
    schoolBrandSubtitle(){ return "Test subtitle"; },
    document: {
      readyState,
      addEventListener(name, fn){ if(name === "DOMContentLoaded") domReady = fn; },
      getElementById(){ return { innerHTML:"" }; }
    },
    window: { addEventListener(){} },
    navigator: { serviceWorker: { register(){ return Promise.resolve(); } } },
    qsa(){ return []; },
    el(){ return { innerHTML:"" }; },
    loadState(fn){ bootCalls++; if(fn) fn(); },
    restoreLocalSession(){}, renderApp(){}, toast(){},
    Promise, console
  };
  vm.runInNewContext(source, context);
  return { get calls(){return bootCalls;}, fire(){ if(domReady) domReady(); } };
}
const late = run("interactive");
check("boots immediately when dynamic app.js arrives after DOMContentLoaded", late.calls === 1);
const recoveryRoot={innerHTML:""};
const recoveryContext = {
  document:{readyState:"loading",addEventListener(){},getElementById(){return recoveryRoot;}},
  el(){return recoveryRoot;},
  window:{addEventListener(){}},   // boot code registers the install-prompt listener on window
  navigator:{onLine:false}
};
vm.runInNewContext(source, recoveryContext);
recoveryContext.showBootConnectionError();
const recoveryHtml=recoveryRoot.innerHTML;
check("connection failure renders an accessible retry screen instead of a blocking alert", recoveryHtml.includes('role="alert"') && recoveryHtml.includes("Try again") && recoveryHtml.includes("appears to be offline"));
check("connection recovery does not expose private cached school records", recoveryHtml.includes("Your school records have not been deleted or changed."));
check("boot tolerates a minimal app root without querySelector", (()=>{const ctx={state:{school:{name:"Test"}},document:{title:"Ladybird",readyState:"complete",addEventListener(){}},window:{addEventListener(){}},navigator:{},qsa(){return []},el(){return {innerHTML:""}},loadState(fn){fn()},restoreLocalSession(){},renderApp(){},schoolBrandSubtitle(){return "Test"},Promise,console};try{vm.runInNewContext(source,ctx);return true}catch(e){return false}})());
const early = run("loading");
check("waits for DOMContentLoaded when document is still parsing", early.calls === 0);
early.fire();
check("boots exactly when DOMContentLoaded fires", early.calls === 1);
console.log(`\\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
