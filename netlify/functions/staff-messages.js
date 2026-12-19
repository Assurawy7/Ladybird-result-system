"use strict";
const { getAuthedUserLight } = require("./_auth");
const { FeesError } = require("./_fees-service");
const M = require("./_staff-messages-service");
const out=(statusCode,obj)=>({statusCode,headers:{"Content-Type":"application/json","Cache-Control":"no-store"},body:JSON.stringify(obj)});
const crossSite=e=>{const h=e.headers||{};if(!h.origin)return false;try{return new URL(h.origin).host!==String(h.host||"").toLowerCase()}catch(_){return true}};
exports.handler=async event=>{
 try{
  const auth=await getAuthedUserLight(event);if(!auth)return out(401,{ok:false,error:"Not signed in."});
  const actor={id:auth.user.id,role:auth.user.role,name:auth.user.name||auth.user.username||""};
  if(event.httpMethod==="GET"){
   const q=event.queryStringParameters||{};
   if(q.action==="recipients")return out(200,Object.assign({ok:true},await M.recipients(actor)));
   if(q.action==="channels")return out(200,Object.assign({ok:true},M.channels(actor)));
   if(q.action==="deliveries")return out(200,Object.assign({ok:true},await M.deliveries(actor,q.messageId)));
   if(q.action==="sent")return out(200,Object.assign({ok:true},await M.sent(actor)));
   return out(200,Object.assign({ok:true},await M.inbox(actor,q.archived==="1")));
  }
  if(event.httpMethod==="POST"){
   if(crossSite(event))return out(403,{ok:false,error:"Cross-site request refused."});
   let b;try{b=JSON.parse(event.body||"{}")}catch(_){return out(400,{ok:false,error:"Invalid request."})}
   if(!b||typeof b!=="object"||Array.isArray(b))return out(400,{ok:false,error:"Invalid request."});
   if(b.action==="send")return out(201,Object.assign({ok:true},await M.send(actor,b)));
   if(b.action==="retry")return out(200,Object.assign({ok:true},await M.retryDeliveries(actor,b.messageId)));
   if(b.action==="read"||b.action==="archive")return out(200,Object.assign({ok:true},await M.updateRecipient(actor,b.messageId,b.action)));
   return out(400,{ok:false,error:"Unknown action."});
  }
  return out(405,{ok:false,error:"Method not allowed."});
 }catch(e){
  if(e instanceof FeesError)return out(e.status,{ok:false,error:e.message,code:e.code});
  if(e&&e.code==="42P01")return out(503,{ok:false,error:"Staff messaging is not installed on this school yet.",code:"NOT_MIGRATED"});
  console.error("staff messages error",e);return out(500,{ok:false,error:"Could not complete the messaging request."});
 }
};
