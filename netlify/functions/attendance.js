/* ==========================================================================
   /.netlify/functions/attendance         (daily attendance; UPGRADE slice 4)
   GET  ?action=register&classArmId&date | summary&classArmId&from&to | monthly&classArmId&month | history&studentId | term-summary&classArmId
   POST {action:"save", classArmId, date, marks:[{studentId,status,note}], reason}
   Staff session required; who may see/take which class is decided in the service (Form Teacher of that class + whole-school roles).
   ========================================================================== */
"use strict";
const { getAuthedUserLight } = require("./_auth");
const R = require("./_portal-runtime");

const GET = {
  register: (s, a, q) => s.getRegister(a, q), summary: (s, a, q) => s.summary(a, q), monthly: (s, a, q) => s.monthly(a, q),
  history: (s, a, q) => s.studentHistory(a, q), "term-summary": (s, a, q) => s.termSummary(a, q),
};
exports.handler = async (event) => {
  try {
    const auth = await getAuthedUserLight(event);
    if (!auth) return R.out(401, { ok: false, error: "Not signed in." });
    const actor = { id: auth.user.id, role: auth.user.role, name: auth.user.name || auth.user.username || "" };
    const s = R.attendance();
    if (event.httpMethod === "GET") {
      const q = event.queryStringParameters || {}; const route = GET[q.action];
      if (!route) return R.out(400, { ok: false, error: "Unknown action." });
      return R.out(200, Object.assign({ ok: true }, await route(s, actor, q)));
    }
    if (event.httpMethod === "POST") {
      if (R.crossSite(event)) return R.out(403, { ok: false, error: "Cross-site request refused." });
      const b = R.parseBody(event); if (!b) return R.out(400, { ok: false, error: "Invalid request." });
      if (b.action !== "save") return R.out(400, { ok: false, error: "Unknown action." });
      return R.out(200, Object.assign({ ok: true }, await s.saveRegister(actor, b)));
    }
    return R.out(405, { ok: false, error: "Method not allowed" });
  } catch (err) { return R.mapError(err); }
};
