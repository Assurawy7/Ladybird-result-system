/* Slice 6 — scoped internal staff messaging. External channels remain
   unavailable until a provider adapter and credentials are configured. */
var _staffMsgState={loaded:false,loading:false,messages:[],recipients:[],sent:[],userId:null,requestId:0,error:null};
function renderStaffMessagesView(){
  var uid=state.currentUser&&state.currentUser.id;
  if(_staffMsgState.userId!==uid){_staffMsgState={loaded:false,loading:false,messages:[],recipients:[],sent:[],userId:uid,requestId:_staffMsgState.requestId+1,error:null};}
  if(!_staffMsgState.loaded&&!_staffMsgState.loading)loadStaffMessages();
  var user=state.currentUser||{}, all=["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR"].indexOf(user.role)>-1;
  var options=_staffMsgState.recipients.map(function(r){return '<option value="'+escapeHtml(r.id)+'">'+escapeHtml(r.name)+' — '+escapeHtml(r.role.replace(/_/g," "))+'</option>';}).join("");
  var messages=_staffMsgState.messages.map(function(m){
    var date=m.createdAt?new Date(m.createdAt).toLocaleString():"";
    return '<article class="card"><div class="card-header"><div><h3>'+escapeHtml(m.subject)+'</h3><p class="muted">From '+escapeHtml(m.senderName)+' · '+escapeHtml(date)+'</p></div><span class="status-badge '+(m.readAt?'status-active':'status-pending')+'">'+(m.readAt?'Read':'New')+'</span></div><p>'+escapeHtml(m.body).replace(/\n/g,"<br>")+'</p><div class="form-actions">'+(!m.readAt?'<button class="btn btn-secondary btn-sm" onclick="staffMessageAction(\''+m.id+'\',\'read\')">Mark read</button>':'')+'<button class="btn btn-ghost btn-sm" onclick="staffMessageAction(\''+m.id+'\',\'archive\')">Archive</button></div></article>';
  }).join("");
  if(_staffMsgState.error)return '<div class="page-header"><h2>Staff Messages</h2><p>Private internal staff communication.</p></div><div class="card"><div class="empty-state"><h3>Messaging is unavailable</h3><p>'+escapeHtml(_staffMsgState.error)+'</p><button class="btn btn-secondary" onclick="loadStaffMessages()">Try again</button></div></div>';
  return '<div class="page-header"><h2>Staff Messages</h2><p>Private internal messages between authorized school staff. External SMS, email and WhatsApp delivery are not enabled yet.</p></div>'+
    '<div class="card"><div class="card-header"><h3>Compose message</h3><span class="muted">In-app delivery</span></div>'+
    (all?'<label class="form-check"><input type="checkbox" id="sm-all-staff" onchange="toggleStaffMessageAudience(this.checked)"> Send to all active staff</label>':'')+
    '<label>Recipients<select id="sm-recipients" class="form-control" multiple size="5">'+options+'</select></label>'+
    '<label>Subject<input id="sm-subject" class="form-control" maxlength="160" placeholder="Message subject"></label>'+
    '<label>Message<textarea id="sm-body" class="form-control" rows="5" maxlength="5000" placeholder="Write your message…"></textarea></label>'+
    '<div class="form-actions"><button class="btn btn-primary" onclick="sendStaffMessage()">Send message</button><button class="btn btn-secondary" onclick="loadStaffMessages()">Refresh inbox</button></div></div>'+
    '<div class="card"><div class="card-header"><h3>Inbox</h3><span class="muted">'+_staffMsgState.messages.length+' messages</span></div>'+
    (messages||'<div class="empty-state"><h3>No messages yet</h3><p>Messages sent to you will appear here.</p></div>')+'</div>';
}
function toggleStaffMessageAudience(all){var select=document.getElementById("sm-recipients");if(select)select.disabled=!!all;}
function loadStaffMessages(){
  var uid=state.currentUser&&state.currentUser.id, requestId=++_staffMsgState.requestId;
  _staffMsgState.userId=uid;_staffMsgState.loading=true;_staffMsgState.error=null;_staffMsgState.loaded=false;
  Promise.all([
    fetch("/.netlify/functions/staff-messages",{credentials:"same-origin"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load inbox.");return j;});}),
    fetch("/.netlify/functions/staff-messages?action=recipients",{credentials:"same-origin"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load staff recipients.");return j;});})
  ]).then(function(results){if(requestId===_staffMsgState.requestId&&state.currentUser&&state.currentUser.id===uid){_staffMsgState.messages=results[0].messages||[];_staffMsgState.recipients=results[1].recipients||[];_staffMsgState.loaded=true;}})
  .catch(function(e){if(requestId===_staffMsgState.requestId){_staffMsgState.error=e.message||"Could not load staff messages.";_staffMsgState.loaded=true;toast(_staffMsgState.error,"error");}})
  .finally(function(){if(requestId===_staffMsgState.requestId){_staffMsgState.loading=false;if(state&&state.view==="staff-messages"&&state.currentUser&&state.currentUser.id===uid)renderApp();}});
}
function sendStaffMessage(){
  var subject=(document.getElementById("sm-subject")||{}).value||"", body=(document.getElementById("sm-body")||{}).value||"";
  var all=!!((document.getElementById("sm-all-staff")||{}).checked), select=document.getElementById("sm-recipients");
  var recipientIds=select?Array.prototype.filter.call(select.options,function(o){return o.selected;}).map(function(o){return o.value;}):[];
  if(!all&&!recipientIds.length){toast("Select at least one staff recipient.","warn");return;}
  fetch("/.netlify/functions/staff-messages",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"send",audience:all?"ALL_STAFF":undefined,recipientIds:recipientIds,subject:subject,body:body})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not send message.");return j;});})
  .then(function(j){toast("Message delivered in-app to "+j.recipients+" staff member(s).");_staffMsgState.loaded=false;loadStaffMessages();})
  .catch(function(e){toast(e.message||"Could not send message.","error");});
}
function staffMessageAction(id,action){
  fetch("/.netlify/functions/staff-messages",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:action,messageId:id})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not update message.");return j;});})
  .then(function(){_staffMsgState.loaded=false;loadStaffMessages();})
  .catch(function(e){toast(e.message||"Could not update message.","error");});
}
