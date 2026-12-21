"use strict";
const crypto=require("crypto");
const {query,withTransaction}=require("./_db");
const {FeesError}=require("./_fees-service");
const MANAGERS=["SUPER_ADMIN","ADMIN"];
const HEX=/^#[0-9a-fA-F]{6}$/;
const bad=()=>new FeesError(400,"The design settings contain unsupported values.","BAD_DESIGN");
const forbidden=()=>new FeesError(403,"Only Admin or Super Admin can manage school designs.","FORBIDDEN");
function normalizeConfig(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw bad();
 const t=input.designTokens||{},r=input.receiptDesign||{},d=input.dashboardLayouts||{};
 const keys=["primary","accent","page","surface","card","statCard","text"];
 const defaults={primary:"#2150BE",accent:"#C9A24B",page:"#F1F4FA",surface:"#FFFFFF",card:"#FFFFFF",statCard:"#F2F6FD",text:"#142033"};
 const tokens={};
 for(const k of keys){const v=t[k]===undefined?defaults[k]:t[k];if(typeof v!=="string"||!HEX.test(v))throw bad();tokens[k]=v.toUpperCase();}
 const radius=["10px","14px","18px"].includes(t.radius)?t.radius:"14px";
 const fonts=["inter","arial","segoe","roboto","lato","montserrat","poppins","nunito","georgia","merriweather"];
 const font=fonts.includes(t.font)?t.font:"inter";
 const accent=r.accent===undefined?"#2150BE":r.accent;
 if(typeof accent!=="string"||!HEX.test(accent))throw bad();
 const receipt={accent:accent.toUpperCase(),density:r.density==="compact"?"compact":"standard",showMotto:r.showMotto!==false,showContact:r.showContact!==false};
 const allowed={TEACHER:["workspace","classes","workload"],ADMIN:["summary","completion","grades"],PROPRIETOR:["students","staff","classes"],ACCOUNTANT:["students","classes"]};
 const layouts={};
 for(const role of Object.keys(allowed)){layouts[role]={};for(const id of allowed[role])layouts[role][id]=!(d[role]&&d[role][id]===false);}
 return {designTokens:Object.assign(tokens,{radius,font}),receiptDesign:receipt,dashboardLayouts:layouts};
}
function manager(actor){if(!actor||!MANAGERS.includes(actor.role))throw forbidden();}
async function insertVersion(c,actor,config,label){
 await c.query("SELECT pg_advisory_xact_lock(hashtext('ladybird-school-design-version'))");
 const n=await c.query("SELECT COALESCE(MAX(version_number),0)+1 AS next FROM school_design_versions");
 const id="sdv_"+crypto.randomBytes(12).toString("hex");
 const version=Number(n.rows[0].next);
 await c.query("INSERT INTO school_design_versions(id,version_number,created_by,label,config) VALUES($1,$2,$3,$4,$5::jsonb)",[id,version,actor.id,String(label||"School design").trim().slice(0,120)||"School design",JSON.stringify(config)]);
 await c.query("INSERT INTO school_design_publication(singleton_id,version_id,published_at) VALUES(1,$1,NOW()) ON CONFLICT(singleton_id) DO UPDATE SET version_id=EXCLUDED.version_id,published_at=EXCLUDED.published_at",[id]);
 await c.query("INSERT INTO audit_events(actor_id,actor_role,category,action,subject,details) VALUES($1,$2,'DESIGN_STUDIO','PUBLISHED',$3,$4::jsonb)",[actor.id,actor.role,id,JSON.stringify({version})]);
 return {id,version,label:label||"School design",config};
}
async function publish(actor,input){
 manager(actor);const config=normalizeConfig(input.config);
 return withTransaction(c=>insertVersion(c,actor,config,input.label));
}
async function restore(actor,versionId){
 manager(actor);const id=String(versionId||"").slice(0,100);
 if(!/^sdv_[a-f0-9]{24}$/.test(id))throw bad();
 return withTransaction(async c=>{
  const r=await c.query("SELECT config,version_number FROM school_design_versions WHERE id=$1",[id]);
  if(!r.rows.length)throw new FeesError(404,"Design version not found.","NOT_FOUND");
  return insertVersion(c,actor,normalizeConfig(r.rows[0].config),"Restored from version "+r.rows[0].version_number);
 });
}
async function history(actor){
 manager(actor);
 const r=await query("SELECT v.id,v.version_number,v.label,v.created_at,v.created_by,(p.version_id=v.id) AS published FROM school_design_versions v LEFT JOIN school_design_publication p ON p.singleton_id=1 ORDER BY v.version_number DESC LIMIT 50");
 return {versions:r.rows};
}
async function current(actor){
 manager(actor);
 const r=await query("SELECT v.id,v.version_number,v.config,v.published_at FROM school_design_publication p JOIN school_design_versions v ON v.id=p.version_id WHERE p.singleton_id=1");
 return {current:r.rows[0]||null};
}
module.exports={normalizeConfig,publish,restore,history,current};
