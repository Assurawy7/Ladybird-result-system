"use strict";
const crypto = require("crypto");
const { hashPassword, verifyPassword, getClientIp } = require("./_auth");
const { query, withTransaction } = require("./_db");
const throttle = require("./_throttle");
const NP = require("./_notify-providers");
const cache = require("./_cache");
const out=(statusCode,obj,headers)=>({statusCode,headers:Object.assign({"Content-Type":"application/json","Cache-Control":"no-store"},headers||{}),body:JSON.stringify(obj)});
const generic={ok:true,message:"If an active account matches those details and a delivery channel is configured, reset instructions will be sent."};
const norm=v=>String(v||"").trim().toLowerCase();
const phoneSql="CASE WHEN length(regexp_replace(COALESCE(u.usr->>'phone',''),'[^0-9]','','g'))=11 AND left(regexp_replace(COALESCE(u.usr->>'phone',''),'[^0-9]','','g'),1)='0' THEN '234'||substring(regexp_replace(COALESCE(u.usr->>'phone',''),'[^0-9]','','g') from 2) ELSE regexp_replace(COALESCE(u.usr->>'phone',''),'[^0-9]','','g') END";
const inputPhoneSql="CASE WHEN length(regexp_replace($1,'[^0-9]','','g'))=11 AND left(regexp_replace($1,'[^0-9]','','g'),1)='0' THEN '234'||substring(regexp_replace($1,'[^0-9]','','g') from 2) ELSE regexp_replace($1,'[^0-9]','','g') END";
async function findUser(q,identifier){
 const r=await q("SELECT u.usr FROM school_state,jsonb_array_elements(COALESCE(school_state.state->'users','[]'::jsonb)) AS u(usr) WHERE school_state.id=1 AND (lower(COALESCE(u.usr->>'username',''))=$1 OR lower(COALESCE(u.usr->>'email',''))=$1 OR ("+phoneSql+"="+inputPhoneSql+" AND regexp_replace($1,'[^0-9]','','g')<>'')) AND COALESCE((u.usr->>'active')::boolean,FALSE) IS TRUE LIMIT 2",[identifier]);
 return r.rows.length===1?r.rows[0].usr:null;
}
function validPassword(p){return typeof p==="string"&&p.length>=8&&p.length<=100&&!/^(.)\1+$/.test(p)&&!["password","12345678","123456789","qwertyui"].includes(p.toLowerCase());}
exports.handler=async event=>{
 if(event.httpMethod!=="POST")return out(405,{ok:false,error:"Method not allowed."});
 const h=event.headers||{};if(h.origin){try{if(new URL(h.origin).host!==String(h.host||"").toLowerCase())return out(403,{ok:false,error:"Cross-site request refused."});}catch(_){return out(403,{ok:false,error:"Cross-site request refused."});}}
 let b;try{b=JSON.parse(event.body||"{}");}catch(_){return out(400,{ok:false,error:"Invalid request."});}
 if(!b||typeof b!=="object"||Array.isArray(b))return out(400,{ok:false,error:"Invalid request."});
 const ip=getClientIp(event),identifier=norm(b.identifier);if(!identifier)return out(400,{ok:false,error:"Enter your username, phone number or email."});
 if(b.action==="request"){
  try{
   await throttle.ensureTable();const wait=await throttle.lockedSeconds("staff-reset:"+identifier+"|"+ip,4);
   if(wait>0)return out(429,{ok:false,error:"Too many attempts. Please wait before trying again."},{"Retry-After":String(wait)});
   await throttle.recordFailure("staff-reset:"+identifier+"|"+ip);
  }catch(e){console.error("password reset throttle unavailable",e);}
  try{
   const user=await findUser(query,identifier);
   if(user){
    const cfg=NP.configured(),channel=user.phone&&cfg.SMS?"SMS":user.email&&cfg.EMAIL?"EMAIL":null;
    if(channel){
     const code=String(require("crypto").randomInt(100000,1000000)),codeHash=await hashPassword(code);
     const id="spr_"+crypto.randomBytes(12).toString("hex");
     await query("INSERT INTO staff_password_reset_codes(id,user_id,code_hash,expires_at) VALUES($1,$2,$3,NOW()+INTERVAL '15 minutes')",[id,user.id,codeHash]);
     try{await NP.deliver(channel,{to:channel==="SMS"?user.phone:user.email,subject:"Ladybird password reset",text:"Your Ladybird password reset code is "+code+". It expires in 15 minutes. If you did not request this, ignore this message."});}
     catch(e){await query("DELETE FROM staff_password_reset_codes WHERE id=$1",[id]);console.error("password reset delivery failed",NP.scrub(e&&e.message,process.env));}
    }
   }
  }catch(e){if(e&&e.code==="42P01")return out(503,{ok:false,error:"Password recovery is not installed on this school yet. Apply database migration 0013."});console.error("password reset request failed",e);}
  return out(200,generic);
 }
 if(b.action==="reset"){
  const code=String(b.code||"").trim(),password=String(b.newPassword||"");
  if(!/^\d{6}$/.test(code)||!validPassword(password))return out(400,{ok:false,error:"Enter the six-digit code and a new password of at least eight characters."});
  try{
   const result=await withTransaction(async c=>{
    const row=await c.query("SELECT state FROM school_state WHERE id=1 FOR UPDATE");
    if(!row.rows.length)throw Object.assign(new Error("School is not initialized."),{status:503});
    const state=row.rows[0].state||{},user=await findUser(c.query.bind(c),identifier);
    if(!user)throw Object.assign(new Error("The code is invalid or expired."),{status:400});
    const codes=await c.query("SELECT id,code_hash FROM staff_password_reset_codes WHERE user_id=$1 AND used_at IS NULL AND expires_at>NOW() AND attempts<5 ORDER BY created_at DESC LIMIT 5 FOR UPDATE",[user.id]);
    let match=null;for(const x of codes.rows){if(await verifyPassword(code,x.code_hash)){match=x;break;}}
    if(!match){await c.query("UPDATE staff_password_reset_codes SET attempts=attempts+1 WHERE user_id=$1 AND used_at IS NULL AND expires_at>NOW()",[user.id]);throw Object.assign(new Error("The code is invalid or expired."),{status:400});}
    const target=(state.users||[]).find(x=>x.id===user.id&&x.active);if(!target)throw Object.assign(new Error("The account is not active."),{status:400});
    target.passwordHash=await hashPassword(password);delete target.password;
    await c.query("UPDATE school_state SET state=$1::jsonb,revision=revision+1,updated_at=NOW(),updated_by=$2 WHERE id=1",[JSON.stringify(state),user.username||"password-reset"]);
    await c.query("UPDATE staff_password_reset_codes SET used_at=NOW() WHERE id=$1",[match.id]);
    await c.query("DELETE FROM sessions WHERE user_id=$1",[user.id]);
    await c.query("INSERT INTO audit_events(actor_id,actor_role,category,action,subject,details) VALUES($1,$2,'SECURITY','STAFF_PASSWORD_RESET',$1,$3::jsonb)",[user.id,user.role,JSON.stringify({method:"one_time_code"})]);
    return {ok:true};
   });
   cache.clear();return out(200,result);
  }catch(e){if(e&&e.code==="42P01")return out(503,{ok:false,error:"Password recovery is not installed on this school yet. Apply database migration 0013."});if(e&&e.status)return out(e.status,{ok:false,error:e.message});console.error("password reset completion failed",e);return out(500,{ok:false,error:"Could not reset the password."});}
 }
 return out(400,{ok:false,error:"Unknown action."});
};
