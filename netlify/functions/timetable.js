"use strict";
const { getAuthedUserLight } = require("./_auth");
const { FeesError } = require("./_fees-service");
const T = require("./_timetable-service");
const out=(statusCode,obj)=>({statusCode,headers:{"Content-Type":"application/json","Cache-Control":"no-store"},body:JSON.stringify(obj)});
const crossSite=e=>{const h=e.headers||{};if(!h.origin)return false;try{return new URL(h.origin).host!==String(h.host||"").toLowerCase()}catch(_){return true}};
exports.handler=async event=>{
 try{
  const auth=await getAuthedUserLight(event);if(!auth)return out(401,{ok:false,error:"Not signed in."});
  const actor={id:auth.user.id,role:auth.user.role,name:auth.user.name||auth.user.username||""};
  if(event.httpMethod==="GET"){
   const q=event.queryStringParameters||{};
   if(q.action==="drafts")return out(200,Object.assign({ok:true},await T.listDrafts(actor)));
   if(q.action==="versions")return out(200,Object.assign({ok:true},await T.listVersions(actor)));
   if(q.action==="draft"&&q.id)return out(200,Object.assign({ok:true},await T.getDraft(actor,q.id)));
   if(q.action==="published")return out(200,Object.assign({ok:true},await T.getTimetable(actor)));
   return out(200,Object.assign({ok:true},await T.getTimetable(actor)));
  }
  if(event.httpMethod==="POST"){
   if(crossSite(event))return out(403,{ok:false,error:"Cross-site request refused."});
   let b;try{b=JSON.parse(event.body||"{}")}catch(_){return out(400,{ok:false,error:"Invalid request."})}
   if(!b||typeof b!=="object"||Array.isArray(b))return out(400,{ok:false,error:"Invalid request."});
   if(b.action==="save-draft")return out(200,Object.assign({ok:true},await T.saveDraft(actor,b)));
   if(b.action==="restore-version")return out(200,Object.assign({ok:true},await T.restoreVersion(actor,b)));
   if(b.action==="edit-published")return out(200,Object.assign({ok:true},await T.clonePublishedForEdit(actor)));
   if(b.action==="publish")return out(200,Object.assign({ok:true},await T.publish(actor,b)));
   return out(400,{ok:false,error:"Unknown action."});
  }
  return out(405,{ok:false,error:"Method not allowed."});
 }catch(e){
  if(e instanceof FeesError)return out(e.status,{ok:false,error:e.message,code:e.code});
  if(e&&e.code==="42P01")return out(503,{ok:false,error:"Timetable is not installed on this school yet.",code:"NOT_MIGRATED"});
  console.error("timetable error",e);return out(500,{ok:false,error:"Could not complete the timetable request."});
 }
};
