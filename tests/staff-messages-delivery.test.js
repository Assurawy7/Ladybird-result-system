/* External delivery (SMS/EMAIL/WHATSAPP) for staff messages. FAKE in-memory database and a FAKE provider:
   no PostgreSQL and no live provider were contacted. Proves service/handler logic, not real SQL or real APIs. */
"use strict";
const path = require("path");
const root = path.join(__dirname, "../netlify/functions");
let pass = 0, fail = 0;
const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const mock = (f, e) => { const id = require.resolve(path.join(root, f)); require.cache[id] = { id, filename: id, loaded: true, exports: e }; };
class FeesError extends Error { constructor(status, message, code) { super(message); this.status = status; this.code = code; } }

let DB, SEQ;
const users = () => [
  { id: "u-admin", name: "Admin", role: "ADMIN", active: true },
  { id: "t1", name: "Teacher One", role: "TEACHER", active: true, phone: "0801 111 1111", email: "t1@school.example" },
  { id: "t2", name: "Teacher Two", role: "TEACHER", active: true, phone: "08022222222" },
  { id: "t3", name: "Teacher Three", role: "TEACHER", active: true }];
const fresh = () => { SEQ = 0; return { users: users(), messages: [], recipients: [], deliveries: [], audit: [] }; };
const q = async (sql, p) => {
  const s = sql.replace(/\s+/g, " ").trim(); p = p || [];
  if (/^SELECT state->'users'/.test(s)) return { rows: [{ users: DB.users, ta: [], fta: [] }] };
  if (/^INSERT INTO staff_messages\(/.test(s)) { DB.messages.push({ id: p[0], sender_id: p[1], subject: p[2], body: p[3] }); return { rows: [] }; }
  if (/^INSERT INTO staff_message_recipients/.test(s)) { DB.recipients.push({ message_id: p[0], recipient_id: p[1] }); return { rows: [] }; }
  if (/^INSERT INTO staff_message_deliveries\(id,message_id,recipient_id,channel,status,idempotency_key\) VALUES\(\$1,\$2,\$3,'IN_APP','DELIVERED',\$4\)/.test(s)) { DB.deliveries.push({ id: p[0], message_id: p[1], recipient_id: p[2], channel: "IN_APP", status: "DELIVERED", idempotency_key: p[3], failure_reason: null, provider_reference: null, seq: ++SEQ, updated_at: ++SEQ }); return { rows: [] }; }
  if (/^INSERT INTO staff_message_deliveries\(id,message_id,recipient_id,channel,status,idempotency_key,failure_reason\)/.test(s)) {
    if (DB.deliveries.some((d) => d.idempotency_key === p[5])) throw new Error("duplicate idempotency_key");
    DB.deliveries.push({ id: p[0], message_id: p[1], recipient_id: p[2], channel: p[3], status: p[4], idempotency_key: p[5], failure_reason: p[6], provider_reference: null, seq: ++SEQ, updated_at: ++SEQ }); return { rows: [] };
  }
  if (/^INSERT INTO audit_events/.test(s)) { DB.audit.push(JSON.parse(p[3])); return { rows: [] }; }
  if (/^SELECT subject,body FROM staff_messages WHERE id=\$1/.test(s)) return { rows: DB.messages.filter((m) => m.id === p[0]) };
  if (/^SELECT sender_id FROM staff_messages WHERE id=\$1/.test(s)) return { rows: DB.messages.filter((m) => m.id === p[0]).map((m) => ({ sender_id: m.sender_id })) };
  if (/^SELECT id,recipient_id,channel,updated_at FROM staff_message_deliveries WHERE message_id=\$1 AND status='QUEUED'/.test(s)) return { rows: DB.deliveries.filter((d) => d.message_id === p[0] && d.status === "QUEUED" && d.channel !== "IN_APP").sort((a, b) => a.seq - b.seq).map((d) => ({ id: d.id, recipient_id: d.recipient_id, channel: d.channel, updated_at: d.updated_at })) };
  if (/^UPDATE staff_message_deliveries SET updated_at=NOW\(\) WHERE id=\$1 AND status='QUEUED' AND updated_at=\$2 RETURNING id/.test(s)) { const d = DB.deliveries.find((x) => x.id === p[0]); if (d && d.status === "QUEUED" && d.updated_at === p[1]) { d.updated_at = ++SEQ; return { rows: [{ id: d.id }] }; } return { rows: [] }; }
  if (/SET status='SENT'/.test(s)) { const d = DB.deliveries.find((x) => x.id === p[0]); d.status = "SENT"; d.provider_reference = p[1]; d.failure_reason = null; d.updated_at = ++SEQ; return { rows: [] }; }
  if (/SET status='FAILED',failure_reason=\$2/.test(s)) { const d = DB.deliveries.find((x) => x.id === p[0]); d.status = "FAILED"; d.failure_reason = p[1]; d.updated_at = ++SEQ; return { rows: [] }; }
  if (/SET status='QUEUED',updated_at=NOW\(\) WHERE message_id=\$1 AND status='FAILED' AND failure_reason LIKE 'RETRYABLE:%'/.test(s)) { const hit = DB.deliveries.filter((d) => d.message_id === p[0] && d.status === "FAILED" && /^RETRYABLE:/.test(d.failure_reason || "")); hit.forEach((d) => { d.status = "QUEUED"; d.updated_at = ++SEQ; }); return { rows: hit.map((d) => ({ id: d.id })) }; }
  if (/^SELECT channel,status,count/.test(s)) { const m = {}; DB.deliveries.filter((d) => d.message_id === p[0]).forEach((d) => { const k = d.channel + "|" + d.status; m[k] = (m[k] || 0) + 1; }); return { rows: Object.keys(m).map((k) => ({ channel: k.split("|")[0], status: k.split("|")[1], n: m[k] })) }; }
  if (/^SELECT recipient_id,channel,status,failure_reason,updated_at FROM staff_message_deliveries/.test(s)) return { rows: DB.deliveries.filter((d) => d.message_id === p[0]).sort((a, b) => (a.channel + a.recipient_id).localeCompare(b.channel + b.recipient_id)).map((d) => ({ recipient_id: d.recipient_id, channel: d.channel, status: d.status, failure_reason: d.failure_reason, updated_at: d.updated_at })) };
  throw new Error("UNEXPECTED SQL in fake: " + s.slice(0, 100));
};
mock("_db.js", { query: q, withTransaction: async (fn) => fn({ query: q }) });
mock("_fees-service.js", { FeesError });
let AUTH = null; mock("_auth.js", { getAuthedUserLight: async () => AUTH });
const NP = require(path.join(root, "_notify-providers.js"));
const S = require(path.join(root, "_staff-messages-service.js"));
const H = require(path.join(root, "staff-messages.js")).handler;

const ENV = { TERMII_API_KEY: "tk_SECRET_123456", TERMII_SENDER_ID: "Ladybird", RESEND_API_KEY: "re_SECRET_654321", EMAIL_FROM: "s@school.example" };
const admin = { id: "u-admin", role: "ADMIN", name: "Admin" }, t1 = { id: "t1", role: "TEACHER", name: "T1" }, t2 = { id: "t2", role: "TEACHER", name: "T2" };
const rej = async (p) => { try { await p; return null; } catch (e) { return e; } };
function fakeSender(rules) { const calls = []; const fn = async (channel, msg, o) => { calls.push({ channel, to: msg.to, subject: msg.subject, text: msg.text, timeoutMs: o && o.timeoutMs }); const rule = rules && rules(channel, msg, calls.length); if (rule instanceof Error) throw rule; return { providerReference: "ref-" + calls.length }; }; fn.calls = calls; return fn; }
const retryable = (m) => Object.assign(new NP.ProviderError(m, true));
const permanent = (m) => Object.assign(new NP.ProviderError(m, false));
const rows = (ch, st) => DB.deliveries.filter((d) => d.channel === ch && (!st || d.status === st));

(async () => {
  // D1: in-app only behaves exactly as before
  DB = fresh(); let snd = fakeSender();
  let r = await S.send(admin, { audience: "ALL_STAFF", subject: "Hi", body: "Body" }, { env: ENV, deliver: snd });
  t("D1 no channels requested: in-app only, no external rows, provider never called", r.channel === "IN_APP" && r.delivery === undefined && DB.deliveries.every((d) => d.channel === "IN_APP") && snd.calls.length === 0);

  // permission and configuration refusals write nothing
  DB = fresh(); snd = fakeSender();
  let e = await rej(S.send(t1, { recipientIds: ["t2"], subject: "S", body: "B", channels: ["SMS"] }, { env: ENV, deliver: snd }));
  t("D2 a teacher cannot use SMS (403) and nothing is stored or sent", e && e.status === 403 && DB.messages.length === 0 && snd.calls.length === 0);
  e = await rej(S.send(admin, { audience: "ALL_STAFF", subject: "S", body: "B", channels: ["SMS"] }, { env: {}, deliver: snd }));
  t("D3 a channel with no credentials is refused (400 CHANNEL_NOT_CONFIGURED), nothing stored", e && e.status === 400 && e.code === "CHANNEL_NOT_CONFIGURED" && DB.messages.length === 0);
  e = await rej(S.send(admin, { audience: "ALL_STAFF", subject: "S", body: "B", channels: ["PIGEON"] }, { env: ENV, deliver: snd }));
  t("D4 an unknown channel is refused (400)", e && e.status === 400 && DB.messages.length === 0);
  e = await rej(S.send(admin, { audience: "ALL_STAFF", subject: "S", body: "B", channels: ["WHATSAPP"] }, { env: ENV, deliver: snd }));
  t("D4b WhatsApp without its explicit enable flag is refused", e && e.code === "CHANNEL_NOT_CONFIGURED");

  // D5: normal multi-channel send
  DB = fresh(); snd = fakeSender();
  r = await S.send(admin, { audience: "ALL_STAFF", subject: "Staff meeting", body: "Friday 2pm", channels: ["SMS", "EMAIL"] }, { env: ENV, deliver: snd });
  t("D5 SMS: 2 sent, the staff member without a phone is a visible permanent failure", rows("SMS", "SENT").length === 2 && rows("SMS", "FAILED").length === 1 && /^PERMANENT: no valid phone number/.test(rows("SMS", "FAILED")[0].failure_reason) && rows("SMS", "FAILED")[0].recipient_id === "t3");
  t("D5b EMAIL: 1 sent; two with no email recorded as permanent failures", rows("EMAIL", "SENT").length === 1 && rows("EMAIL", "FAILED").length === 2);
  t("D5c the response carries a per-channel summary", r.delivery.SMS.SENT === 2 && r.delivery.EMAIL.SENT === 1 && r.delivery.IN_APP.DELIVERED === 3);
  t("D5d provider calls received the right recipient contact, subject and text", snd.calls.length === 3 && snd.calls.some((c) => c.channel === "SMS" && c.to === "0801 111 1111" && c.subject === "Staff meeting" && c.text === "Friday 2pm") && snd.calls.some((c) => c.channel === "EMAIL" && c.to === "t1@school.example"));
  t("D5e sent rows store the provider reference", rows("SMS", "SENT").every((d) => /^ref-/.test(d.provider_reference)));
  t("D5f the audit record lists the channels used", DB.audit[0].channels.join() === "IN_APP,SMS,EMAIL");
  t("D5g sends use a short per-call timeout so the function stays inside its time limit", snd.calls.every((c) => c.timeoutMs === 4000));

  // D6/D7: retry rules
  DB = fresh();
  snd = fakeSender((ch, m, n) => (m.to === "0801 111 1111" ? retryable("Provider busy or unavailable (HTTP 503).") : m.to === "08022222222" ? permanent("Provider rejected the message (HTTP 400): bad number") : null));
  r = await S.send(admin, { audience: "ALL_STAFF", subject: "S", body: "B", channels: ["SMS"] }, { env: ENV, deliver: snd });
  const mid = r.messageId;
  t("D6 a retryable failure is stored as FAILED 'RETRYABLE:' and a permanent one as 'PERMANENT:'", /^RETRYABLE: /.test(rows("SMS").find((d) => d.recipient_id === "t1").failure_reason) && /^PERMANENT: /.test(rows("SMS").find((d) => d.recipient_id === "t2").failure_reason));
  e = await rej(S.retryDeliveries(t2, mid, { env: ENV, deliver: snd }));
  t("D7 a teacher who is not the sender cannot retry (403)", e && e.status === 403);
  snd = fakeSender();
  r = await S.retryDeliveries(admin, mid, { env: ENV, deliver: snd });
  t("D7b retry re-queues ONLY the retryable failure and re-sends it", r.requeued === 1 && snd.calls.length === 1 && snd.calls[0].to === "0801 111 1111" && rows("SMS").find((d) => d.recipient_id === "t1").status === "SENT");
  t("D7c the permanent failure was not retried or changed", rows("SMS").find((d) => d.recipient_id === "t2").status === "FAILED" && /^PERMANENT: /.test(rows("SMS").find((d) => d.recipient_id === "t2").failure_reason));
  snd = fakeSender(); r = await S.retryDeliveries(admin, mid, { env: ENV, deliver: snd });
  t("D7d retrying again sends nothing (no duplicate messages)", r.requeued === 0 && snd.calls.length === 0);

  // D8: two simultaneous dispatchers never double-send
  DB = fresh(); snd = fakeSender();
  r = await S.send(admin, { audience: "ALL_STAFF", subject: "S", body: "B", channels: ["SMS"] }, { env: ENV, deliver: fakeSender(), budgetMs: -1 });
  const queued = rows("SMS", "QUEUED").length;
  await Promise.all([S.dispatchQueued(r.messageId, { env: ENV, deliver: snd }), S.dispatchQueued(r.messageId, { env: ENV, deliver: snd })]);
  t("D8 with the time budget exhausted nothing is sent and the 2 sendable rows stay QUEUED", queued === 2);
  t("D8b two simultaneous dispatchers send each queued row exactly once", snd.calls.length === 2 && rows("SMS", "SENT").length === 2);

  // D9: history, privacy and scrubbing
  DB = fresh();
  snd = fakeSender((ch, m) => (m.to === "0801 111 1111" ? new NP.ProviderError("rejected: key tk_SECRET_123456 invalid", false) : null));
  r = await S.send(admin, { audience: "ALL_STAFF", subject: "S", body: "B", channels: ["SMS"] }, { env: ENV, deliver: snd });
  t("D9 the API key is scrubbed from the failure reason stored in the database", rows("SMS").every((d) => !/tk_SECRET_123456/.test(d.failure_reason || "")) && /redacted/.test(rows("SMS").find((d) => d.recipient_id === "t1").failure_reason));
  let h = await S.deliveries(admin, r.messageId);
  t("D9b delivery history lists names, channel, status and reason", h.deliveries.length === 6 && h.deliveries.some((d) => d.recipient === "Teacher One" && d.channel === "SMS" && d.status === "FAILED"));
  t("D9c delivery history never exposes phone numbers or emails", !/0801|0802|@school\.example|08022222222/.test(JSON.stringify(h)));
  e = await rej(S.deliveries(t2, r.messageId)); t("D9d another teacher cannot read the history (403)", e && e.status === 403);
  e = await rej(S.deliveries(admin, "nope")); t("D9e unknown message -> 404", e && e.status === 404);
  t("D9f channels() shows leadership which providers are on, and teachers none", S.channels(admin, { env: ENV }).channels.SMS === true && S.channels(admin, { env: {} }).channels.SMS === false && Object.values(S.channels(t1, { env: ENV }).channels).every((v) => v === false));

  // handler routing
  AUTH = { user: { id: "u-admin", role: "ADMIN", username: "a", name: "Admin" } };
  process.env.TERMII_API_KEY = ENV.TERMII_API_KEY; process.env.TERMII_SENDER_ID = ENV.TERMII_SENDER_ID;
  let res = await H({ httpMethod: "GET", queryStringParameters: { action: "channels" }, headers: {} });
  t("H1 GET ?action=channels returns the configured channels", res.statusCode === 200 && JSON.parse(res.body).channels.SMS === true && JSON.parse(res.body).channels.EMAIL === false);
  res = await H({ httpMethod: "GET", queryStringParameters: { action: "deliveries", messageId: r.messageId }, headers: {} });
  t("H2 GET ?action=deliveries returns the history", res.statusCode === 200 && JSON.parse(res.body).deliveries.length === 6);
  res = await H({ httpMethod: "POST", headers: { origin: "https://evil.example", host: "school.example" }, body: JSON.stringify({ action: "retry", messageId: r.messageId }) });
  t("H3 a cross-site retry is refused (403)", res.statusCode === 403);
  AUTH = { user: { id: "t2", role: "TEACHER", username: "t", name: "T2" } };
  res = await H({ httpMethod: "POST", headers: {}, body: JSON.stringify({ action: "send", recipientIds: ["t1"], subject: "S", body: "B", channels: ["SMS"] }) });
  t("H4 a teacher's SMS send is 403 through the handler", res.statusCode === 403);

  // UI wiring (static)
  const ui = require("fs").readFileSync(path.join(__dirname, "../source/35-staff-messages.js"), "utf8");
  t("U1 compose form offers only configured channels and sends them", /action=channels/.test(ui) && /channels:/.test(ui));
  t("U2 sent messages can show delivery status and a retry control", /action=deliveries/.test(ui) && /action:"retry"/.test(ui));
  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((x) => { console.error(x); process.exit(1); });
