"use strict";
const crypto = require("crypto");
const { query, withTransaction } = require("./_db");
const { FeesError } = require("./_fees-service");
const NP = require("./_notify-providers");

const STAFF_ROLES = ["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR","TEACHER","ACCOUNTANT","PROPRIETOR"];
const SCHOOLWIDE = ["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR"];
const fail = (status, message, code) => new FeesError(status, message, code || "BAD_INPUT");
const clean = (v,n) => String(v == null ? "" : v).trim().slice(0,n);

async function loadScope() {
  const r = await query("SELECT state->'users' AS users,state->'teacherAssignments' AS ta,state->'formTeacherAssignments' AS fta FROM school_state WHERE id=1");
  const s = r.rows[0] || {};
  return {
    users: Array.isArray(s.users) ? s.users.filter(u => u && u.active && STAFF_ROLES.includes(u.role)) : [],
    ta: Array.isArray(s.ta) ? s.ta.filter(a => a && a.active) : [],
    fta: Array.isArray(s.fta) ? s.fta.filter(a => a && a.active) : []
  };
}
function sharedClassIds(scope, userId) {
  const ids = new Set();
  scope.ta.filter(a => a.teacherId === userId).forEach(a => ids.add(a.classArmId));
  scope.fta.filter(a => a.teacherId === userId).forEach(a => ids.add(a.classArmId));
  return ids;
}
function canMessage(actor, recipient, scope) {
  if (actor.id === recipient.id) return true;
  if (SCHOOLWIDE.includes(actor.role)) return true;
  if (actor.role !== "TEACHER") return false;
  const mine = sharedClassIds(scope, actor.id);
  const theirs = sharedClassIds(scope, recipient.id);
  for (const id of mine) if (theirs.has(id)) return true;
  return false;
}
async function send(actor, input, opts) {
  opts = opts || {};
  const env = opts.env || process.env;
  const rawSubject = String(input.subject == null ? "" : input.subject).trim();
  const rawBody = String(input.body == null ? "" : input.body).trim();
  if (!rawSubject || !rawBody) throw fail(400,"A subject and message are required.");
  if (rawSubject.length > 160) throw fail(400,"Subjects must be 160 characters or fewer.");
  if (rawBody.length > 5000) throw fail(400,"Messages must be 5,000 characters or fewer.");
  const subject = rawSubject, body = rawBody;
  const scope = await loadScope();
  const active = new Map(scope.users.map(u => [u.id,u]));
  let recipients;
  if (input.audience === "ALL_STAFF") {
    if (!SCHOOLWIDE.includes(actor.role)) throw fail(403,"Only school leadership can message all staff.","FORBIDDEN");
    recipients = scope.users.filter(u => u.id !== actor.id);
  } else {
    const ids = Array.isArray(input.recipientIds) ? Array.from(new Set(input.recipientIds.map(x=>clean(x,100)).filter(Boolean))) : [];
    if (!ids.length || ids.length > 100) throw fail(400,"Select between 1 and 100 staff recipients.");
    recipients = ids.map(id => active.get(id)).filter(Boolean);
    if (recipients.length !== ids.length) throw fail(400,"One or more recipients are not active staff members.");
    if (recipients.some(u => !canMessage(actor,u,scope))) throw fail(403,"You can message only staff members within your authorized school scope.","FORBIDDEN");
  }
  if (!recipients.length) throw fail(400,"There are no eligible staff recipients.");
  // External delivery (SMS / email / WhatsApp) costs money and leaves the school, so only school leadership may use it,
  // and only on channels whose provider credentials exist in this school's environment.
  const requested = Array.isArray(input.channels) ? Array.from(new Set(input.channels.map(x => String(x).toUpperCase()))) : [];
  if (requested.length) {
    if (!SCHOOLWIDE.includes(actor.role)) throw fail(403,"Only school leadership can send by SMS, email or WhatsApp.","FORBIDDEN");
    const cfg = NP.configured(env);
    for (const ch of requested) {
      if (NP.CHANNELS.indexOf(ch) < 0) throw fail(400,"Unknown delivery channel.");
      if (!cfg[ch]) throw fail(400,ch+" is not set up for this school yet.","CHANNEL_NOT_CONFIGURED");
    }
  }
  const id = "msg_" + crypto.randomBytes(12).toString("hex");
  await withTransaction(async c => {
    await c.query("INSERT INTO staff_messages(id,sender_id,subject,body) VALUES($1,$2,$3,$4)",[id,actor.id,subject,body]);
    for (const recipient of recipients) {
      await c.query("INSERT INTO staff_message_recipients(message_id,recipient_id) VALUES($1,$2)",[id,recipient.id]);
      const deliveryId = "dlv_" + crypto.randomBytes(10).toString("hex");
      await c.query("INSERT INTO staff_message_deliveries(id,message_id,recipient_id,channel,status,idempotency_key) VALUES($1,$2,$3,'IN_APP','DELIVERED',$4)",[deliveryId,id,recipient.id,id+":"+recipient.id+":IN_APP"]);
      for (const ch of requested) {
        const contact = ch === "EMAIL" ? NP.validEmail(recipient.email) : NP.normalizePhone(recipient.phone);
        const extId = "dlv_" + crypto.randomBytes(10).toString("hex");
        // A recipient without a usable contact is recorded as a visible, permanent failure instead of being skipped silently.
        await c.query("INSERT INTO staff_message_deliveries(id,message_id,recipient_id,channel,status,idempotency_key,failure_reason) VALUES($1,$2,$3,$4,$5,$6,$7)",
          [extId,id,recipient.id,ch,contact?"QUEUED":"FAILED",id+":"+recipient.id+":"+ch,contact?null:"PERMANENT: no valid "+(ch==="EMAIL"?"email address":"phone number")+" on file"]);
      }
    }
    await c.query("INSERT INTO audit_events(actor_id,actor_role,category,action,subject,details) VALUES($1,$2,'COMMUNICATIONS','STAFF_MESSAGE_SENT',$3,$4::jsonb)",[actor.id,actor.role,id,JSON.stringify({recipientCount:recipients.length,channels:["IN_APP"].concat(requested)})]);
  });
  const result = { messageId:id, recipients:recipients.length, channel:"IN_APP", status:"DELIVERED" };
  if (requested.length) { result.channels = ["IN_APP"].concat(requested); result.delivery = await dispatchQueued(id, opts); }
  return result;
}
async function inbox(actor, includeArchived) {
  const scope = await loadScope();
  const names = new Map(scope.users.map(u=>[u.id,clean(u.name||u.username||"Staff member",120)]));
  const r = await query(
    "SELECT m.id,m.sender_id,m.subject,m.body,m.created_at,r.read_at,r.archived_at " +
    "FROM staff_message_recipients r JOIN staff_messages m ON m.id=r.message_id " +
    "WHERE r.recipient_id=$1 AND ($2::boolean OR r.archived_at IS NULL) ORDER BY m.created_at DESC LIMIT 200",
    [actor.id,!!includeArchived]
  );
  return { messages:r.rows.map(m=>({id:m.id,senderId:m.sender_id,senderName:names.get(m.sender_id)||"Former staff member",subject:m.subject,body:m.body,createdAt:m.created_at,readAt:m.read_at,archivedAt:m.archived_at})) };
}
async function sent(actor) {
  const scope = await loadScope();
  const names = new Map(scope.users.map(u=>[u.id,clean(u.name||u.username||"Staff member",120)]));
  const r = await query("SELECT m.id,m.subject,m.body,m.created_at,count(r.recipient_id)::int AS recipients FROM staff_messages m LEFT JOIN staff_message_recipients r ON r.message_id=m.id WHERE m.sender_id=$1 GROUP BY m.id ORDER BY m.created_at DESC LIMIT 100",[actor.id]);
  return { messages:r.rows.map(m=>({id:m.id,subject:m.subject,body:m.body,createdAt:m.created_at,recipients:m.recipients})) };
}
async function updateRecipient(actor, messageId, action) {
  const field = action === "read" ? "read_at" : "archived_at";
  if (action !== "read" && action !== "archive") throw fail(400,"Unknown message action.");
  const r = await query("UPDATE staff_message_recipients SET "+field+"=COALESCE("+field+",NOW()) WHERE message_id=$1 AND recipient_id=$2 RETURNING message_id",[clean(messageId,100),actor.id]);
  if (!r.rows.length) throw fail(404,"Message not found.","NOT_FOUND");
  return {messageId:r.rows[0].message_id,action,ok:true};
}
async function recipients(actor) {
  const scope=await loadScope();
  return { recipients:scope.users.filter(u=>u.id!==actor.id && canMessage(actor,u,scope)).map(u=>({id:u.id,name:clean(u.name||u.username||"Staff member",120),role:u.role})) };
}

/* ---- external delivery ------------------------------------------------------------------------------------------
   Rows are claimed with an optimistic compare-and-set on updated_at, so two simultaneous runs can never both send the
   same row. A function that dies between claim and result leaves the row QUEUED (it is retried later), so delivery is
   at-least-once in that rare case, never silently lost. SENT means "accepted by the provider", not "read".       */
async function deliverySummary(messageId) {
  const r = await query("SELECT channel,status,count(*)::int AS n FROM staff_message_deliveries WHERE message_id=$1 GROUP BY channel,status",[messageId]);
  const out = {};
  r.rows.forEach(x => { (out[x.channel] = out[x.channel] || {})[x.status] = x.n; });
  return out;
}
async function dispatchQueued(messageId, opts) {
  opts = opts || {};
  const env = opts.env || process.env, send = opts.deliver || NP.deliver;
  const budgetMs = opts.budgetMs || 5000, started = Date.now();
  const m = await query("SELECT subject,body FROM staff_messages WHERE id=$1",[messageId]);
  if (!m.rows.length) return {};
  const scope = await loadScope();
  const people = new Map(scope.users.map(u => [u.id,u]));
  const rows = await query("SELECT id,recipient_id,channel,updated_at FROM staff_message_deliveries WHERE message_id=$1 AND status='QUEUED' AND channel IN ('SMS','EMAIL','WHATSAPP') ORDER BY created_at,id",[messageId]);
  async function one(d) {
    const claim = await query("UPDATE staff_message_deliveries SET updated_at=NOW() WHERE id=$1 AND status='QUEUED' AND updated_at=$2 RETURNING id",[d.id,d.updated_at]);
    if (!claim.rows.length) return;                                        // another run owns it
    const u = people.get(d.recipient_id);
    const to = u ? (d.channel === "EMAIL" ? u.email : u.phone) : null;
    try {
      const r = await send(d.channel,{ to, subject:m.rows[0].subject, text:m.rows[0].body },{ env, timeoutMs:4000 });
      await query("UPDATE staff_message_deliveries SET status='SENT',provider_reference=$2,failure_reason=NULL,updated_at=NOW() WHERE id=$1",[d.id,r.providerReference]);
    } catch (e) {
      const reason = (e && e.retryable ? "RETRYABLE: " : "PERMANENT: ") + NP.scrub(e && e.message, env);
      await query("UPDATE staff_message_deliveries SET status='FAILED',failure_reason=$2,updated_at=NOW() WHERE id=$1",[d.id,reason]);
    }
  }
  for (let i = 0; i < rows.rows.length; i += 5) {                          // small parallel batches inside a time budget
    if (Date.now() - started > budgetMs) break;                            // the rest stay QUEUED for "Send pending"
    await Promise.all(rows.rows.slice(i,i+5).map(one));
  }
  return deliverySummary(messageId);
}
async function ownMessage(actor, messageId) {
  const id = clean(messageId,100);
  const r = await query("SELECT sender_id FROM staff_messages WHERE id=$1",[id]);
  if (!r.rows.length) throw fail(404,"Message not found.","NOT_FOUND");
  if (r.rows[0].sender_id !== actor.id && !SCHOOLWIDE.includes(actor.role)) throw fail(403,"You can only view delivery details for your own messages.","FORBIDDEN");
  return id;
}
async function retryDeliveries(actor, messageId, opts) {
  const id = await ownMessage(actor, messageId);
  const re = await query("UPDATE staff_message_deliveries SET status='QUEUED',updated_at=NOW() WHERE message_id=$1 AND status='FAILED' AND failure_reason LIKE 'RETRYABLE:%' RETURNING id",[id]);
  const summary = await dispatchQueued(id, opts);
  return { messageId:id, requeued:re.rows.length, delivery:summary };
}
async function deliveries(actor, messageId) {
  const id = await ownMessage(actor, messageId);
  const scope = await loadScope();
  const names = new Map(scope.users.map(u => [u.id,clean(u.name||u.username||"Staff member",120)]));
  const r = await query("SELECT recipient_id,channel,status,failure_reason,updated_at FROM staff_message_deliveries WHERE message_id=$1 ORDER BY channel,recipient_id",[id]);
  return { messageId:id, summary:await deliverySummary(id), deliveries:r.rows.map(d => ({ recipient:names.get(d.recipient_id)||"Former staff member", channel:d.channel, status:d.status, failureReason:d.failure_reason?NP.scrub(d.failure_reason,{}):null, updatedAt:d.updated_at })) };
}
function channels(actor, opts) {
  const env = (opts && opts.env) || process.env;
  const on = SCHOOLWIDE.includes(actor.role) ? NP.configured(env) : { SMS:false, EMAIL:false, WHATSAPP:false };
  return { channels:on };
}
module.exports={send,inbox,sent,updateRecipient,recipients,canMessage,sharedClassIds,STAFF_ROLES,dispatchQueued,retryDeliveries,deliveries,channels};
