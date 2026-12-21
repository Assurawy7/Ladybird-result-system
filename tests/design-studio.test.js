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
assert.strictEqual(context.normalizeLadybirdDesign({font:"url(x)"}).font,"inter","font is allow-listed");
assert.strictEqual(context.normalizeLadybirdDesign({font:"merriweather"}).font,"merriweather","ten-font allow-list accepts supported font ids");
assert.strictEqual(context.normalizeLadybirdDesign({card:"#123456",statCard:"#654321"}).card,"#123456");
context.applyLadybirdDesign({primary:"#123456",accent:"#654321",page:"#EEEEEE",surface:"#FFFFFF",text:"#111111",radius:"18px",font:"georgia"});
assert.strictEqual(values["--royal-600"],"#123456");
assert.strictEqual(values["--radius"],"18px");
assert.strictEqual(values["--card"],"#FFFFFF");
assert.strictEqual(values["--stat-card"],"#F2F6FD");
assert.ok(values["font-family"].includes("Georgia"));
elements["design-primary"]={value:"#176B52"};
elements["design-accent"]={value:"#C9A24B"};
elements["design-page"]={value:"#F3F7F4"};
elements["design-surface"]={value:"#FFFFFF"};
elements["design-text"]={value:"#18342B"};
elements["design-radius"]={value:"14px"};
elements["design-font"]={value:"inter"};
elements["design-receipt-accent"]={value:"#AABBCC"};
elements["design-receipt-density"]={value:"compact"};
elements["design-receipt-motto"]={checked:false};
elements["design-receipt-contact"]={checked:false};
const studioHtml=context.renderDesignStudio();
assert.ok(studioHtml.includes("Receipt appearance") && studioHtml.includes("design-receipt-accent"),"receipt controls render in Design Studio");
assert.ok(studioHtml.includes("All card backgrounds") && studioHtml.includes("Statistic card colour"),"separate card colours render");
assert.ok(studioHtml.includes("Font family (10 choices)") && (studioHtml.match(/<option value="/g)||[]).length>=10,"ten font choices render");
context.saveLadybirdDesign();
assert.strictEqual(context.state.school.designTokens.primary,"#176B52");
assert.deepStrictEqual(JSON.parse(JSON.stringify(context.state.school.receiptDesign)),{accent:"#AABBCC",density:"compact",showMotto:false,showContact:false},"receipt preferences save with school design");
assert.strictEqual(context.saved,true);
context.state.currentUser={role:"TEACHER"};
assert.throws(()=>context.saveLadybirdDesign(),/PERMISSION_DENIED/);
assert.strictEqual(context.normalizeLadybirdDashboardLayouts({TEACHER:{workspace:false,unknown:false}}).TEACHER.workspace,false);
assert.strictEqual(context.normalizeLadybirdDashboardLayouts({TEACHER:{unknown:false}}).TEACHER.classes,true);
assert.strictEqual(context.normalizeLadybirdDashboardLayouts({}).TEACHER.workspace,true);
assert.strictEqual(context.normalizeLadybirdDashboardLayouts({ADMIN:{summary:false,unknown:false}}).ADMIN.summary,false);
assert.strictEqual(context.normalizeLadybirdDashboardLayouts({PROPRIETOR:{staff:false}}).PROPRIETOR.staff,false);
assert.strictEqual(context.normalizeLadybirdDashboardLayouts({ACCOUNTANT:{classes:false}}).ACCOUNTANT.classes,false);
assert.strictEqual(context.normalizeLadybirdDashboardLayouts({}).ADMIN.completion,true);
assert.strictEqual(context.normalizeLadybirdDashboardLayouts({}).PROPRIETOR.students,true);
assert.strictEqual(context.normalizeLadybirdDashboardLayouts({}).ACCOUNTANT.classes,true);
context.state.school={dashboardLayouts:{TEACHER:{workspace:false}}};
assert.strictEqual(context.ladybirdDashboardWidgetVisible("TEACHER","workspace"),false);
assert.strictEqual(context.ladybirdDashboardWidgetVisible("TEACHER","classes"),true);
context.state.school.dashboardLayouts={ADMIN:{grades:false},PROPRIETOR:{staff:false},ACCOUNTANT:{classes:false}};
assert.strictEqual(context.ladybirdDashboardWidgetVisible("ADMIN","grades"),false);
assert.strictEqual(context.ladybirdDashboardWidgetVisible("PROPRIETOR","staff"),false);
assert.strictEqual(context.ladybirdDashboardWidgetVisible("ACCOUNTANT","classes"),false);
assert.strictEqual(context.ladybirdDashboardWidgetVisible("ADMIN","completion"),true);
const designerHtml=context.renderLadybirdDashboardDesigner();
assert.ok(designerHtml.includes('data-dashboard-role="TEACHER"')&&designerHtml.includes('data-dashboard-widget="workspace"'),"teacher widget controls render");
assert.ok(designerHtml.includes('data-dashboard-role="ADMIN"')&&designerHtml.includes('data-dashboard-widget="grades"'),"admin widget controls render");
assert.ok(designerHtml.includes('data-dashboard-role="PROPRIETOR"')&&designerHtml.includes('data-dashboard-widget="staff"'),"proprietor widget controls render");
assert.ok(designerHtml.includes('data-dashboard-role="ACCOUNTANT"')&&designerHtml.includes('data-dashboard-widget="classes"'),"accountant widget controls render");
assert.ok(designerHtml.includes("Teacher dashboard")&&designerHtml.includes("Administrator dashboard"),"dashboard roles use readable labels");
assert.ok(designerHtml.includes("My teaching workspace")&&designerHtml.includes("Class result completion"),"dashboard widgets use readable labels");
assert.ok(designerHtml.includes("do not change anyone\\'s access permissions")&&designerHtml.includes('for="dashboard-widget-teacher-workspace"'),"dashboard controls explain permission safety and have explicit labels");
assert.deepStrictEqual(JSON.parse(JSON.stringify(context.normalizeLadybirdReceiptDesign({accent:"url(javascript:alert(1))",density:"huge",showMotto:0,showContact:false}))),{accent:"#14213D",density:"standard",showMotto:true,showContact:false});
console.log("Design Studio tests: dashboard layout + receipt hostile-input assertions restored and passing.");
