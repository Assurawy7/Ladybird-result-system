"use strict";
const assert=require("assert");
const fs=require("fs");
const vm=require("vm");
const source=fs.readFileSync(require("path").join(__dirname,"../source/02a-offline-queue.js"),"utf8");
let resolveOld, rejectOld;
const chip={textContent:"",style:{},title:"",attrs:{},classList:{toggle(){}},setAttribute(k,v){this.attrs[k]=v;}};
const context={
  state:{currentUser:{id:"user-a"},school:{id:"school-1}},
  document:{getElementById:id=>id==="sync-status-chip"?chip:null},
  Promise,Date,Math,Number,String,Object,Array,JSON,Set,console
};
vm.createContext(context);
vm.runInContext(source,context);
// Replace the implementation AFTER evaluating the source: the source declares
// its own ladybirdGetSyncStatus function, which otherwise shadows the test stub.
context.ladybirdGetSyncStatus=()=>new Promise((resolve,reject)=>{resolveOld=resolve;rejectOld=reject;});
(async()=>{
  context.ladybirdRefreshSyncStatus();
  assert.strictEqual(chip.textContent,"Checking sync…");
  context.state.currentUser={id:"user-b"};
  chip.textContent="Account B status";
  assert.strictEqual(typeof resolveOld,"function","first account read should be pending");
  resolveOld({pending:4,failed:1});
  await Promise.resolve(); await Promise.resolve();
  assert.strictEqual(chip.textContent,"Account B status","old account response must not overwrite the new account indicator");
  context.ladybirdRefreshSyncStatus();
  context.state.currentUser={id:"user-c"};
  chip.textContent="Account C status";
  assert.strictEqual(typeof rejectOld,"function","second account read should be pending");
  rejectOld(new Error("old account read failed"));
  await Promise.resolve(); await Promise.resolve();
  assert.strictEqual(chip.textContent,"Account C status","old account failure must not overwrite the new account indicator");
  console.log("offline sync status identity isolation: 2 passed, 0 failed.");
})().catch(error=>{console.error(error);process.exit(1);});
