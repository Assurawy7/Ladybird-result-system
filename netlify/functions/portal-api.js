/* ==========================================================================
   /.netlify/functions/portal-api         (what a signed-in parent can see; UPGRADE slice 4)
   GET ?action=children | results&studentId | report-card&studentId&sessionId&termId | fees&studentId | receipt&id
              | attendance&studentId | announcements | notifications            POST {action:"mark-read", ids:[]}
   Parent sessions only (staff cookies do nothing here). Every child id is re-checked against the parent's links.
   ========================================================================== */
"use strict";
const R = require("./_portal-runtime");

const GET = {
  children: (s, a) => s.children(a),
  results: (s, a, q) => s.results(a, q.studentId),
  "report-card": (s, a, q) => s.reportCard(a, q.studentId, q.sessionId, q.termId),
  fees: (s, a, q) => s.fees(a, q.studentId),
  receipt: (s, a, q) => s.receipt(a, q.id),
  attendance: (s, a, q) => s.attendance(a, q.studentId, { from: q.from, to: q.to }),
  timetable: (s, a, q) => s.timetable(a, q.studentId),
  announcements: (s, a) => s.announcements(a),
  notifications: (s, a) => s.notifications(a),
};

exports.handler = async (event) => {
  try {
    const auth = await R.portal().authenticate(R.tokenFrom(event));
    if (!auth) return R.out(401, { ok: false, error: "Please sign in." });
    if (auth.account.mustChangePassword) return R.out(403, { ok: false, error: "Please choose a new password first.", code: "MUST_CHANGE_PASSWORD" });
    const s = R.portal();
    if (event.httpMethod === "GET") {
      const q = event.queryStringParameters || {}; const route = GET[q.action];
      if (!route) return R.out(400, { ok: false, error: "Unknown action." });
      return R.out(200, Object.assign({ ok: true }, await route(s, auth, q)));
    }
    if (event.httpMethod === "POST") {
      if (R.crossSite(event)) return R.out(403, { ok: false, error: "Cross-site request refused." });
      const b = R.parseBody(event); if (!b) return R.out(400, { ok: false, error: "Invalid request." });
      if (b.action === "mark-read") return R.out(200, Object.assign({ ok: true }, await s.markRead(auth, b.ids)));
      return R.out(400, { ok: false, error: "Unknown action." });
    }
    return R.out(405, { ok: false, error: "Method not allowed" });
  } catch (err) { return R.mapError(err); }
};
exports._GET = GET;
