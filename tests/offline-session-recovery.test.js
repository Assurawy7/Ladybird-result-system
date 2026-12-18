"use strict";
/* Behavioral tests for boot/session recovery and stale-login cancellation. */
const assert=require("assert"),fs=require("fs"),path=require("path"),vm=require("vm");
const source=fs.readFileSync(path.join(__dirname,"../source/02-state.js"),"utf8");
function extract(name){
 const start=source.indexOf("function "+name+"(");assert(start>=0,name+" must exist");
 const open=source.indexOf("{",start);let depth=0,quote=null,escape=false,line=false,block=false;
 for(let i=open;i<source.length;i++){const c=source[i],n=source[i+1];
  if(line){if(c==="\n")line=false;continue;}if(block){if(c==="*"&&n==="/"){block=false;i++;}continue;}
  if(quote){if(escape)escape=false;else if(c==="\\")escape=true;else if(c===quote)quote=null;continue;}
  if(c==="/"&&n==="/"){line=true;i++;continue;}if(c==="/"&&n==="*"){block=true;i++;continue;}
  if(c==="'"||c==='"'||c==="`"){quote=c;continue;}if(c==="{")depth++;else if(c==="}"&&--depth===0)return source.slice(start,i+1);
 }throw Error("Could not extract "+name);
}
function harness(overrides){
 const c=Object.assign({Promise,Object,Array,String,Number,Math,JSON,Date,Error,
 console:{error(){},warn(){}},navigator:{onLine:true},
 localStorage:{getItem(){return null;},setItem(){},removeItem(){}},
 setTimeout(){return 1;},clearTimeout(){},alert(){},toast(){},state:null,
 _lastKnownRev:-1,_firstSnapshotReceived:false,_serverBase:null,_authGeneration:0,
 _pendingSave:false,_saveInFlight:false,_editedDuringFlight:false,saveTimer:null,_retryTimer:null,
 LOCAL_STATE_CACHE_KEY:"ladybird_state_cache_v1",
 apiGetSession:()=>Promise.resolve({ok:false}),
 apiGetState:()=>Promise.resolve({ok:false,error:"offline"}),
 prefetchMedia:()=>Promise.resolve(),deltaClone:v=>JSON.parse(JSON.stringify(v)),
 rehydrateMediaFields(){},cacheStateLocally(){},startLiveSync(){},
 ladybirdNextQueuedOperation:()=>Promise.resolve(null),persistNow:()=>Promise.resolve(),
 seedState:()=>({school:{},students:[]}),
 loadCachedStateLocally:()=>({school:{name:"Ladybird",motto:"Learning with excellence"},students:[{id:"private-leak"}]})
 },overrides||{});
 vm.createContext(c);vm.runInContext(extract("loadState"),c);vm.runInContext(extract("refreshFullStateAfterLogin"),c);return c;
}
(async()=>{
 let passed=0;async function check(name,fn){await fn();passed++;console.log("PASS "+name);}
 await check("offline boot exposes only public branding and empty private collections",async()=>{
  const c=harness({navigator:{onLine:false}});await new Promise(resolve=>c.loadState(resolve));
  assert.strictEqual(c.state.view,"login");assert.strictEqual(c.state.currentUser,null);
  assert.strictEqual(c.state.school.name,"Ladybird");assert.deepStrictEqual(Array.from(c.state.students),[]);
  assert.deepStrictEqual(Array.from(c.state.scores),[]);assert.strictEqual(c.state.offlineMode,true);
 });
 await check("verified session restores school data and resumes its queued operation",async()=>{
  let replayed=0;const c=harness({
   apiGetSession:()=>Promise.resolve({ok:true,authenticated:true,user:{id:"teacher-1"}}),
   apiGetState:()=>Promise.resolve({ok:true,authenticated:true,revision:12,state:{school:{id:"school-1"},students:[{id:"student-1"}]}}),
   ladybirdNextQueuedOperation:()=>Promise.resolve({opId:"op-1",userId:"teacher-1"}),
   persistNow:()=>{replayed++;return Promise.resolve();}
  });
  await new Promise(resolve=>c.loadState(resolve));await Promise.resolve();await Promise.resolve();
  assert.strictEqual(c.state.currentUser.id,"teacher-1");assert.strictEqual(c.state.students[0].id,"student-1");
  assert.strictEqual(replayed,1);
 });
 await check("logout during media prefetch blocks stale login state restoration",async()=>{
  let finish;const c=harness({state:{currentUser:null,view:"login",viewParams:{}},
   apiGetState:()=>Promise.resolve({ok:true,revision:4,state:{school:{id:"school-1"},students:[{id:"private-student"}]}}),
   prefetchMedia:()=>new Promise(resolve=>{finish=resolve;})});
  const pending=c.refreshFullStateAfterLogin({id:"teacher-old"},0);await Promise.resolve();await Promise.resolve();
  assert.strictEqual(typeof finish,"function");c._authGeneration++;c.state={currentUser:null,view:"login",students:[]};finish();
  await assert.rejects(pending,/superseded/);assert.strictEqual(c.state.currentUser,null);
  assert.deepStrictEqual(Array.from(c.state.students),[]);assert.strictEqual(c._serverBase,null);
 });
 console.log("\n"+passed+" offline session recovery tests passed.");
})().catch(e=>{console.error(e.stack||e);process.exit(1);});
