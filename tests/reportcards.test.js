/* Report-card structure tests (no browser needed). The one-A4-page guarantee
   itself is verified in a real browser by tests/print-a4.test.js (npm run test:print). */
const fs=require("fs"), vm=require("vm"), path=require("path");
const R=path.join(__dirname,"..");
let pass=0, fail=0; const t=(n,c)=>{ c?pass++:fail++; console.log((c?"PASS ":"FAIL ")+n); };
const ctx={console,Date,JSON,Promise,Object,Array,Math,Set,String,Number,
  document:{getElementById:()=>null,querySelectorAll:()=>[],addEventListener(){},createElement:()=>({style:{}}),body:{appendChild(){}}},
  localStorage:{setItem(){},getItem(){return null},removeItem(){}}, navigator:{onLine:true},
  window:{addEventListener(){},confirm:()=>true,prompt:()=>""}, alert(){}, setTimeout:()=>0,clearTimeout(){},setInterval(){return 1},clearInterval(){},
  fetch:()=>Promise.reject(new Error("x"))};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(R+"/app.js","utf8"),ctx);
const run=c=>vm.runInContext(c,ctx);
const css=fs.readFileSync(R+"/styles.css","utf8");

run('state=seedState(); state.users.forEach(function(u){ if(u.role==="SUPER_ADMIN") state.currentUser=u; }); toast=function(){}; scheduleSave=function(){}; renderApp=function(){};');
const tpls=JSON.parse(run('JSON.stringify(state.reportTemplates.map(function(t){return {id:t.id,name:t.name,style:t.style};}))'));
t("R1 all 20 templates are still there, with their names",
  tpls.length===20 && ["SS Premium Academic","SS Modern Executive","SS Royal Premium","JSS Premium Academic","JSS Corporate Slate","JSS Elegant Serif","Primary Child-Friendly","Primary Forest Green","Nursery Early Learning","Nursery Elegant Maroon","SS Premium Onyx & Gold","SS Imperial Emerald","SS Sapphire Regal","JSS Burgundy Royal","JSS Platinum Silver","JSS Midnight Champagne","Primary Ivory & Gold","Primary Rosewood Prestige","Nursery Arabesque Emerald","Nursery Obsidian Copper"].every(n=>tpls.some(x=>x.name===n)));
t("R2 all 20 theme keys are still offered in Settings", run('RC_THEMES.length')===20);
const styles=[...new Set(tpls.map(x=>x.style))];
t("R3 every theme has its own stylesheet block", styles.length===20 && styles.every(s=>(css.match(new RegExp("\\.rc-theme-"+s+"\\b","g"))||[]).length>=1));

const stu=JSON.parse(run('JSON.stringify((function(){ var s=state.students[0]; return {id:s.id,ca:s.classArmId,ses:state.currentSessionId,term:state.currentTermId,adm:s.admissionNo}; })())'));
const html=tpls.map(x=>run(`generateReportCardHtml("${stu.id}","${stu.ca}","${stu.ses}","${stu.term}","${x.id}")`));
t("R4 every template renders exactly one A4 card and no error", html.every((h,i)=>(h.match(/class="report-card /g)||[]).length===1 && h.indexOf("rc-theme-"+tpls[i].style)>-1 && !/ERR|undefined|NaN/.test(h)));
t("R5 the template's settings name is no longer printed on the card", html.every((h,i)=>h.indexOf("TERMINAL REPORT \u2014")===-1 && h.indexOf(">"+tpls[i].name+"<")===-1));
t("R6 student identity, watermark, results, comments and signatures are all present", html.every(h=>h.indexOf(stu.adm)>-1 && /rc-watermark/.test(h) && /rc-subject-table/.test(h) && /rc-comments/.test(h) && /rc-sign-cap/.test(h) && /rc-info-grid/.test(h)));
const multi=run(`[1,2,3].map(function(){return generateReportCardHtml("${stu.id}","${stu.ca}","${stu.ses}","${stu.term}");}).join("")`);
t("R7 no blank-page separators are emitted between cards", multi.indexOf("rc-page-break")===-1);
t("R8 a photo that has not loaded ('@media' marker) never draws a broken <img>", (function(){ run('state.students[0].photo="@media"'); const h=run(`generateReportCardHtml("${stu.id}","${stu.ca}","${stu.ses}","${stu.term}")`); return !/src="@media"/.test(h) && /rc-photo-fallback/.test(h); })());
t("R9 the card is sized in mm to A4 (210 x 296.6) and printed with @page A4, margin 0", /width:210mm;\s*height:296\.6mm/.test(css) && /@page\{size:A4 portrait;margin:0;\}/.test(css));
t("R10 print hides the app with display:none (visibility:hidden left blank pages)", /body > \*:not\(#print-area\)\{display:none !important;\}/.test(css) && !/body \*\{visibility:hidden/.test(css));
t("R11 backgrounds are forced to print (table headers were white-on-white)", /print-color-adjust:exact/.test(css));
t("R12 the fit engine is shipped and used by preview and print", /function fitReportCards/.test(fs.readFileSync(R+"/app.js","utf8")) && /fitInPrintArea\(printArea\)/.test(fs.readFileSync(R+"/app.js","utf8")));
const appjs=fs.readFileSync(R+"/app.js","utf8");
t("R13 Settings has a Principal's Signature panel that can create the slot when it is missing", /function ensurePrincipalSlot/.test(appjs) && /uploadPrincipalSignature\(\)/.test(appjs) && /function clearSignatureImage/.test(appjs) && /function renameSignature/.test(appjs));

const layoutTemplateId=tpls[0].id;
const layoutArgs=[stu.id,stu.ca,stu.ses,stu.term,layoutTemplateId].map(JSON.stringify);
const layoutHtml=()=>run("generateReportCardHtml("+layoutArgs.join(",")+")");
run("state.reportTemplates.filter(function(t){return t.id==="+JSON.stringify(tpls[0].id)+";})[0].showSummary=false");
let customized=layoutHtml();
t("R14 report layout can hide performance summary without removing subject results",! /class="rc-summary"/.test(customized)&&/class="rc-subject-table"/.test(customized));
run("state.reportTemplates.filter(function(t){return t.id==="+JSON.stringify(tpls[0].id)+";})[0].showResults=false");
customized=layoutHtml();
t("R15 report layout can hide subject results",!/class="rc-subject-table"/.test(customized));
run("var lt=state.reportTemplates.filter(function(t){return t.id==="+JSON.stringify(tpls[0].id)+";})[0];lt.showResults=true;lt.showGradingKey=false;lt.showDomains=false;lt.showComments=false;");
customized=layoutHtml();
t("R16 grading key, skill grids and comments can be hidden independently",!/class="rc-legend"/.test(customized)&&!/class="rc-domains"/.test(customized)&&!/class="rc-comments"/.test(customized));
run("var lt=state.reportTemplates.filter(function(t){return t.id==="+JSON.stringify(tpls[0].id)+";})[0];lt.showSummary=true;lt.showResults=true;lt.showGradingKey=true;lt.showDomains=true;lt.showComments=true;");
customized=layoutHtml();
t("R17 enabling all report sections restores the complete layout",/class="rc-summary"/.test(customized)&&/class="rc-subject-table"/.test(customized)&&/class="rc-comments"/.test(customized));


const requested=run('(function(){var stu=state.students.filter(function(s){return s.name==="Grace Danladi";})[0];stu.departmentId=state.departments.filter(function(d){return d.name==="Commercial";})[0].id;var tpl=state.reportTemplates.filter(function(t){return t.sectionIds.indexOf(stu.sectionId)>-1;})[0];var full=generateReportCardHtml(stu.id,stu.classArmId,state.currentSessionId,state.currentTermId,tpl.id);tpl.showPosition=false;var hidden=generateReportCardHtml(stu.id,stu.classArmId,state.currentSessionId,state.currentTermId,tpl.id);return {full:full,hidden:hidden,ui:renderTemplatesSettings()};})()');
t("R18 report card uses the student's selected SS department",/Senior Secondary — Commercial/.test(requested.full));
t("R19 template option hides overall and subject positions",!/Position/.test(requested.hidden)&&!/<th>Position<\/th>/.test(requested.hidden));
t("R20 template settings expose the position toggle",/Show student position/.test(requested.ui));
const ordered=JSON.parse(run('JSON.stringify(sortStudentsMaleFemaleAlphabetically([{name:"Zara",gender:"Female"},{name:"Zain",gender:"Male"},{name:"Adam",gender:"Male"},{name:"Amina",gender:"Female"}]).map(function(s){return s.name;}))'));
t("R21 students are grouped male-first and alphabetically within gender",ordered.join("|")==="Adam|Zain|Amina|Zara");
const sessionsOk=run('(function(){scheduleSave=function(){};renderApp=function(){};var cur=byId(state.sessions,state.currentSessionId);toggleAcademicSession(cur.id);var protectedCurrent=cur.active;var old={id:"old",name:"Old",active:true};state.sessions.push(old);toggleAcademicSession("old");var off=!old.active;toggleAcademicSession("old");return protectedCurrent&&off&&old.active;})()');
t("R22 current session is protected; older sessions can be activated/deactivated",sessionsOk);

const existingSchool=run('(function(){var s=seedState();s.reportTemplates=s.reportTemplates.filter(function(t){return t.style.indexOf("luxury-")!==0;});var before=s.reportTemplates.length;var changed=ensureBuiltInLuxuryTemplates(s);return {changed:changed,added:s.reportTemplates.length-before,again:ensureBuiltInLuxuryTemplates(s),final:s.reportTemplates.length};})()');
t("R23 existing schools receive the ten luxury templates once without duplicates",existingSchool.changed&&existingSchool.added===10&&existingSchool.again===false&&existingSchool.final===20);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0);
