"use strict";
const fs=require("fs"),vm=require("vm"),assert=require("assert");
const listeners={};let printed=0;
const area={innerHTML:"<p>previous report print content</p>"};
const context={
  state:{school:{name:"Ladybird College"},classArms:[{id:"c1",name:"JSS 1"}],subjects:[{id:"s1",name:"English"}],users:[{id:"t1",name:"Teacher One"}]},
  document:{getElementById:id=>id==="print-area"?area:null},
  window:{addEventListener:(n,fn)=>{listeners[n]=fn;},removeEventListener:n=>{delete listeners[n];},print:()=>{printed++;}},
  byId:(items,id)=>items.find(x=>x.id===id),
  escapeHtml:s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"),
  toast:()=>{}
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(require.resolve("../source/34-timetable.js"),"utf8"),context);
// The module declares `var _ttData = null` at load, so the fixture is seeded AFTER loading it.
context._ttLoading=true;
const loadingHtml=context.renderTimetableView();
assert.ok(loadingHtml.includes('aria-busy="true"')&&loadingHtml.includes('lb-skeleton'),"timetable loading uses an accessible skeleton");
context._ttLoading=false;
context._ttError="Connection unavailable";
const errorHtml=context.renderTimetableView();
assert.ok(errorHtml.includes('role="alert"')&&errorHtml.includes("Try again"),"timetable failures show a retryable error state");
context._ttError="";
context._ttData={version:{title:"Published timetable"},slots:[{dayOfWeek:1,periodNo:1,startsAt:"08:00",endsAt:"08:40",classArmId:"c1",subjectId:"s1",teacherId:"t1",room:"A1"}]};
context.printTimetable();
assert.strictEqual(printed,1);
assert.ok(area.innerHTML.includes("timetable-print-sheet"));
assert.ok(area.innerHTML.includes("Ladybird College"));
assert.ok(area.innerHTML.includes("JSS 1"));
assert.ok(area.innerHTML.includes("English"));
assert.ok(area.innerHTML.includes("Teacher One"));
assert.ok(area.innerHTML.includes("08:00–08:40"));
assert.strictEqual(typeof listeners.afterprint,"function");
listeners.afterprint();
assert.strictEqual(area.innerHTML,"<p>previous report print content</p>");
assert.strictEqual(listeners.afterprint,undefined);
context._ttData={version:null,slots:[]};
context.printTimetable();
assert.strictEqual(printed,1);
console.log("Timetable print lifecycle tests: 11 passed.");
