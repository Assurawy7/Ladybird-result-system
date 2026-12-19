/* Runs the real source/35-staff-messages.js in a vm with a tiny DOM stub (no browser available here). */
"use strict";
const vm = require("vm"), fs = require("fs"), path = require("path");
let pass = 0, fail = 0;
const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const src = fs.readFileSync(path.join(__dirname, "../source/35-staff-messages.js"), "utf8");
function make(user) {
  const calls = []; let boxes = [];
  const ctx = { console, state: { currentUser: user, view: "staff-messages" }, toasts: [],
    escapeHtml: (x) => String(x == null ? "" : x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]),
    toast: (m, k) => ctx.toasts.push({ m, k }), renderApp: () => {}, Promise, Date, Object, Array, String, JSON,
    document: { getElementById: (id) => (id === "sm-subject" ? { value: "Meeting" } : id === "sm-body" ? { value: "Friday" } : id === "sm-all-staff" ? { checked: true } : null), querySelectorAll: () => boxes },
    fetch: (url, init) => { calls.push({ url, init }); return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, recipients: 3, delivery: { IN_APP: { DELIVERED: 3 }, SMS: { SENT: 2, FAILED: 1 } } }) }); } };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return { ctx, calls, setBoxes: (b) => { boxes = b; } };
}
const loaded = (ctx, extra) => { ctx._staffMsgState = Object.assign({ loaded: true, loading: false, messages: [], recipients: [], sent: [], channels: {}, userId: ctx.state.currentUser.id, requestId: 1, error: null }, extra || {}); };

(async () => {
  let { ctx } = make({ id: "u1", role: "ADMIN" }); loaded(ctx);
  let html = ctx.renderStaffMessagesView();
  t("U1 no provider configured: no channel checkboxes and an honest header", !/sm-channel/.test(html) && /not set up for this school/.test(html));
  loaded(ctx, { channels: { SMS: true, EMAIL: false, WHATSAPP: false } }); html = ctx.renderStaffMessagesView();
  t("U2 only configured channels are offered", /value="SMS"/.test(html) && !/value="EMAIL"/.test(html) && !/value="WHATSAPP"/.test(html));
  loaded(ctx, { sent: [{ id: "m1", subject: "<img src=x onerror=alert(1)>", createdAt: "2026-12-19T10:00:00Z", recipients: 3 }] }); html = ctx.renderStaffMessagesView();
  t("U3 sent messages are listed with a Delivery details button", /Sent messages/.test(html) && /showStaffMessageDelivery\('m1'\)/.test(html));
  t("U4 message subjects are HTML-escaped (no injected markup)", !/<img src=x/.test(html) && /&lt;img src=x/.test(html));

  const details = (deliveries, summary) => ({ m1: { summary, deliveries } });
  loaded(ctx, { sent: [{ id: "m1", subject: "S", createdAt: null, recipients: 3 }], details: details([
    { recipient: "Teacher One", channel: "SMS", status: "FAILED", failureReason: "RETRYABLE: Provider busy or unavailable (HTTP 503)." },
    { recipient: "Teacher <b>Two</b>", channel: "SMS", status: "FAILED", failureReason: "PERMANENT: no valid phone number on file" }], { IN_APP: { DELIVERED: 3 }, SMS: { SENT: 1, FAILED: 2 } }) });
  html = ctx.renderStaffMessagesView();
  t("U5 delivery details show per-channel counts", /SMS:<\/strong> 1 sent · 2 failed · 0 waiting/.test(html));
  t("U6 failures are listed with the reason, internal RETRYABLE/PERMANENT prefix removed", /Teacher One \(SMS\): Provider busy/.test(html) && !/RETRYABLE:|PERMANENT:/.test(html));
  t("U7 recipient names in failures are escaped", !/<b>Two<\/b>/.test(html) && /&lt;b&gt;Two/.test(html));
  t("U8 a retryable failure shows the retry control", /retryStaffMessageDelivery\('m1'\)/.test(html));
  loaded(ctx, { sent: [{ id: "m1", subject: "S", createdAt: null, recipients: 1 }], details: details([{ recipient: "T", channel: "SMS", status: "FAILED", failureReason: "PERMANENT: no valid phone number on file" }], { IN_APP: { DELIVERED: 1 }, SMS: { FAILED: 1 } }) });
  html = ctx.renderStaffMessagesView();
  t("U9 only permanent failures: no retry button (retrying cannot help)", !/retryStaffMessageDelivery/.test(html));
  loaded(ctx, { sent: [{ id: "m1", subject: "S", createdAt: null, recipients: 1 }], details: details([], { IN_APP: { DELIVERED: 1 }, SMS: { QUEUED: 2 } }) });
  html = ctx.renderStaffMessagesView();
  t("U10 messages still waiting show the 'Send pending' control", /retryStaffMessageDelivery/.test(html) && /2 waiting/.test(html));

  // sending
  const m = make({ id: "u1", role: "ADMIN" }); loaded(m.ctx, { channels: { SMS: true, EMAIL: true } });
  m.setBoxes([{ checked: true, value: "SMS" }, { checked: false, value: "EMAIL" }]);
  m.ctx.sendStaffMessage(); await new Promise((r) => setTimeout(r, 20));
  const sent = m.calls.find((c) => c.init && c.init.method === "POST"); const body = sent && JSON.parse(sent.init.body);
  t("S1 the compose form posts only the ticked channels", body && body.action === "send" && body.channels.join() === "SMS");
  t("S2 the success message reports per-channel results and warns when some failed", m.ctx.toasts.some((x) => /SMS: 2 sent, 1 failed/.test(x.m) && x.k === "warn"));
  const n = make({ id: "u1", role: "ADMIN" }); loaded(n.ctx); n.setBoxes([]); n.ctx.sendStaffMessage(); await new Promise((r) => setTimeout(r, 20));
  t("S3 with nothing ticked an empty channel list is sent (in-app only, as before)", JSON.parse(n.calls.find((c) => c.init && c.init.method === "POST").init.body).channels.length === 0);
  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((x) => { console.error(x); process.exit(1); });
