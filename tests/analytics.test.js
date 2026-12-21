"use strict";
const assert=require("assert"),fs=require("fs"),vm=require("vm"),path=require("path");
const state={
 currentUser:{id:"admin",role:"ADMIN"},currentSessionId:"session-1",currentTermId:"term-1",
 classArms:[{id:"c1",name:"JSS 1",active:true},{id:"c2",name:"JSS 2",active:true}],
 users:[{id:"t1",name:"Teacher One",role:"TEACHER"}],
 teacherAssignments:[{teacherId:"t1",classArmId:"c1",subjectId:"math",active:true,sessionId:"session-1",termId:"term-1"}],
 classSubjectStatus:{
  "c1::math::session-1::term-1":"SUBMITTED",
  "c1::eng::session-1::term-1":"PUBLISHED",
  "c2::math::session-1::term-1":"PENDING"
 },
 classApproval:{"c1::session-1::term-1":{status:"FORM_APPROVED"}}
};
const overview={
 c1:{students:[{},{}],classAverage:72.5,subjectStatuses:[
  {subject:{id:"math",name:"Math"},status:"SUBMITTED",complete:true,teacherId:"t1"},
  {subject:{id:"eng",name:"English"},status:"PUBLISHED",complete:true,teacherId:"t2"}]},
 c2:{students:[{}],classAverage:null,subjectStatuses:[
  {subject:{id:"math",name:"Math"},status:"PENDING",complete:false,teacherId:"t1"},
  {subject:{id:"eng",name:"English"},status:"UNASSIGNED",complete:false,teacherId:null}]}
};
const ctx={state,console,
 assertPermission:(ok,msg)=>{if(!ok)throw Error(msg);},
 isWholeSchoolRole:r=>["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR"].includes(r),
 sessionName:()=> "2026/2027",termName:()=> "First Term",
 escapeHtml:x=>String(x==null?"":x),statusLabel:x=>String(x).replace(/_/g," "),
 statCard:(label,value)=>"<article>"+label+":"+value+"</article>",
 computeClassOverview:id=>overview[id],
 subjectsForClassArm:()=>[],
 computeSubjectClassResults:()=>({rows:[]}),
 isSubjectResultComplete:()=>false
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,"../source/14-analytics-audit.js"),"utf8"),ctx);
const html=ctx.renderAnalyticsView();
assert(html.includes("Subjects fully scored:2 / 4"));
assert(html.includes("Completion rate:50%"));
assert(html.includes("Unassigned:1"));
assert(html.includes("Awaiting submission:1"));
assert(html.includes("In review:1"));
assert(html.includes("Published subjects:1"));
assert(html.includes("JSS 1")&&html.includes("JSS 2"));
assert(html.includes("Scores complete")&&html.includes("Admin review")&&html.includes("Class stage"));
assert(html.includes('role="progressbar" aria-label="Overall result completion"'),"completion visual exposes accessible progress semantics");
assert(html.includes('aria-valuenow="50"')&&html.includes("2 of 4 class-subject combinations complete"),"completion visual matches existing analytics totals");
console.log("Academic analytics tests: 11 passed.");
