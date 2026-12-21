"use strict";
const assert=require("assert"),fs=require("fs"),vm=require("vm"),path=require("path");
const store={};
const state={currentUser:{id:"teacher-1"},school:{id:"school-a"},currentSessionId:"session-a",currentTermId:"term-1",students:[{id:"stu-1",classArmId:"jss1"}],scores:[
 {id:"r1",studentId:"stu-1",subjectId:"math",classArmId:"jss1",sessionId:"session-a",termId:"term-1",components:{ca:5},updatedAt:100}
]};
const ctx={state,console,encodeURIComponent,byId:(items,id)=>(items||[]).find(x=>x.id===id)||null,localStorage:{
 getItem:k=>Object.prototype.hasOwnProperty.call(store,k)?store[k]:null,
 setItem:(k,v)=>{store[k]=v;}
},getScoreRecord:(sid,su,ca,se,te)=>state.scores.find(r=>r.studentId===sid&&r.subjectId===su&&r.classArmId===ca&&r.sessionId===se&&r.termId===te)||null,
 ensureScoreRecord:(sid,su,ca,se,te)=>{let r={id:"new-"+sid,studentId:sid,subjectId:su,classArmId:ca,sessionId:se,termId:te,components:{},updatedAt:0};state.scores.push(r);return r;}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,"../source/10-score-entry.js"),"utf8"),ctx);
const rec=state.scores[0];
rec.components.ca=15;rec.components.exam=60;rec.updatedAt=200;
assert.strictEqual(ctx.persistScoreDraft(rec),true);
const scopedKey=ctx.scoreDraftStorageKey();
assert(scopedKey.includes("school-a")&&scopedKey.includes("teacher-1"));
rec.components.ca=5;rec.components.exam=undefined;rec.updatedAt=100;
assert.strictEqual(ctx.restoreScoreDrafts("math","jss1","session-a","term-1",state.students),1);
assert.strictEqual(rec.components.ca,15);
assert.strictEqual(rec.components.exam,60);
assert.strictEqual(ctx.restoreScoreDrafts("math","jss1","session-a","term-1"),0);
assert.strictEqual(JSON.parse(store[scopedKey])[Object.keys(JSON.parse(store[scopedKey]))[0]],undefined);
const before=ctx.scoreDraftStorageKey();
state.currentUser={id:"teacher-2"};
assert.notStrictEqual(ctx.scoreDraftStorageKey(),before);
state.currentUser={id:"teacher-1"};
state.school={id:"school-b"};
assert.notStrictEqual(ctx.scoreDraftStorageKey(),before);
state.school={id:"school-a"};
const stale={sessionId:"session-a",termId:"term-1",classArmId:"jss1",subjectId:"math",studentId:"stu-1",components:{ca:2},updatedAt:50};
store[scopedKey]=JSON.stringify({"session-a::term-1::jss1::math::stu-1":stale});
assert.strictEqual(ctx.restoreScoreDrafts("math","jss1","session-a","term-1"),0);
assert.strictEqual(JSON.parse(store[scopedKey])["session-a::term-1::jss1::math::stu-1"],undefined);

const orphan={sessionId:"session-a",termId:"term-1",classArmId:"jss1",subjectId:"math",studentId:"deleted-student",components:{ca:19},updatedAt:300};
store[scopedKey]=JSON.stringify({"session-a::term-1::jss1::math::deleted-student":orphan});
const beforeOrphan=state.scores.length;
assert.strictEqual(ctx.restoreScoreDrafts("math","jss1","session-a","term-1",state.students),0);
assert.strictEqual(state.scores.length,beforeOrphan);
assert.strictEqual(JSON.parse(store[scopedKey])["session-a::term-1::jss1::math::deleted-student"],undefined);

console.log("Score draft recovery regression checks passed.");
