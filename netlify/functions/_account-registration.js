"use strict";
const crypto=require("crypto");
const {query,withTransaction}=require("./_db");
const {hashPassword}=require("./_auth");
const {FeesError}=require("./_fees-service");
const cache=require("./_cache");
const fail=(status,message,code)=>new FeesError(status,message,code||"BAD_INPUT");
const clean=(v,n)=>String(v==null?"":v).trim().slice(0,n);
const phoneDigits=v=>String(v||"").replace(/[^0-9]/g,"");
const emailOk=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
function admin(actor){if(!actor||!["SUPER_ADMIN","ADMIN"].includes(actor.role))throw fail(403,"Only an Administrator can review account requests.","FORBIDDEN");}
async function request(input,ip){
 const type=String(input.accountType||"").toUpperCase(),name=clean(input.fullName,100),phone=clean(input.phone,30),email=clean(input.email,120).toLowerCase();
 if(!["STAFF","PARENT"].includes(type))throw fail(400,"Choose Staff or Parent registration.");
 if(!name||(!phone&&!email))throw fail(400,"Enter your full name and at least one contact method.");
 if(phone&&phoneDigits(phone).length<10)throw fail(400,"Enter a valid phone number.");
 if(email&&!emailOk(email))throw fail(400,"Enter a valid email address.");
 const admissionNo=clean(input.admissionNo,60),childName=clean(input.childName,100),relationship=clean(input.relationship,40)||"Guardian";
 if(type==="PARENT"&&(!admissionNo||!childName))throw fail(400,"Enter your child's admission number and full name for verification.");
 const ipHash=crypto.createHash("sha256").update(String(ip||"unknown")).digest("hex");
 const count=await query("SELECT count(*)::int AS n FROM account_registration_requests WHERE request_ip_hash=$1 AND created_at>NOW()-INTERVAL '1 hour'",[ipHash]);
 if((count.rows[0]&&count.rows[0].n||0)>=5)throw fail(429,"Too many registration requests. Please try again later.","RATE_LIMITED");
 try{
  await query("INSERT INTO account_registration_requests(id,account_type,full_name,phone,email,admission_no,child_name,relationship,request_ip_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
   ["reg_"+crypto.randomBytes(12).toString("hex"),type,name,phone||null,email||null,admissionNo||null,childName||null,relationship,ipHash]);
 }catch(e){if(e&&e.code==="23505")return {ok:true,message:"If the details are eligible, the school office will contact you after reviewing the request."};throw e;}
 return {ok:true,message:"Your account request has been submitted. The school office must verify and approve it before you can sign in."};
}
async function list(actor){
 admin(actor);
 await query("UPDATE account_registration_requests SET status='PENDING',reviewed_by=NULL,reviewed_at=NULL WHERE status='PROCESSING' AND reviewed_at<NOW()-INTERVAL '10 minutes'");
 const r=await query("SELECT id,account_type,full_name,phone,email,admission_no,child_name,relationship,status,created_at FROM account_registration_requests WHERE status='PENDING' ORDER BY created_at ASC LIMIT 200");
 return {requests:r.rows.map(x=>({id:x.id,accountType:x.account_type,fullName:x.full_name,phone:x.phone,email:x.email,admissionNo:x.admission_no,childName:x.child_name,relationship:x.relationship,status:x.status,createdAt:x.created_at}))};
}
async function review(actor,input,portal){
 admin(actor);
 const id=clean(input.id,100),decision=String(input.decision||"").toUpperCase();
 if(!id||!["APPROVE","REJECT"].includes(decision))throw fail(400,"Choose a registration request and an action.");
 if(decision==="REJECT"){
  const rejected=await query("UPDATE account_registration_requests SET status='REJECTED',reviewed_by=$2,reviewed_at=NOW() WHERE id=$1 AND status='PENDING' RETURNING id",[id,actor.id]);
  if(!rejected.rows.length)throw fail(409,"This request has already been reviewed.","REQUEST_ALREADY_REVIEWED");
  return {status:"REJECTED"};
 }
 const claimed=await query("UPDATE account_registration_requests SET status='PROCESSING',reviewed_by=$2,reviewed_at=NOW() WHERE id=$1 AND status='PENDING' RETURNING *",[id,actor.id]);
 if(!claimed.rows.length)throw fail(409,"This request is already being reviewed or has been completed.","REQUEST_ALREADY_REVIEWED");
 const req=claimed.rows[0];
 try {
  if(req.account_type==="PARENT"){
   const sr=await query("SELECT state->'students' AS students FROM school_state WHERE id=1");
   const students=sr.rows[0]&&Array.isArray(sr.rows[0].students)?sr.rows[0].students:[];
   const child=students.find(s=>String(s.admissionNo||"").trim().toLowerCase()===String(req.admission_no||"").trim().toLowerCase()&&String(s.name||"").trim().toLowerCase()===String(req.child_name||"").trim().toLowerCase());
   if(!child)throw fail(422,"The child details do not match an existing student. Verify the admission number and full name before approval.","CHILD_NOT_VERIFIED");
   const created=await portal.createParent(actor,{name:req.full_name,phone:req.phone||"",email:req.email||"",relationship:req.relationship||"Guardian",studentIds:[child.id]});
   const done=await query("UPDATE account_registration_requests SET status='APPROVED',reviewed_at=NOW() WHERE id=$1 AND status='PROCESSING' AND reviewed_by=$2 RETURNING id",[id,actor.id]);
   if(!done.rows.length)throw fail(409,"The registration request changed while it was being approved.","REQUEST_ALREADY_REVIEWED");
   return {status:"APPROVED",accountType:"PARENT",name:created.account.name,username:created.username,temporaryPassword:created.temporaryPassword};
  }
 } catch(e) {
  await query("UPDATE account_registration_requests SET status='PENDING',reviewed_by=NULL,reviewed_at=NULL WHERE id=$1 AND status='PROCESSING' AND reviewed_by=$2",[id,actor.id]);
  throw e;
 }
 const temporaryPassword=crypto.randomBytes(9).toString("base64url")+"A7";
 const passwordHash=await hashPassword(temporaryPassword);
 let created;
 try { created=await withTransaction(async c=>{
  const sr=await c.query("SELECT state,revision FROM school_state WHERE id=1 FOR UPDATE");
  if(!sr.rows.length)throw fail(503,"School data is not initialized.");
  const state=sr.rows[0].state||{},users=Array.isArray(state.users)?state.users:[];
  const phone=String(req.phone||"").replace(/[^0-9]/g,"");
  if((req.email&&users.some(u=>String(u.email||"").toLowerCase()===String(req.email).toLowerCase()))||(phone&&users.some(u=>String(u.phone||"").replace(/[^0-9]/g,"")===phone)))throw fail(409,"A staff account already uses this phone or email.","DUP_ACCOUNT");
  let base=req.phone?phone:(req.email?req.email.split("@")[0]:req.full_name);
  base=String(base).toLowerCase().replace(/[^a-z0-9._-]/g,"").slice(0,30)||"teacher";
  let username=base,n=1;while(users.some(u=>String(u.username||"").toLowerCase()===username)){username=base.slice(0,25)+(++n);}
  const user={id:"user_"+crypto.randomBytes(10).toString("hex"),username,name:req.full_name,role:"TEACHER",passwordHash,phone:req.phone||"",email:req.email||"",photo:"",signature:"",active:true};
  users.push(user);state.users=users;
  await c.query("UPDATE school_state SET state=$1::jsonb,revision=revision+1,updated_at=NOW(),updated_by=$2 WHERE id=1",[JSON.stringify(state),actor.name||actor.id]);
  await c.query("INSERT INTO audit_events(actor_id,actor_role,category,action,subject,details) VALUES($1,$2,'ACCOUNTS','STAFF_REGISTRATION_APPROVED',$3,$4::jsonb)",[actor.id,actor.role,user.id,JSON.stringify({username,requestId:id})]);
  const reviewed=await c.query("UPDATE account_registration_requests SET status='APPROVED',reviewed_at=NOW() WHERE id=$1 AND status='PROCESSING' AND reviewed_by=$2 RETURNING id",[id,actor.id]);
  if(!reviewed.rows.length)throw fail(409,"The registration request changed while it was being approved.","REQUEST_ALREADY_REVIEWED");
  return {username,name:user.name};
 }); } catch(e) {
  await query("UPDATE account_registration_requests SET status='PENDING',reviewed_by=NULL,reviewed_at=NULL WHERE id=$1 AND status='PROCESSING' AND reviewed_by=$2",[id,actor.id]);
  throw e;
 }
 cache.clear();
 return {status:"APPROVED",accountType:"STAFF",name:created.name,username:created.username,temporaryPassword};
}
module.exports={request,list,review};
