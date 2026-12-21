/* ==========================================================================
   /.netlify/functions/fees          (UPGRADE, slice 3: school fees, MANUAL payments only)

   GET  ?action=categories | structures | structure-history | invoices | invoice | pending-adjustments | receipt | report | summary
   POST {action: category-save | structure-save | structure-active | invoices-generate | invoice-void |
                 adjustment-request | adjustment-decide | payment-record | payment-reverse, ...}

   Every request: signed-in staff only -> role check inside the service -> input validation ->
   database transaction -> audit record. Money is whole kobo. There is no online-payment code here (D5).
   ========================================================================== */
"use strict";
const { getAuthedUserLight } = require("./_auth");
const { createFeesService, FeesError } = require("./_fees-service");
const { createPgStore } = require("./_fees-store-pg");

let service = null;
const svc = () => service || (service = createFeesService(createPgStore()));

const out = (statusCode, obj) => ({ statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(obj) });

/* A money-changing request must come from this site itself (defence in depth on top of SameSite cookies). */
function crossSite(event) {
  const h = event.headers || {};
  if (!h.origin) return false;                       // same-origin fetches from some browsers omit it; the cookie is SameSite=Lax anyway
  try { return new URL(h.origin).host !== String(h.host || "").toLowerCase(); } catch (e) { return true; }
}

const GET = {
  categories: (s, a) => s.listCategories(a).then((categories) => ({ categories })),
  structures: (s, a, q) => s.listStructures(a, { sessionId: q.sessionId, termId: q.termId }).then((structures) => ({ structures })),
  "structure-history": (s, a, q) => s.structureHistory(a, q.id).then((history) => ({ history })),
  invoices: (s, a, q) => s.listInvoices(a, { sessionId: q.sessionId, termId: q.termId, classArmId: q.classArmId, studentId: q.studentId, status: q.status, search: q.search, limit: q.limit, offset: q.offset }),
  invoice: (s, a, q) => s.getInvoice(a, q.id),
  "pending-adjustments": (s, a) => s.pendingAdjustments(a).then((adjustments) => ({ adjustments })),
  receipt: (s, a, q) => s.getReceipt(a, q.id),
  report: (s, a, q) => s.reports(a, q),
  summary: (s, a, q) => s.summary(a, q),
};
const POST = {
  "category-save": (s, a, b) => s.saveCategory(a, b).then((category) => ({ category })),
  "structure-save": (s, a, b) => s.saveStructure(a, b).then((structure) => ({ structure })),
  "structure-active": (s, a, b) => s.setStructureActive(a, b.id, b.active).then((structure) => ({ structure })),
  "invoices-generate": (s, a, b) => s.generateInvoices(a, b),
  "invoice-void": (s, a, b) => s.voidInvoice(a, b),
  "invoices-bulk-void": (s, a, b) => s.bulkVoidInvoices(a, b),
  "invoice-edit": (s, a, b) => s.editInvoice(a, b),
  "adjustment-request": (s, a, b) => s.requestAdjustment(a, b).then((adjustment) => ({ adjustment })),
  "adjustment-decide": (s, a, b) => s.decideAdjustment(a, b).then((adjustment) => ({ adjustment })),
  "payment-record": (s, a, b) => s.recordPayment(a, b),
  "payment-reverse": (s, a, b) => s.reversePayment(a, b),
};

exports.handler = async (event) => {
  try {
    const auth = await getAuthedUserLight(event);
    if (!auth) return out(401, { ok: false, error: "Not signed in." });
    const actor = { id: auth.user.id, role: auth.user.role, name: auth.user.name || auth.user.username || "" };
    let route, input;
    if (event.httpMethod === "GET") {
      input = event.queryStringParameters || {}; route = GET[input.action];
    } else if (event.httpMethod === "POST") {
      if (crossSite(event)) return out(403, { ok: false, error: "Cross-site request refused." });
      try { input = JSON.parse(event.body || "{}"); } catch (e) { return out(400, { ok: false, error: "Invalid request." }); }
      if (!input || typeof input !== "object") return out(400, { ok: false, error: "Invalid request." });
      route = POST[input.action];
    } else return out(405, { ok: false, error: "Method not allowed" });
    if (!route) return out(400, { ok: false, error: "Unknown action." });
    const result = await route(svc(), actor, input);
    return out(200, Object.assign({ ok: true }, result));
  } catch (err) {
    if (err instanceof FeesError) return out(err.status, { ok: false, error: err.message, code: err.code });
    if (err && err.code === "42P01") return out(503, { ok: false, error: "The fees feature is not set up on this school yet (database migration 0003 has not been applied).", code: "NOT_MIGRATED" });
    console.error("fees error", err);
    return out(500, { ok: false, error: "Could not complete the request." });
  }
};

exports._internals = { crossSite, GET, POST };
