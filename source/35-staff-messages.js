/* Slice 6 — scoped internal staff messaging. External channels remain
   unavailable until a provider adapter and credentials are configured. */
var _staffMsgState={loaded:false,loading:false,messages:[],recipients:[],sent:[],userId:null,requestId:0,error:null};
function renderStaffMessagesView(){
  var uid=state.currentUser&&state.currentUser.id;
  if(_staffMsgState.userId!==uid){_staffMsgState={loaded:false,loading:false,messages:[],recipients:[],sent:[],userId:uid,requestId:_staffMsgState.requestId+1,error:null};}
  if(!_staffMsgState.loaded&&!_staffMsgState.loading)loadStaffMessages();
  var user=state.currentUser||{}, all=["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR"].indexOf(user.role)>-1;
  var options=_staffMsgState.recipients.map(function(r){return '<option value="'+escapeHtml(r.id)+'">'+escapeHtml(r.name)+' — '+escapeHtml(r.role.replace(/_/g," "))+'</option>';}).join("");
  var chOn=_staffMsgState.channels||{}, chNames={SMS:"SMS",EMAIL:"Email",WHATSAPP:"WhatsApp"};
  var chOptions=["SMS","EMAIL","WHATSAPP"].filter(function(c){return chOn[c];}).map(function(c){return '<label class="form-check"><input type="checkbox" class="sm-channel" value="'+c+'"> '+chNames[c]+'</label>';}).join(" ");
  var sentCards=(_staffMsgState.sent||[]).map(function(m){
    var d=(_staffMsgState.details||{})[m.id], body="";
    if(d){
      var lines=Object.keys(d.summary||{}).filter(function(c){return c!=="IN_APP";}).map(function(c){var x=d.summary[c];return '<li><strong>'+escapeHtml(chNames[c]||c)+':</strong> '+(x.SENT||0)+' sent · '+(x.FAILED||0)+' failed · '+(x.QUEUED||0)+' waiting</li>';}).join("");
      var bad=(d.deliveries||[]).filter(function(x){return x.channel!=="IN_APP"&&x.status==="FAILED";}).map(function(x){return '<li>'+escapeHtml(x.recipient)+' ('+escapeHtml(chNames[x.channel]||x.channel)+'): '+escapeHtml(String(x.failureReason||"Failed").replace(/^(RETRYABLE|PERMANENT):\s*/,""))+'</li>';}).join("");
      var pending=Object.keys(d.summary||{}).some(function(c){var x=d.summary[c];return c!=="IN_APP"&&(x.QUEUED||(x.FAILED&&(d.deliveries||[]).some(function(y){return y.channel===c&&y.status==="FAILED"&&/^RETRYABLE/.test(y.failureReason||"");})));});
      body='<ul>'+(lines||'<li>In-app only.</li>')+'</ul>'+(bad?'<p class="muted">Not delivered:</p><ul>'+bad+'</ul>':'')+(pending?'<button class="btn btn-secondary btn-sm" onclick="retryStaffMessageDelivery(\''+escapeHtml(m.id)+'\')">Send pending / retry failed</button>':'');
    }
    return '<article class="card"><div class="card-header"><div><h3>'+escapeHtml(m.subject)+'</h3><p class="muted">'+escapeHtml(m.createdAt?new Date(m.createdAt).toLocaleString():"")+' · '+m.recipients+' recipient(s)</p></div><button class="btn btn-ghost btn-sm" onclick="showStaffMessageDelivery(\''+escapeHtml(m.id)+'\')">Delivery details</button></div>'+body+'</article>';
  }).join("");
  var messages=_staffMsgState.messages.map(function(m){
    var date=m.createdAt?new Date(m.createdAt).toLocaleString():"";
    return '<article class="card"><div class="card-header"><div><h3>'+escapeHtml(m.subject)+'</h3><p class="muted">From '+escapeHtml(m.senderName)+' · '+escapeHtml(date)+'</p></div><span class="status-badge '+(m.readAt?'status-active':'status-pending')+'">'+(m.readAt?'Read':'New')+'</span></div><p>'+escapeHtml(m.body).replace(/\n/g,"<br>")+'</p><div class="form-actions">'+(!m.readAt?'<button class="btn btn-secondary btn-sm" onclick="staffMessageAction(\''+m.id+'\',\'read\')">Mark read</button>':'')+'<button class="btn btn-ghost btn-sm" onclick="staffMessageAction(\''+m.id+'\',\'archive\')">Archive</button></div></article>';
  }).join("");
  if(_staffMsgState.error)return '<div class="page-header"><h2>Staff Messages</h2><p>Private internal staff communication.</p></div><div class="card"><div class="empty-state"><h3>Messaging is unavailable</h3><p>'+escapeHtml(_staffMsgState.error)+'</p><button class="btn btn-secondary" onclick="loadStaffMessages()">Try again</button></div></div>';
  return '<div class="page-header"><h2>Staff Messages</h2><p>Private internal messages between authorized school staff.'+(chOptions?' School leadership can also send by SMS, email or WhatsApp.':' SMS, email and WhatsApp are not set up for this school.')+'</p></div>'+
    '<div class="card"><div class="card-header"><h3>Compose message</h3><span class="muted">In-app delivery</span></div>'+
    (chOptions?'<div class="form-group"><strong>Also send by</strong> '+chOptions+'<p class="muted">Each staff member needs a phone number or email on their profile. Messages that cannot be delivered are listed under Sent messages.</p></div>':'')+
    (all?'<label class="form-check"><input type="checkbox" id="sm-all-staff" onchange="toggleStaffMessageAudience(this.checked)"> Send to all active staff</label>':'')+
    '<label>Recipients<select id="sm-recipients" class="form-control" multiple size="5">'+options+'</select></label>'+
    '<label>Subject<input id="sm-subject" class="form-control" maxlength="160" placeholder="Message subject"></label>'+
    '<label>Message<textarea id="sm-body" class="form-control" rows="5" maxlength="5000" placeholder="Write your message…"></textarea></label>'+
    '<div class="form-actions"><button class="btn btn-primary" onclick="sendStaffMessage()">Send message</button><button class="btn btn-secondary" onclick="loadStaffMessages()">Refresh inbox</button></div></div>'+
    '<div class="card"><div class="card-header"><h3>Sent messages</h3><span class="muted">'+(_staffMsgState.sent||[]).length+'</span></div>'+(sentCards||'<div class="empty-state"><h3>Nothing sent yet</h3><p>Messages you send, and whether they were delivered, appear here.</p></div>')+'</div>'+
    '<div class="card"><div class="card-header"><h3>Inbox</h3><span class="muted">'+_staffMsgState.messages.length+' messages</span></div>'+
    (messages||'<div class="empty-state"><h3>No messages yet</h3><p>Messages sent to you will appear here.</p></div>')+'</div>';
}
function toggleStaffMessageAudience(all){var select=document.getElementById("sm-recipients");if(select)select.disabled=!!all;}
function loadStaffMessages(){
  var uid=state.currentUser&&state.currentUser.id, requestId=++_staffMsgState.requestId;
  _staffMsgState.userId=uid;_staffMsgState.loading=true;_staffMsgState.error=null;_staffMsgState.loaded=false;
  Promise.all([
    fetch("/.netlify/functions/staff-messages",{credentials:"same-origin"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load inbox.");return j;});}),
    fetch("/.netlify/functions/staff-messages?action=recipients",{credentials:"same-origin"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load staff recipients.");return j;});}),
    fetch("/.netlify/functions/staff-messages?action=sent",{credentials:"same-origin"}).then(function(r){return r.ok?r.json():{messages:[]};}).catch(function(){return {messages:[]};}),
    fetch("/.netlify/functions/staff-messages?action=channels",{credentials:"same-origin"}).then(function(r){return r.ok?r.json():{channels:{}};}).catch(function(){return {channels:{}};})
  ]).then(function(results){if(requestId===_staffMsgState.requestId&&state.currentUser&&state.currentUser.id===uid){_staffMsgState.messages=results[0].messages||[];_staffMsgState.recipients=results[1].recipients||[];_staffMsgState.sent=results[2].messages||[];_staffMsgState.channels=results[3].channels||{};_staffMsgState.loaded=true;}})
  .catch(function(e){if(requestId===_staffMsgState.requestId){_staffMsgState.error=e.message||"Could not load staff messages.";_staffMsgState.loaded=true;toast(_staffMsgState.error,"error");}})
  .finally(function(){if(requestId===_staffMsgState.requestId){_staffMsgState.loading=false;if(state&&state.view==="staff-messages"&&state.currentUser&&state.currentUser.id===uid)renderApp();}});
}
function sendStaffMessage(){
  var subject=(document.getElementById("sm-subject")||{}).value||"", body=(document.getElementById("sm-body")||{}).value||"";
  var all=!!((document.getElementById("sm-all-staff")||{}).checked), select=document.getElementById("sm-recipients");
  var recipientIds=select?Array.prototype.filter.call(select.options,function(o){return o.selected;}).map(function(o){return o.value;}):[];
  if(!all&&!recipientIds.length){toast("Select at least one staff recipient.","warn");return;}
  var channels=Array.prototype.filter.call(document.querySelectorAll(".sm-channel"),function(c){return c.checked;}).map(function(c){return c.value;});
  fetch("/.netlify/functions/staff-messages",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"send",audience:all?"ALL_STAFF":undefined,recipientIds:recipientIds,subject:subject,body:body,channels:channels})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not send message.");return j;});})
  .then(function(j){
    var extra=Object.keys(j.delivery||{}).filter(function(c){return c!=="IN_APP";}).map(function(c){var x=j.delivery[c];return c+": "+(x.SENT||0)+" sent"+(x.FAILED?", "+x.FAILED+" failed":"")+(x.QUEUED?", "+x.QUEUED+" waiting":"");});
    toast("Delivered in-app to "+j.recipients+" staff member(s)."+(extra.length?" "+extra.join(" · ")+".":""),(j.delivery&&Object.keys(j.delivery).some(function(c){return c!=="IN_APP"&&j.delivery[c].FAILED;}))?"warn":undefined);
    _staffMsgState.loaded=false;loadStaffMessages();})
  .catch(function(e){toast(e.message||"Could not send message.","error");});
}
function staffMessageAction(id,action){
  fetch("/.netlify/functions/staff-messages",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:action,messageId:id})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not update message.");return j;});})
  .then(function(){_staffMsgState.loaded=false;loadStaffMessages();})
  .catch(function(e){toast(e.message||"Could not update message.","error");});
}
function showStaffMessageDelivery(id){
  fetch("/.netlify/functions/staff-messages?action=deliveries&messageId="+encodeURIComponent(id),{credentials:"same-origin"})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load delivery details.");return j;});})
  .then(function(j){_staffMsgState.details=_staffMsgState.details||{};_staffMsgState.details[id]=j;if(state&&state.view==="staff-messages")renderApp();})
  .catch(function(e){toast(e.message||"Could not load delivery details.","error");});
}
function retryStaffMessageDelivery(id){
  fetch("/.netlify/functions/staff-messages",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"retry",messageId:id})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not retry delivery.");return j;});})
  .then(function(j){toast(j.requeued?"Retried "+j.requeued+" delivery(ies).":"Sent any waiting messages.");showStaffMessageDelivery(id);})
  .catch(function(e){toast(e.message||"Could not retry delivery.","error");});
}
