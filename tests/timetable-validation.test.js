"use strict";
const assert=require("assert"),path=require("path");
const root=path.join(__dirname,"../netlify/functions");
class FeesError extends Error{constructor(status,message,code){super(message);this.status=status;this.code=code;}}
const dbId=require.resolve(path.join(root,"_db.js"));
require.cache[dbId]={id:dbId,filename:dbId,loaded:true,exports:{query:async()=>({rows:[]}),withTransaction:async fn=>fn({query:async()=>({rows:[]})})}};
const feesId=require.resolve(path.join(root,"_fees-service.js"));
require.cache[feesId]={id:feesId,filename:feesId,loaded:true,exports:{FeesError}};
const service=require(path.join(root,"_timetable-service.js"));
const slot=(overrides={})=>Object.assign({day:1,period:1,start:"08:00",end:"08:40",classArmId:"c1",teacherId:"t1",room:"A1"},overrides);
assert.doesNotThrow(()=>service.validateTimetableOverlaps([slot(),slot({classArmId:"c2",teacherId:"t2",room:"A2",start:"08:40",end:"09:20",period:2})]));
for(const [name,a,b,code] of [
 ["class overlap",slot(),slot({teacherId:"t2",room:"A2"}),"TIMETABLE_TIME_OVERLAP"],
 ["teacher overlap",slot(),slot({classArmId:"c2",room:"A2"}),"TIMETABLE_TIME_OVERLAP"],
 ["room overlap",slot(),slot({classArmId:"c2",teacherId:"t2",room:"a1"}),"TIMETABLE_ROOM_OVERLAP"]
]){
 let error;try{service.validateTimetableOverlaps([a,b]);}catch(e){error=e;}
 assert.ok(error,name+" should be rejected");
 assert.strictEqual(error.status,409);
 assert.strictEqual(error.code,code);
}
assert.doesNotThrow(()=>service.validateTimetableOverlaps([slot(),slot({day:2,classArmId:"c2",teacherId:"t2"})]));
assert.doesNotThrow(()=>service.validateTimetableOverlaps([slot(),slot({classArmId:"c2",teacherId:"t2",room:"A1",start:"08:40",end:"09:20",period:2})]));
console.log("Timetable overlap validation tests: 7 passed.");