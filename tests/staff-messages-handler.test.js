"use strict";
const assert=require("assert");
const Module=require("module");
const path=require("path");
const ROOT=path.join(__dirname,"..");
const state={
 users:[
  {id:"teacher-a",name:"Teacher A",username:"ta",role:"TEACHER",active:true},
  {id:"teacher-b",name:"Teacher B",username:"tb",role:"TEACHER",active:true},
  {id:"teacher-c",name:"Teacher C",username:"tc",role:"TEACHER",active:true},
  {id:"form-a",name:"Form A",username:"fa",role:"TEACHER",active:true},
  {id:"admin",name:"Admin",username:"admin",role:"ADMIN",active:true},
  {id:"principal",name:"Principal",username:"principal",role:"PRINCIPAL",active:true},
  {id:"bursar",name:"Bursar",username:"bursar",role:"ACCOUNTANT",active:true}
 ],
 teacherAssignments:[
  {teacherId:"teacher-a",classArmId:"class-a",active:true},
  {teacherId:"teacher-b",classArmId:"class-a",active:true},
  {teacherId:"teacher-c",classArmId:"class-b",active:true}
 ],
 formTeacherAssignments:[{teacherId:"form-a",classArmId:"class-a",active:true}]
};
const db={messages:[],recipients:[],deliveries:[],audits:[],async query(sql,p){
 if(sql.includes("SELECT state->'users'"))return {rows:[{users:state.users,ta:state.teacherAssignments,fta:state.formTeacherAssignments}]};
 if(sql.startsWith("SELECT m.id,m.sender_id")) {
  const rows=this.recipients.filter(r=>r.recipient_id===p[0]&&(p[1]||!r.archived_at)).map(r=>{
   const m=this.messages.find(x=>x.id===r.message_id);return Object.assign({},m,{read_at:r.read_at,archived_at:r.archived_at});
  }).filter(Boolean).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,200);
  return {rows};
 }
 if(sql.startsWith("SELECT m.id,m.subject")) {
  return {rows:this.messages.filter(m=>m.sender_id===p[0]).map(m=>Object.assign({},m,{recipients:this.recipients.filter(r=>r.message_id===m.id).length})).slice(0,100)};
 }
 if(sql.startsWith("UPDATE staff_message_recipients")) {
  const row=this.recipients.find(r=>r.message_id===p[0]&&r.recipient_id===p[1]);
  if(!row)return {rows:[]};
  if(sql.includes("read_at="))row.read_at=row.read_at||new Date().toISOString();
  else row.archived_at=row.archived_at||new Date().toISOString();
  return {rows:[{message_id:row.message_id}]};
 }
 throw new Error("Unexpected query: "+sql);
},async withTransaction(fn){
 return fn({query:async(sql,p)=>{
  if(sql.startsWith("INSERT INTO staff_messages")){this.messages.push({id:p[0],sender_id:p[1],subject:p[2],body:p[3],created_at:new Date().toISOString()});return {rows:[]};}
  if(sql.startsWith("INSERT INTO staff_message_recipients")){this.recipients.push({message_id:p[0],recipient_id:p[1],read_at:null,archived_at:null});return {rows:[]};}
  if(sql.startsWith("INSERT INTO staff_message_deliveries")){this.deliveries.push({id:p[0],message_id:p[1],recipient_id:p[2],channel:"IN_APP",status:"DELIVERED",idempotency_key:p[3]});return {rows:[]};}
  if(sql.startsWith("INSERT INTO audit_events")){this.audits.push({actor_id:p[0],action:p[2],subject:p[3]});return {rows:[]};}
  throw new Error("Unexpected transaction query: "+sql);
 }});
}};
class FeesError extends Error{constructor(status,message,code){super(message);this.status=status;this.code=code;}}
const original=Module._load;
Module._load=function(request,parent,isMain){
 const filename=parent&&parent.filename||"";
 if(request==="./_db"&&filename.endsWith("_staff-messages-service.js"))return {query:db.query.bind(db),withTransaction:db.withTransaction.bind(db)};
 if(request==="./_fees-service"&&(filename.endsWith("_staff-messages-service.js")||filename.endsWith("staff-messages.js")))return {FeesError};
 if(request==="./_auth"&&filename.endsWith("staff-messages.js"))return {getAuthedUserLight:async event=>{
  const raw=(event.headers||{}).cookie||"";
  const id=(/ladybird_session=([^;]+)/.exec(raw)||[])[1];
  const user=state.users.find(u=>u.id===id&&u.active);
  return user?{userId:user.id,user}:null;
 }};
 return original.call(this,request,parent,isMain);
};
const handler=require(path.join(ROOT,"netlify/functions/staff-messages.js")).handler;
const event=(user,method,body,query,headers)=>({httpMethod:method,headers:Object.assign({host:"school.test",origin:"https://school.test",cookie:user?"ladybird_session="+user:""},headers||{}),body:body===undefined?undefined:JSON.stringify(body),queryStringParameters:query||{}});
const json=r=>JSON.parse(r.body);
(async()=>{
 let pass=0;const test=(name,condition)=>{assert.ok(condition,name);pass++;console.log("PASS "+name);};
 try{
  test("unauthenticated inbox requests are refused",(await handler(event(null,"GET"))).statusCode===401);
  const list=json(await handler(event("teacher-a","GET",undefined,{action:"recipients"})));
  test("teacher recipient list contains only colleagues sharing an assigned class",list.recipients.map(x=>x.id).sort().join(",")==="form-a,teacher-b");
  const sent=await handler(event("teacher-a","POST",{action:"send",recipientIds:["teacher-b"],subject:"Planning",body:"Please review the lesson plan."}));
  const sentBody=json(sent);
  test("authorized same-class teacher message is delivered in-app",sent.statusCode===201&&sentBody.status==="DELIVERED"&&sentBody.recipients===1&&db.deliveries.length===1);
  const denied=await handler(event("teacher-a","POST",{action:"send",recipientIds:["teacher-c"],subject:"Private",body:"Out of scope"}));
  test("teacher cannot message staff outside assigned class scope",denied.statusCode===403&&db.messages.length===1);
  const forbiddenRead=await handler(event("teacher-c","POST",{action:"read",messageId:sentBody.messageId}));
  test("a different recipient cannot read or mutate another user's message",forbiddenRead.statusCode===404);
  const read=await handler(event("teacher-b","POST",{action:"read",messageId:sentBody.messageId}));
  test("intended recipient can mark their message as read",read.statusCode===200&&db.recipients[0].read_at!==null);
  const broadcast=await handler(event("principal","POST",{action:"send",audience:"ALL_STAFF",subject:"Staff briefing",body:"Meeting at 3pm."}));
  test("principal can send an all-staff message",broadcast.statusCode===201&&json(broadcast).recipients===6);
  const cross=await handler(event("admin","POST",{action:"send",recipientIds:["teacher-a"],subject:"Cross-site",body:"Nope."},{},{origin:"https://evil.example"}));
  test("cross-origin message writes are rejected",cross.statusCode===403);
  const long=await handler(event("admin","POST",{action:"send",recipientIds:["teacher-a"],subject:"Long",body:"x".repeat(5001)}));
  test("oversized message bodies are rejected before persistence",long.statusCode===400);
  const noRecipients=await handler(event("admin","POST",{action:"send",recipientIds:[],subject:"Empty",body:"No recipients."}));
  test("messages without recipients are rejected",noRecipients.statusCode===400);
  console.log("staff messaging handler tests: "+pass+" passed, 0 failed.");
 }finally{Module._load=original;}
})().catch(e=>{console.error(e.stack||e);process.exit(1);});
