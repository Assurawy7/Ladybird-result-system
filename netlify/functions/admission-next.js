/* ==========================================================================
   GET /.netlify/functions/admission-next?count=N      (1 <= N <= 500)
   Reserves the next N admission numbers atomically (a database counter), so two staff
   members adding students at the same moment can never receive the same number.
   Allowed: whole-school roles and active Form Teachers (the people who can add students).
   Gaps are possible (a reserved number that is never used) - that is normal and harmless.
   If the counter table does not exist yet (migration 0002 not applied) it answers 503 with
   fallback:true and the app keeps working with its older numbering.
   ========================================================================== */
"use strict";
const { query } = require("./_db");
const { getAuthedUserLight } = require("./_auth");
const { isFormTeacherAnywhere } = require("./_media-authz");
const A = require("./_admission");

const WHOLE = ["SUPER_ADMIN", "ADMIN", "PRINCIPAL", "ACADEMIC_SUPERVISOR"];
const out = (statusCode, obj) => ({ statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(obj) });

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") return out(405, { ok: false, error: "Method not allowed" });
  const count = Math.floor(Number((event.queryStringParameters || {}).count || 1));
  if (!Number.isFinite(count) || count < 1 || count > 500) return out(400, { ok: false, error: "count must be between 1 and 500." });
  try {
    const auth = await getAuthedUserLight(event);
    if (!auth) return out(401, { ok: false, error: "Not signed in." });
    if (WHOLE.indexOf(auth.user.role) === -1 && !(await isFormTeacherAnywhere(auth.user.id))) {
      return out(403, { ok: false, error: "You are not allowed to add students." });
    }
    const sch = await query("SELECT state->'school'->>'admissionPrefix' AS p, state->'school'->>'name' AS n FROM school_state WHERE id = 1");
    const prefix = A.derivePrefix(sch.rows[0] && sch.rows[0].p, sch.rows[0] && sch.rows[0].n);
    const year = A.yy(new Date());
    let res;
    try {
      res = await query(
        "INSERT INTO admission_counters (counter_key, last_n) VALUES ($1, $2) " +
        "ON CONFLICT (counter_key) DO UPDATE SET last_n = admission_counters.last_n + $2, updated_at = NOW() RETURNING last_n",
        [A.counterKey(prefix, year), count]
      );
    } catch (e) {
      if (e && e.code === "42P01") return out(503, { ok: false, fallback: true, error: "Admission numbering is not set up on this school yet." });
      throw e;
    }
    const last = Number(res.rows[0].last_n);
    const numbers = [];
    for (let n = last - count + 1; n <= last; n++) numbers.push(A.formatNumber(prefix, year, n));
    return out(200, { ok: true, numbers });
  } catch (err) {
    console.error("admission-next error", err);
    return out(500, { ok: false, error: "Could not reach the database." });
  }
};
