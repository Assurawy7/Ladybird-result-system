"use strict";
const R=require("./_portal-runtime");
const Reg=require("./_account-registration");
const {getClientIp}=require("./_auth");
exports.handler=async event=>{
 if(event.httpMethod!=="POST")return R.out(405,{ok:false,error:"Method not allowed."});
 if(R.crossSite(event))return R.out(403,{ok:false,error:"Cross-site request refused."});
 const b=R.parseBody(event);if(!b)return R.out(400,{ok:false,error:"Invalid request."});
 try{return R.out(200,await Reg.request(b,getClientIp(event)));}catch(e){if(e&&e.code==="42P01")return R.out(503,{ok:false,error:"Account registration is not installed on this school yet. Apply database migration 0014."});return R.mapError(e);}
};
