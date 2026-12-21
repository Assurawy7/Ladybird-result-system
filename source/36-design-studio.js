/* ==========================================================================
   36 - SLICE 7: SCHOOL DESIGN STUDIO
   Safe, allow-listed school theme customization. No arbitrary CSS, HTML,
   fonts, URLs, or script injection. Changes are saved in the existing
   school profile record and remain additive to the existing app shell.
   ========================================================================== */

var LADYBIRD_DESIGN_DEFAULTS = {
  primary:"#2150BE",
  accent:"#C9A24B",
  page:"#F1F4FA",
  surface:"#FFFFFF",
  card:"#FFFFFF",
  statCard:"#F2F6FD",
  text:"#142033",
  radius:"14px",
  font:"inter"
};
var LADYBIRD_DESIGN_PRESETS = [
  {id:"classic",name:"Classic Navy & Gold",tokens:{primary:"#2150BE",accent:"#C9A24B",page:"#F1F4FA",surface:"#FFFFFF",card:"#FFFFFF",statCard:"#F2F6FD",text:"#142033",radius:"14px",font:"inter"}},
  {id:"emerald",name:"Emerald & Gold",tokens:{primary:"#176B52",accent:"#C9A24B",page:"#F3F7F4",surface:"#FFFFFF",card:"#FFFFFF",statCard:"#EAF5EF",text:"#18342B",radius:"14px",font:"lato"}},
  {id:"royal",name:"Royal Purple",tokens:{primary:"#6041A6",accent:"#D6B35F",page:"#F6F3FA",surface:"#FFFFFF",card:"#FFFFFF",statCard:"#F0EAF9",text:"#282039",radius:"14px",font:"georgia"}},
  {id:"slate",name:"Corporate Slate",tokens:{primary:"#40546B",accent:"#B18B49",page:"#F2F4F6",surface:"#FFFFFF",card:"#FFFFFF",statCard:"#E9EEF4",text:"#1F2933",radius:"10px",font:"segoe"}},
  {id:"teal",name:"Modern Teal",tokens:{primary:"#087E83",accent:"#D0A84C",page:"#F0F7F7",surface:"#FFFFFF",card:"#FFFFFF",statCard:"#E7F4F3",text:"#173638",radius:"18px",font:"nunito"}}
];
var LADYBIRD_DASHBOARD_WIDGETS={TEACHER:[{id:"workspace"},{id:"classes"},{id:"workload"}],ADMIN:[{id:"summary"},{id:"completion"},{id:"grades"}],PROPRIETOR:[{id:"students"},{id:"staff"},{id:"classes"}],ACCOUNTANT:[{id:"students"},{id:"classes"}]};
function normalizeLadybirdDashboardLayouts(input){
 input=input&&typeof input==="object"?input:{};
 var out={};Object.keys(LADYBIRD_DASHBOARD_WIDGETS).forEach(function(role){
  var source=input[role]&&typeof input[role]==="object"?input[role]:{};out[role]={};
  LADYBIRD_DASHBOARD_WIDGETS[role].forEach(function(w){out[role][w.id]=source[w.id]!==false;});
 });return out;
}
function ladybirdDashboardWidgetVisible(role,id){
 var layouts=normalizeLadybirdDashboardLayouts(state.school&&state.school.dashboardLayouts);
 return !layouts[role]||layouts[role][id]!==false;
}
function renderLadybirdDashboardDesigner(){
 var layouts=normalizeLadybirdDashboardLayouts(state.school&&state.school.dashboardLayouts);
 var roleLabels={TEACHER:"Teacher dashboard",ADMIN:"Administrator dashboard",PROPRIETOR:"Proprietor dashboard",ACCOUNTANT:"Accountant dashboard"};
 var widgetLabels={workspace:"My teaching workspace",classes:"Assigned classes",workload:"Teaching workload",summary:"Academic summary",completion:"Class result completion",grades:"Grade distribution",students:"Active students",staff:"Teaching staff"};
 return '<div class="dashboard-layout-intro"><h3>Dashboard layout</h3><p>Choose which existing dashboard sections are visible for each staff role. These settings do not change anyone\'s access permissions.</p></div>'+
 Object.keys(LADYBIRD_DASHBOARD_WIDGETS).map(function(role){
  var checks=LADYBIRD_DASHBOARD_WIDGETS[role].map(function(w){
   var label=widgetLabels[w.id]||w.id;
   var id="dashboard-widget-"+role.toLowerCase()+"-"+w.id;
   return '<label class="checkbox-row" for="'+id+'"><input id="'+id+'" type="checkbox" data-dashboard-role="'+role+'" data-dashboard-widget="'+w.id+'" '+(layouts[role][w.id]?'checked':'')+'/> <span>'+label+'</span></label>';
  }).join("");
  return '<div class="card dashboard-layout-card"><div class="card-header"><div><h4>'+roleLabels[role]+'</h4><p class="muted small">Select the sections displayed on this role\'s dashboard.</p></div></div><div class="dashboard-layout-options">'+checks+'</div></div>';
 }).join("");
}
function saveLadybirdDashboardLayouts(){
 assertPermission(state.currentUser&&(state.currentUser.role==="SUPER_ADMIN"||state.currentUser.role==="ADMIN"),"Only Admin/Super Admin can customize dashboard layouts.");
 var layouts=normalizeLadybirdDashboardLayouts(state.school&&state.school.dashboardLayouts);
 qsa("[data-dashboard-role][data-dashboard-widget]").forEach(function(input){
  var role=input.getAttribute("data-dashboard-role"),widget=input.getAttribute("data-dashboard-widget");
  if(layouts[role]&&Object.prototype.hasOwnProperty.call(layouts[role],widget))layouts[role][widget]=!!input.checked;
 });
 if(!state.school||typeof state.school!=="object")state.school={};
 state.school.dashboardLayouts=layouts;addAudit(state,"Dashboard layouts updated","Role-specific allow-listed widgets");
 scheduleSave();toast("Dashboard layouts saved.");renderApp();
}

var LADYBIRD_DESIGN_KEYS = ["primary","accent","page","surface","card","statCard","text"];
var LADYBIRD_FONT_OPTIONS = [
  {id:"inter",label:"Inter",stack:'"Inter","Segoe UI",Arial,sans-serif'},
  {id:"arial",label:"Arial",stack:'Arial,Helvetica,sans-serif'},
  {id:"segoe",label:"Segoe UI",stack:'"Segoe UI",Tahoma,sans-serif'},
  {id:"roboto",label:"Roboto",stack:'Roboto,"Segoe UI",Arial,sans-serif'},
  {id:"lato",label:"Lato",stack:'Lato,"Segoe UI",Arial,sans-serif'},
  {id:"montserrat",label:"Montserrat",stack:'Montserrat,"Segoe UI",Arial,sans-serif'},
  {id:"poppins",label:"Poppins",stack:'Poppins,"Segoe UI",Arial,sans-serif'},
  {id:"nunito",label:"Nunito",stack:'Nunito,"Segoe UI",Arial,sans-serif'},
  {id:"georgia",label:"Georgia",stack:'Georgia,"Times New Roman",serif'},
  {id:"merriweather",label:"Merriweather",stack:'Merriweather,Georgia,serif'}
];

function ladybirdHex(value, fallback){
  return /^#[0-9a-fA-F]{6}$/.test(String(value||"")) ? String(value).toUpperCase() : fallback;
}
function normalizeLadybirdDesign(input){
  input = input && typeof input==="object" ? input : {};
  var out = {};
  LADYBIRD_DESIGN_KEYS.forEach(function(k){ out[k]=ladybirdHex(input[k],LADYBIRD_DESIGN_DEFAULTS[k]); });
  out.radius = ["10px","14px","18px"].indexOf(input.radius)>-1 ? input.radius : LADYBIRD_DESIGN_DEFAULTS.radius;
  out.font = LADYBIRD_FONT_OPTIONS.some(function(f){return f.id===input.font;}) ? input.font : "inter";
  return out;
}
function applyLadybirdDesign(input){
  var t = normalizeLadybirdDesign(input);
  var root = document.documentElement;
  root.style.setProperty("--royal-600",t.primary);
  root.style.setProperty("--royal-500",t.primary);
  root.style.setProperty("--gold-500",t.accent);
  root.style.setProperty("--bg",t.page);
  root.style.setProperty("--surface",t.surface);
  root.style.setProperty("--card",t.card);
  root.style.setProperty("--stat-card",t.statCard);
  root.style.setProperty("--text",t.text);
  root.style.setProperty("--radius",t.radius);
  root.style.setProperty("--radius-lg",t.radius);
  var font=LADYBIRD_FONT_OPTIONS.filter(function(f){return f.id===t.font;})[0]||LADYBIRD_FONT_OPTIONS[0];
  root.style.setProperty("--app-font",font.stack);
  root.style.setProperty("font-family",font.stack);
}
function currentLadybirdDesign(){
  return normalizeLadybirdDesign(state.school && state.school.designTokens);
}
function renderDesignStudio(){
  assertPermission(state.currentUser && (state.currentUser.role==="SUPER_ADMIN" || state.currentUser.role==="ADMIN"),"Only Admin/Super Admin can customize school design.");
  var t=currentLadybirdDesign();
  var receipt=(typeof normalizeLadybirdReceiptDesign==="function")?normalizeLadybirdReceiptDesign(state.school&&state.school.receiptDesign):{accent:"#14213D",density:"standard",showMotto:true,showContact:true};
  var colors=LADYBIRD_DESIGN_KEYS.map(function(k){
    var labels={primary:"Primary colour",accent:"Accent colour",page:"Page background",surface:"Surface colour",card:"All card backgrounds",statCard:"Statistic card colour",text:"Text colour"};
    return '<label class="design-token-field"><span>'+labels[k]+'</span><input type="color" id="design-'+k+'" value="'+t[k]+'"/></label>';
  }).join("");
  var presets=LADYBIRD_DESIGN_PRESETS.map(function(p){return '<option value="'+p.id+'">'+p.name+'</option>';}).join("");
  return '<div class="card design-studio-card"><div class="card-header"><div><h3>School Design Studio</h3><p class="muted small">Customize the school interface using safe, approved design settings.</p></div><span class="status-badge status-active">Preview</span></div>'+
    '<div class="design-preset-row"><label class="field-label" for="design-preset">Start from a theme</label><select class="field-input" id="design-preset"><option value="">Choose a preset</option>'+presets+'</select><button class="btn btn-secondary btn-sm" onclick="loadLadybirdDesignPreset()">Apply preset</button></div>'+
    '<div class="design-token-grid">'+colors+'</div>'+
    '<div class="form-grid" style="margin-top:12px"><div><label class="field-label" for="design-radius">Corner style</label><select class="field-input" id="design-radius"><option value="10px"'+(t.radius==="10px"?" selected":"")+'>Compact</option><option value="14px"'+(t.radius==="14px"?" selected":"")+'>Standard</option><option value="18px"'+(t.radius==="18px"?" selected":"")+'>Rounded</option></select></div><div><label class="field-label" for="design-font">Font family (10 choices)</label><select class="field-input" id="design-font">'+LADYBIRD_FONT_OPTIONS.map(function(f){return '<option value="'+f.id+'"'+(t.font===f.id?" selected":"")+'>'+f.label+'</option>';}).join("")+'</select></div></div>'+
    '<div class="card design-receipt-settings"><div class="card-header"><div><h4>Receipt appearance</h4><p class="muted small">Control the official payment receipt layout.</p></div></div><div class="form-grid"><div><label class="field-label" for="design-receipt-accent">Receipt accent</label><input class="field-input" type="color" id="design-receipt-accent" value="'+receipt.accent+'"/></div><div><label class="field-label" for="design-receipt-density">Receipt spacing</label><select class="field-input" id="design-receipt-density"><option value="standard"'+(receipt.density==="standard"?" selected":"")+' >Standard</option><option value="compact"'+(receipt.density==="compact"?" selected":"")+' >Compact</option></select></div></div><div class="form-grid"><label><input type="checkbox" id="design-receipt-motto"'+(receipt.showMotto?" checked":"")+'/> Show school motto</label><label><input type="checkbox" id="design-receipt-contact"'+(receipt.showContact?" checked":"")+'/> Show school contact details</label></div></div>'+
    '<div class="design-live-preview" id="design-live-preview"><strong>School preview</strong><span>Dashboard cards and report interfaces use your selected colours.</span><button type="button" class="btn btn-sm" tabindex="-1">Sample action</button></div>'+renderLadybirdDashboardDesigner()+'<button class="btn btn-secondary" onclick="saveLadybirdDashboardLayouts()">Save dashboard layouts</button>'+
    '<div class="card-footer design-actions"><button class="btn btn-secondary" onclick="previewLadybirdDesign()">Preview changes</button><button class="btn btn-primary" onclick="saveLadybirdDesign()">Save school design</button><button class="btn btn-ghost" onclick="resetLadybirdDesign()">Reset defaults</button></div>'+
    '<p class="muted small">Safety: this studio accepts only validated colour values and fixed typography/radius choices. Custom CSS, HTML, remote fonts and scripts are not supported.</p></div>';
}
function readLadybirdDesignForm(){
  var raw={};
  LADYBIRD_DESIGN_KEYS.forEach(function(k){var e=el("design-"+k);raw[k]=e?e.value:LADYBIRD_DESIGN_DEFAULTS[k];});
  raw.radius=el("design-radius")?el("design-radius").value:LADYBIRD_DESIGN_DEFAULTS.radius;
  raw.font=el("design-font")?el("design-font").value:LADYBIRD_DESIGN_DEFAULTS.font;
  return normalizeLadybirdDesign(raw);
}
function readLadybirdReceiptDesignForm(){
  var current=(typeof normalizeLadybirdReceiptDesign==="function")?normalizeLadybirdReceiptDesign(state.school&&state.school.receiptDesign):{accent:"#14213D",density:"standard",showMotto:true,showContact:true};
  return (typeof normalizeLadybirdReceiptDesign==="function")?normalizeLadybirdReceiptDesign({
    accent:el("design-receipt-accent")?el("design-receipt-accent").value:current.accent,
    density:el("design-receipt-density")?el("design-receipt-density").value:current.density,
    showMotto:el("design-receipt-motto")?el("design-receipt-motto").checked:current.showMotto,
    showContact:el("design-receipt-contact")?el("design-receipt-contact").checked:current.showContact
  }):current;
}
function previewLadybirdDesign(){
  var t=readLadybirdDesignForm();
  applyLadybirdDesign(t);
  var p=el("design-live-preview");
  if(p){p.style.background=t.surface;p.style.color=t.text;p.style.borderColor=t.accent;p.querySelector("button").style.background=t.primary;p.querySelector("button").style.color="#FFFFFF";}
  toast("Design preview applied on this device. Save to keep it for the school.");
}
function loadLadybirdDesignPreset(){
  var id=el("design-preset").value;
  var preset=LADYBIRD_DESIGN_PRESETS.filter(function(p){return p.id===id;})[0];
  if(!preset){toast("Choose a design preset first.","error");return;}
  var t=normalizeLadybirdDesign(preset.tokens);
  LADYBIRD_DESIGN_KEYS.forEach(function(k){el("design-"+k).value=t[k];});
  el("design-radius").value=t.radius;el("design-font").value=t.font;
  previewLadybirdDesign();
}
function saveLadybirdDesign(){
  assertPermission(state.currentUser && (state.currentUser.role==="SUPER_ADMIN" || state.currentUser.role==="ADMIN"),"Only Admin/Super Admin can customize school design.");
  var t=readLadybirdDesignForm();
  if(!state.school || typeof state.school!=="object") state.school={};
  state.school.designTokens=t;
  state.school.receiptDesign=readLadybirdReceiptDesignForm();
  applyLadybirdDesign(t);
  addAudit(state,"School design updated","Allow-listed design tokens");
  scheduleSave();
  toast("School design saved.");
}
function resetLadybirdDesign(){
  var t=normalizeLadybirdDesign(LADYBIRD_DESIGN_DEFAULTS);
  LADYBIRD_DESIGN_KEYS.forEach(function(k){var e=el("design-"+k);if(e)e.value=t[k];});
  if(el("design-radius"))el("design-radius").value=t.radius;
  if(el("design-font"))el("design-font").value=t.font;
  if(el("design-receipt-accent"))el("design-receipt-accent").value="#14213D";
  if(el("design-receipt-density"))el("design-receipt-density").value="standard";
  if(el("design-receipt-motto"))el("design-receipt-motto").checked=true;
  if(el("design-receipt-contact"))el("design-receipt-contact").checked=true;
  state.school.receiptDesign={accent:"#14213D",density:"standard",showMotto:true,showContact:true};
  applyLadybirdDesign(t);
  toast("Default design preview restored. Save to make it the school design.");
}
