"use strict";
const assert=require("assert"),fs=require("fs"),vm=require("vm"),path=require("path");
const state={
 currentUser:{id:"admin-1",name:"Admin",role:"ADMIN"},
 currentSessionId:"session-1",currentTermId:"term-1",
 classArms:[{id:"c1",name:"JSS 1",active:true,sectionId:"sec"}],
 classApproval:{"c1::session-1::term-1":{status:"IN_PROGRESS"}},
 classSubjectStatus:{},users:[{id:"admin-1",name:"School Admin"}],auditLog:[]
};
let modalHtml="";
const ctx={state,console,Date,
 assertPermission:(ok,msg)=>{if(!ok)throw Error(msg);},
 isWholeSchoolRole:r=>["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR"].includes(r),
 canPublish:()=>true,byId:(a,id)=>(a||[]).find(x=>x.id===id)||null,
 subjectsForClassArm:()=>[],classArmName:id=>id==="c1"?"JSS 1":id,
 addAudit:(s,action,details)=>s.auditLog.push({action,details}),
 toast:()=>{},scheduleSave:()=>{},renderApp:()=>{},
 statusLabel:s=>String(s||"").replace(/_/g," "),
 escapeHtml:s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"),
 openModal:(html)=>{modalHtml=html;},ICONS:()=>"",
 window:{prompt:()=>"Approved correction reason",confirm:()=>true}
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,"../source/12-approvals.js"),"utf8"),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,"../source/11-form-review.js"),"utf8"),ctx);
const key="c1::session-1::term-1";
ctx.approveClass("c1");
assert.strictEqual(state.classApproval[key].status,"FORM_APPROVED");
assert.strictEqual(state.classApproval[key].history.length,1);
assert.strictEqual(state.classApproval[key].history[0].action,"Form Teacher approval");
ctx.publishClassCore("c1");
assert.strictEqual(state.classApproval[key].status,"PUBLISHED");
assert.strictEqual(state.classApproval[key].history.length,2);
assert.strictEqual(state.classApproval[key].history[1].by,"admin-1");
ctx.reopenClass("c1");
assert.strictEqual(state.classApproval[key].status,"FORM_APPROVED");
assert.strictEqual(state.classApproval[key].history.length,3);
assert.strictEqual(state.classApproval[key].history[2].reason,"Approved correction reason");
ctx.showClassApprovalHistory("c1");
assert(modalHtml.includes("Approval History"));
assert(modalHtml.includes("Form Teacher approval"));
assert(modalHtml.includes("Results published"));
assert(modalHtml.includes("Approved correction reason"));
const legacy=ctx.legacyApprovalEvents({status:"PUBLISHED",reviewedBy:"ft-1",reviewedAt:10,publishedBy:"admin-1",publishedAt:20});
assert.deepStrictEqual(Array.from(legacy.map(x=>x.status)),["FORM_APPROVED","PUBLISHED"]);
const bounded=Array.from({length:35},(_,i)=>({action:"A"+i,status:"PUBLISHED",by:"admin-1",at:i}));
const compact=ctx.appendClassApprovalEvent({status:"PUBLISHED",history:bounded},{action:"Latest",status:"PUBLISHED",by:"admin-1",at:99});
assert.strictEqual(compact.history.length,30);
assert.strictEqual(compact.history[29].action,"Latest");
console.log("Approval history tests: 12 assertions passed.");
