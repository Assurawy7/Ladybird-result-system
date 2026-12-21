/* Subject assignment period, grouping, copy-forward and Android Back regression tests. */
const fs=require("fs"),vm=require("vm"),path=require("path");
const R=path.join(__dirname,"..");
let pass=0,fail=0;
const t=(name,ok)=>{if(ok)pass++;else fail++;console.log((ok?"PASS ":"FAIL ")+name);};
const listeners={},historyCalls=[];
const ctx={
  console,Date,JSON,Promise,Object,Array,Math,Set,String,Number,Error,RegExp,parseInt,parseFloat,isNaN,
  document:{readyState:"loading",getElementById:()=>null,querySelectorAll:()=>[],addEventListener(){},createElement:()=>({style:{}}),body:{appendChild(){}}},
  localStorage:{setItem(){},getItem(){return null;},removeItem(){}},
  navigator:{onLine:true},
  window:{addEventListener:(name,fn)=>{listeners[name]=fn;},scrollTo(){},confirm:()=>true,history:{
    replaceState:(s)=>historyCalls.push({type:"replace",state:s}),
    pushState:(s)=>historyCalls.push({type:"push",state:s})
  }},
  setTimeout:()=>0,clearTimeout(){},setInterval:()=>1,clearInterval(){},fetch:()=>Promise.reject(new Error("offline"))
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(R+"/app.js","utf8"),ctx);
const run=(s)=>vm.runInContext(s,ctx);
run(`
state={
  currentUser:{id:"admin",name:"Admin",role:"ADMIN"},view:"dashboard",viewParams:{},
  currentSessionId:"s1",currentTermId:"t2",
  sessions:[{id:"s1",name:"2025/2026"}],
  terms:[{id:"t1",sessionId:"s1",name:"First Term"},{id:"t2",sessionId:"s1",name:"Second Term"}],
  sections:[{id:"pri",name:"Primary"},{id:"jss",name:"Junior Secondary"}],
  departments:[{id:"science",name:"Science",sectionId:"jss",active:true},{id:"commercial",name:"Commercial",sectionId:"jss",active:true}],
  subjects:[
    {id:"eng",name:"English",active:true,sectionIds:["pri","jss"],departmentIds:[]},
    {id:"math",name:"Mathematics",active:true,sectionIds:["pri"],departmentIds:[]},
    {id:"bio",name:"Biology",active:true,sectionIds:["jss"],departmentIds:["science"]}
  ],
  classArms:[{id:"c1",name:"Primary 1",sectionId:"pri",active:true},{id:"ss2",name:"SS2",sectionId:"jss",departmentId:"commercial",active:true}],
  users:[{id:"admin",name:"Admin",role:"ADMIN",active:true},{id:"tea1",name:"Teacher One",role:"TEACHER",active:true}],
  teacherAssignments:[
    {id:"a1",teacherId:"tea1",subjectId:"eng",classArmId:"c1",sessionId:"s1",termId:"t1",active:true},
    {id:"a2",teacherId:"tea1",subjectId:"math",classArmId:"c1",sessionId:"s1",termId:"t1",active:true}
  ],
  formTeacherAssignments:[],scores:[],subjectProgress:{},classSubjectStatus:{},auditLog:[]
};
renderApp=function(){};
scheduleSave=function(){};
addAudit=function(){};
toast=function(){};
`);
let html=run('renderSubjectAssignments()');
t("subject picker repeats a multi-section subject under each applicable section",(html.match(/class="sa-subject-check" value="eng"/g)||[]).length===2);
run('state.viewParams={assignmentSessionId:"s1",assignmentTermId:"t1"}');
html=run('renderSubjectAssignments()');
t("teacher assignment list groups multiple subjects under one teacher card",(html.match(/sa-teacher-assignment-card/g)||[]).length===1 && /2 assignment\(s\)/.test(html));
t("teacher summary opens a separate assignment detail view",/openSubjectTeacherAssignments\('tea1','s1','t1'\)/.test(html));
run('state.viewParams={assignmentSessionId:"s1",assignmentTermId:"t1"}');
html=run('renderSubjectAssignments()');
t("switching back to a previous term displays that term's assignments",/Teacher One/.test(html) && html.indexOf("2 assignment(s)")>-1);
run('state.viewParams={assignmentSessionId:"s1",assignmentTermId:"t2"}');
run('copyPreviousTermAssignments()');
let targetCount=run('state.teacherAssignments.filter(function(a){return a.sessionId==="s1"&&a.termId==="t2"&&a.active!==false;}).length');
t("one-button copy creates the previous term's active assignments for the current term",targetCount===2);
run('copyPreviousTermAssignments()');
targetCount=run('state.teacherAssignments.filter(function(a){return a.sessionId==="s1"&&a.termId==="t2"&&a.active!==false;}).length');
t("copy-forward skips duplicates when pressed again",targetCount===2);
run('state.teacherAssignments.push({id:"bio-prev",teacherId:"tea1",subjectId:"bio",classArmId:"ss2",sessionId:"s1",termId:"t1",active:true})');
run('state.viewParams={assignmentSessionId:"s1",assignmentTermId:"t2"}');
run('copyPreviousTermAssignments()');
t("copy-forward preserves department-specific subjects for mixed classes",run('state.teacherAssignments.some(function(a){return a.subjectId==="bio"&&a.classArmId==="ss2"&&a.termId==="t2"&&a.active!==false;})'));
t("copy-forward explains each category of invalid assignment",/Invalid: .*teacher, .*subject, .*class, .*section mismatch/.test(fs.readFileSync(R+"/source/09-teachers.js","utf8")));
run('initLadybirdBackNavigation(); goto("teachers",{tab:"subject-assign"});');
t("in-app navigation adds a browser history entry",historyCalls.filter(x=>x.type==="push").length>=2);
listeners.popstate();
t("Android/browser Back returns to the previous Ladybird screen",run('state.view')==="dashboard");
const before=historyCalls.filter(x=>x.type==="push").length;
listeners.popstate();
t("Back at the root is trapped inside the app instead of exiting",historyCalls.filter(x=>x.type==="push").length===before+1);
console.log("\\n"+pass+" passed, "+fail+" failed");
process.exit(fail?1:0);
