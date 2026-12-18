/* Slice 7: versioned Design Studio history and restore UI. Loaded after 36-design-studio.js. */
async function publishCurrentLadybirdDesignVersion(label){
 var config={designTokens:normalizeLadybirdDesign(state.school&&state.school.designTokens),receiptDesign:normalizeLadybirdReceiptDesign(state.school&&state.school.receiptDesign),dashboardLayouts:normalizeLadybirdDashboardLayouts(state.school&&state.school.dashboardLayouts)};
 var response=await fetch("/.netlify/functions/design-studio",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({action:"publish",label:label||"School design",config:config})});
 var data=await response.json().catch(function(){return {};});
 if(!response.ok||!data.ok)throw new Error(data.error||"Could not publish design version.");
 state.school.designTokens=data.config.designTokens;state.school.receiptDesign=data.config.receiptDesign;state.school.dashboardLayouts=data.config.dashboardLayouts;
 state.school.designVersion={id:data.id,version:data.version,label:data.label};scheduleSave();return data;
}
async function loadLadybirdDesignHistory(){
 var box=el("design-version-history");if(!box)return;box.textContent="Loading…";
 try{
  var response=await fetch("/.netlify/functions/design-studio?action=history",{credentials:"same-origin"});var data=await response.json();
  if(!response.ok||!data.ok)throw new Error(data.error||"History unavailable.");
  box.textContent="";
  if(!data.versions.length){box.textContent="No published versions yet.";return;}
  data.versions.forEach(function(v){
   var row=document.createElement("div");row.style.cssText="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid var(--border,#ddd)";
   var label=document.createElement("span");label.textContent="Version "+v.version_number+" · "+v.label+(v.published?" · Current":"");
   var button=document.createElement("button");button.type="button";button.className="btn btn-secondary btn-sm";button.textContent="Restore";button.disabled=!!v.published;
   button.addEventListener("click",function(){restoreLadybirdDesignVersion(v.id);});row.appendChild(label);row.appendChild(button);box.appendChild(row);
  });
 }catch(e){box.textContent=e.message||"Could not load history.";}
}
async function restoreLadybirdDesignVersion(versionId){
 if(!confirm("Restore this design as a new published version?"))return;
 try{
  var response=await fetch("/.netlify/functions/design-studio",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({action:"restore",versionId:versionId})});
  var data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"Restore failed.");
  state.school.designTokens=data.config.designTokens;state.school.receiptDesign=data.config.receiptDesign;state.school.dashboardLayouts=data.config.dashboardLayouts;
  state.school.designVersion={id:data.id,version:data.version,label:data.label};applyLadybirdDesign(data.config.designTokens);scheduleSave();toast("Design restored as version "+data.version+".");renderApp();
 }catch(e){toast(e.message||"Could not restore design.","error");}
}
var _ladybirdRenderDesignStudio=renderDesignStudio;
renderDesignStudio=function(){
 return _ladybirdRenderDesignStudio()+'<div class="card"><div class="card-header"><h4>Published design history</h4><button class="btn btn-secondary btn-sm" type="button" onclick="loadLadybirdDesignHistory()">View versions</button></div><div id="design-version-history" class="stack-list"></div></div>';
};
var _ladybirdSaveDesign=saveLadybirdDesign;
saveLadybirdDesign=async function(){
 _ladybirdSaveDesign();
 try{var v=await publishCurrentLadybirdDesignVersion("School design update");toast("Published design version "+v.version+".");}
 catch(e){toast(e.message||"Design saved, but version history could not be updated.","error");}
};
var _ladybirdSaveReceiptDesign=saveLadybirdReceiptDesign;
saveLadybirdReceiptDesign=async function(){
 _ladybirdSaveReceiptDesign();
 try{var v=await publishCurrentLadybirdDesignVersion("Receipt layout update");toast("Published design version "+v.version+".");}
 catch(e){toast(e.message||"Receipt saved, but version history could not be updated.","error");}
};
var _ladybirdSaveDashboardLayouts=saveLadybirdDashboardLayouts;
saveLadybirdDashboardLayouts=async function(){
 _ladybirdSaveDashboardLayouts();
 try{var v=await publishCurrentLadybirdDesignVersion("Dashboard layout update");toast("Published design version "+v.version+".");}
 catch(e){toast(e.message||"Dashboard saved, but version history could not be updated.","error");}
};
