"use strict";
const fs=require("fs");
const vm=require("vm");
const assert=require("assert");
const values={};
const rootStyle={setProperty:(k,v)=>{values[k]=v;}};
const elements={};
const context={
  document:{documentElement:{style:rootStyle}},
  state:{school:{},currentUser:{role:"SUPER_ADMIN"}},
  normalizeLadybirdReceiptDesign:(v)=>{v=v||{};return {accent:/^#[0-9a-fA-F]{6}$/.test(v.accent||"")?v.accent.toUpperCase():"#14213D",density:v.density==="compact"?"compact":"standard",showMotto:v.showMotto!==false,showContact:v.showContact!==false};},
  el:(id)=>elements[id]||null,
  addAudit:()=>{},
  scheduleSave:()=>{context.saved=true;},
  toast:(m)=>{context.lastToast=m;},
  assertPermission:(ok,msg)=>{if(!ok)throw new Error("PERMISSION_DENIED");},
  saved:false
};
vm.createContext(context);
vm.runInContext(fs.readFileSync("source/36-design-studio.js","utf8"),context);
assert.strictEqual(context.normalizeLadybirdDesign({primary:"red"}).primary,"#2150BE","rejects non-hex colour");
assert.strictEqual(context.normalizeLadybirdDesign({primary:"#12abef",radius:"999px",font:"url(x)"}).primary,"#12ABEF");
assert.strictEqual(context.normalizeLadybirdDesign({radius:"999px"}).radius,"14px","radius is allow-listed");
assert.strictEqual(context.normalizeLadybirdDesign({font:"url(x)"}).font,"system","font is allow-listed");
context.applyLadybirdDesign({primary:"#123456",accent:"#654321",page:"#EEEEEE",surface:"#FFFFFF",text:"#111111",radius:"18px",font:"serif"});
assert.strictEqual(values["--royal-600"],"#123456");
assert.strictEqual(values["--radius"],"18px");
assert.ok(values["font-family"].includes("Georgia"));
elements["design-primary"]={value:"#176B52"};
elements["design-accent"]={value:"#C9A24B"};
elements["design-page"]={value:"#F3F7F4"};
elements["design-surface"]={value:"#FFFFFF"};
elements["design-text"]={value:"#18342B"};
elements["design-radius"]={value:"14px"};
elements["design-font"]={value:"system"};
elements["design-receipt-accent"]={value:"#AABBCC"};
elements["design-receipt-density"]={value:"compact"};
elements["design-receipt-motto"]={checked:false};
elements["design-receipt-contact"]={checked:false};
const studioHtml=context.renderDesignStudio();
assert.ok(studioHtml.includes("Receipt appearance") && studioHtml.includes("design-receipt-accent"),"receipt controls render in Design Studio");
context.saveLadybirdDesign();
assert.strictEqual(context.state.school.designTokens.primary,"#176B52");
assert.deepStrictEqual(JSON.parse(JSON.stringify(context.state.school.receiptDesign)),{accent:"#AABBCC",density:"compact",showMotto:false,showContact:false},"receipt preferences save with school design");
assert.strictEqual(context.saved,true);
context.state.currentUser={role:"TEACHER"};
assert.throws(()=>context.saveLadybirdDesign(),/PERMISSION_DENIED/);
console.log("Design Studio tests: 10 passed.");
