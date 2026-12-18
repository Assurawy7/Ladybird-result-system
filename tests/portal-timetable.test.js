"use strict";
const assert=require("assert");
const {createPortalService}=require("../netlify/functions/_portal-service");
const refs={students:[{id:"child-a",classArmId:"arm-a"},{id:"child-b",classArmId:"arm-b"}]};
const store={read:fn=>fn({refs:async()=>refs})};
const auth={accountId:"parent-a",studentIds:["child-a"],relationships:{"child-a":"Mother"}};
(async()=>{
 let requested=[];
 const portal=createPortalService(store,{getClassTimetable:async classArmId=>{
  requested.push(classArmId);
  return {version:{id:"published-1",title:"First Term Timetable"},slots:[{id:"slot-1",dayOfWeek:1,periodNo:1,startsAt:"08:00",endsAt:"08:40",subjectName:"Mathematics",teacherName:"Teacher A",room:"Room 2"}]};
 }});
 const own=await portal.timetable(auth,"child-a");
 assert.strictEqual(requested[0],"arm-a","server must derive the class from the linked child record");
 assert.strictEqual(own.slots.length,1);
 assert.strictEqual(own.slots[0].subjectName,"Mathematics");
 let denied=false;try{await portal.timetable(auth,"child-b");}catch(e){denied=e.status===404;}
 assert.strictEqual(denied,true,"a parent must not query a sibling or another family's unlinked child by ID");
 const noMigration=createPortalService(store,{getClassTimetable:async()=>{const e=new Error("missing timetable tables");e.code="42P01";throw e;}});
 const fallback=await noMigration.timetable(auth,"child-a");
 assert.strictEqual(fallback.version,null,"schools without migration 0009 must retain a safe empty timetable state");
 assert.deepStrictEqual(fallback.slots,[]);
 console.log("parent timetable scope tests: 4 passed, 0 failed.");
})().catch(e=>{console.error(e.stack||e);process.exit(1);});
