/* ==========================================================================
   GET /.netlify/functions/health            -> shallow: is this deployment alive, which version?
   GET /.netlify/functions/health?deep=1     -> also: can it reach ITS OWN database? (SELECT 1)
   Returns NO school data: only version, host provider and booleans. Safe for
   deployment monitoring and the multi-school health-check workflow.
   ========================================================================== */
"use strict";
const pkg = require("../../package.json");

/**
 * Netlify does not expose NETLIFY consistently in every Functions runtime.
 * Prefer platform environment flags, then platform request headers/hostname.
 * This is diagnostic metadata only; it is never used for authorization.
 */
function provider(event, env) {
  env = env || process.env;
  if (env.VERCEL) return "vercel";
  if (env.NETLIFY) return "netlify";
  const headers = (event && event.headers) || {};
  const get = (name) => {
    const key = Object.keys(headers).find((k) => k.toLowerCase() === name);
    return key ? String(headers[key] || "") : "";
  };
  if (get("x-vercel-id")) return "vercel";
  if (get("x-nf-request-id") || get("x-nf-site-id")) return "netlify";
  let host = get("host") || get(":authority");
  if (!host && event && event.rawUrl) {
    try { host = new URL(event.rawUrl).hostname; } catch (_) { /* ignore malformed URL */ }
  }
  host = String(host || "").toLowerCase().split(":")[0];
  if (host.endsWith(".vercel.app")) return "vercel";
  if (host.endsWith(".netlify.app")) return "netlify";
  return "unknown";
}
function commit() {
  return (process.env.COMMIT_REF || process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 12) || null;
}

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") return { statusCode: 405, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ok: false, error: "Method not allowed" }) };
  const out = { ok: true, app: "ladybird", version: pkg.version, provider: provider(event), commit: commit(), time: new Date().toISOString() };
  if ((event.queryStringParameters || {}).deep === "1") {
    try { const { query } = require("./_db"); await query("SELECT 1"); out.db = true; }
    catch (e) { out.db = false; out.ok = false; out.dbErrorCode = process.env.DATABASE_URL ? "database_unavailable" : "database_not_configured"; }
  }
  return { statusCode: out.ok ? 200 : 503, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(out) };
};

exports.provider = provider;
