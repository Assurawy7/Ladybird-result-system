/* ==========================================================================
   /.netlify/functions/portal-admin       (STAFF manage parent accounts and announcements; UPGRADE slice 4)
   GET  ?action=parents&search=
   POST {action: parent-create | parent-link | parent-unlink | parent-active | parent-reset-code | announcement-post, ...}
   Staff session required; roles are checked inside the service (Administrator/Super Admin manage parents;
   Principal/Administrator message all parents; a Form Teacher messages their own class only).
   ========================================================================== */
"use strict";
const { getAuthedUserLight } = require("./_auth");
const R = require("./_portal-runtime");
const Reg = require("./_account-registration");

const GET = { parents: (s, a, q) => s.listParents(a, { search: q.search }), "registration-requests": (s, a) => Reg.list(a) };
const POST = {
  "parent-create": (s, a, b) => s.createParent(a, b), "parent-link": (s, a, b) => s.linkStudent(a, b), "parent-unlink": (s, a, b) => s.unlinkStudent(a, b),
  "parent-active": (s, a, b) => s.setAccountActive(a, b), "parent-reset-code": (s, a, b) => s.issueResetCode(a, b), "parent-sms-consent": (s, a, b) => s.setSmsConsent(a, b), "registration-review": (s, a, b) => Reg.review(a, b, s), "announcement-post": (s, a, b) => s.postAnnouncement(a, b),
};
exports.handler = async (event) => {
  try {
    const auth = await getAuthedUserLight(event);
    if (!auth) return R.out(401, { ok: false, error: "Not signed in." });
    const actor = { id: auth.user.id, role: auth.user.role, name: auth.user.name || auth.user.username || "" };
    let route, input;
    if (event.httpMethod === "GET") { input = event.queryStringParameters || {}; route = GET[input.action]; }
    else if (event.httpMethod === "POST") {
      if (R.crossSite(event)) return R.out(403, { ok: false, error: "Cross-site request refused." });
      input = R.parseBody(event); if (!input) return R.out(400, { ok: false, error: "Invalid request." }); route = POST[input.action];
    } else return R.out(405, { ok: false, error: "Method not allowed" });
    if (!route) return R.out(400, { ok: false, error: "Unknown action." });
    return R.out(200, Object.assign({ ok: true }, await route(R.portal(), actor, input)));
  } catch (err) {
    if (err && err.code === "42P01" && (event.queryStringParameters||{}).action === "registration-requests") return R.out(503,{ok:false,error:"Account registration is not installed on this school yet. Apply database migration 0014."});
    return R.mapError(err);
  }
};
