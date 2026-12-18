/* ==========================================================================
   GET /.netlify/functions/health            -> shallow: is this deployment alive, which version?
   GET /.netlify/functions/health?deep=1     -> also: can it reach ITS OWN database? (SELECT 1)
   Returns NO school data: only version, host provider and booleans. Safe for
   deployment monitoring and the multi-school health-check workflow.
   ========================================================================== */
"use strict";
const pkg = require("../../package.json");

function provider() {
  if (process.env.VERCEL) return "vercel";
  if (process.env.NETLIFY) return "netlify";
  return "unknown";
}
function commit() {
  return (process.env.COMMIT_REF || process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 12) || null;
}

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") return { statusCode: 405, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ok: false, error: "Method not allowed" }) };
  const out = { ok: true, app: "ladybird", version: pkg.version, provider: provider(), commit: commit(), time: new Date().toISOString() };
  if ((event.queryStringParameters || {}).deep === "1") {
    try { const { query } = require("./_db"); await query("SELECT 1"); out.db = true; }
    catch (e) { out.db = false; out.ok = false; out.dbErrorCode = process.env.DATABASE_URL ? "database_unavailable" : "database_not_configured"; }
  }
  return { statusCode: out.ok ? 200 : 503, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(out) };
};
