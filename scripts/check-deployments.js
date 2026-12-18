#!/usr/bin/env node
/* ==========================================================================
   scripts/check-deployments.js     (used by .github/workflows/deploy-health.yml)

   For each school descriptor in schools/*.json (files starting "_" are ignored):
     1. waits (up to --wait seconds) until the live site's /build-info.json reports the expected commit,
     2. calls /.netlify/functions/health?deep=1  (that school's OWN database answers SELECT 1),
     3. prints one result per school. A problem at one school never stops the others.

   Metadata only: version, commit, up/down. It never asks for, receives or prints school records or secrets.

   Usage:
     node scripts/check-deployments.js [--school slug] [--expect-sha <sha>] [--wait 600] [--json out.json]
   Exit code: 0 = every checked school healthy and current, 1 = at least one problem (after all were checked).
   ========================================================================== */
"use strict";
const fs = require("fs");
const path = require("path");

function loadSchools(dir) {
  if (!fs.existsSync(dir)) return [];
  const rows = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f[0] !== "_").sort().map((f) => {
    let d;
    try { d = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); }
    catch (e) { return { slug: f.replace(/\.json$/, ""), error: "invalid JSON in " + f }; }
    const bad = [];
    if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(String(d.slug || ""))) bad.push("slug must be lowercase letters, digits, dashes");
    if (!/^https:\/\/[^\s/]+(\/)?$/.test(String(d.url || ""))) bad.push("url must be an https:// site address with no path");
    if (["netlify", "vercel", "other"].indexOf(d.provider) === -1) bad.push("provider must be netlify, vercel or other");
    if (JSON.stringify(d).match(/postgres(ql)?:\/\/|password|secret|token|api[_-]?key/i)) bad.push("descriptor looks like it contains a secret - remove it");
    return bad.length ? { slug: d.slug || f, error: bad.join("; ") } : Object.assign({ branch: "main", enabled: true }, d);
  });
  // Duplicate slugs make targeted checks ambiguous; duplicate URLs can map
  // two school identities to one deployment. Reject both before any request.
  const counts = (key) => rows.reduce((m, r) => {
    if (!r.error && r[key]) { const v = String(r[key]).toLowerCase().replace(/\/$/, ""); m[v] = (m[v] || 0) + 1; }
    return m;
  }, {});
  const slugCounts = counts("slug"), urlCounts = counts("url");
  rows.forEach((r) => {
    if (r.error) return;
    const problems = [];
    if (slugCounts[String(r.slug).toLowerCase()] > 1) problems.push("duplicate school slug: " + r.slug);
    if (urlCounts[String(r.url).toLowerCase().replace(/\/$/, "")] > 1) problems.push("duplicate deployment URL: " + r.url);
    if (problems.length) r.error = problems.join("; ");
  });
  return rows;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(fetchFn, url, timeoutMs) {
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeoutMs || 15000);
  try {
    const res = await fetchFn(url, { signal: ctl.signal, headers: { "Cache-Control": "no-cache" } });
    let body = null; try { body = await res.json(); } catch (e) { /* not json */ }
    return { status: res.status, body };
  } finally { clearTimeout(timer); }
}

/** Check one school. Never throws. */
async function checkSchool(school, opts) {
  opts = opts || {};
  const fetchFn = opts.fetch || fetch;
  const base = String(school.url).replace(/\/$/, "");
  const r = { slug: school.slug, name: school.name || school.slug, provider: school.provider, url: school.url, checkedAt: new Date().toISOString(), status: "unreachable", version: null, commit: null, dbOk: null, detail: "" };
  if (school.error) { r.status = "invalid"; r.detail = school.error; return r; }
  if (school.enabled === false) { r.status = "skipped"; r.detail = "disabled in descriptor"; return r; }
  const deadline = Date.now() + (opts.waitMs || 0);
  const expect = (opts.expectSha || "").slice(0, 12);
  try {
    let info;
    for (;;) {
      info = await getJson(fetchFn, base + "/build-info.json").catch(() => ({ status: 0, body: null }));
      const live = info.body && String(info.body.commit || "").slice(0, 12);
      if (!expect || (live && live === expect) || Date.now() >= deadline) break;
      await sleep(opts.intervalMs == null ? 15000 : opts.intervalMs);
    }
    if (info.body) { r.version = info.body.version || null; r.commit = info.body.commit ? String(info.body.commit).slice(0, 12) : null; }
    const health = await getJson(fetchFn, base + "/.netlify/functions/health?deep=1");
    if (health.status === 0 || !health.body) { r.status = "unreachable"; r.detail = "health endpoint did not answer (HTTP " + health.status + ")"; return r; }
    r.dbOk = health.body.db === true;
    if (!r.version && health.body.version) r.version = health.body.version;
    // The Netlify-compatible route is intentionally rewritten by Vercel, but
    // the health payload still identifies the actual host provider. Catch a
    // school descriptor accidentally pointing at another provider's project.
    if (health.body.provider && health.body.provider !== school.provider) {
      r.status = "unhealthy";
      r.detail = "provider mismatch: descriptor says " + school.provider + " but live host reports " + health.body.provider;
      return r;
    }
    if (health.body.app && health.body.app !== "ladybird") {
      r.status = "unhealthy";
      r.detail = "unexpected application identity: " + String(health.body.app);
      return r;
    }
    if (health.status !== 200 || health.body.ok !== true) { r.status = "unhealthy"; r.detail = r.dbOk === false ? (health.body.dbErrorCode === "database_not_configured" ? "database not configured on this deployment" : health.body.dbErrorCode === "database_unavailable" ? "database connection failed" : "database check failed") : "health returned HTTP " + health.status; return r; }
    if (expect && r.commit !== expect) { r.status = "stale"; r.detail = "live commit " + (r.commit || "unknown") + " is not the pushed commit " + expect; return r; }
    r.status = "ok"; r.detail = expect ? "up to date" : "healthy";
    return r;
  } catch (e) {
    r.status = "unreachable"; r.detail = "request failed: " + (e && e.name === "AbortError" ? "timed out" : (e && e.message) || "error");
    return r;
  }
}

function renderTable(results) {
  const icon = { ok: "OK", stale: "STALE", unhealthy: "UNHEALTHY", unreachable: "UNREACHABLE", invalid: "INVALID", skipped: "SKIPPED" };
  const rows = results.map((x) => "| " + [x.slug, x.provider, icon[x.status] || x.status, x.version || "-", x.commit || "-", x.dbOk === null ? "-" : (x.dbOk ? "yes" : "NO"), x.detail || ""].join(" | ") + " |");
  return ["| School | Host | Status | Version | Commit | Own DB reachable | Detail |", "|---|---|---|---|---|---|---|"].concat(rows).join("\n");
}
const isProblem = (r) => ["unhealthy", "unreachable", "stale", "invalid"].indexOf(r.status) > -1;

async function main() {
  const argv = process.argv.slice(2);
  const arg = (n, d) => { const i = argv.indexOf("--" + n); return i > -1 ? argv[i + 1] : d; };
  let schools = loadSchools(path.join(__dirname, "..", "schools"));
  if (arg("school")) schools = schools.filter((s) => s.slug === arg("school"));
  if (!schools.length) { console.log("No school descriptors to check."); process.exit(0); }
  // independent: all schools are checked concurrently; one failure cannot affect another
  const results = await Promise.all(schools.map((s) => checkSchool(s, { expectSha: arg("expect-sha", ""), waitMs: Number(arg("wait", "0")) * 1000 })));
  console.log(renderTable(results));
  if (arg("json")) fs.writeFileSync(arg("json"), JSON.stringify(results, null, 2));
  process.exit(results.some(isProblem) ? 1 : 0);
}
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { loadSchools, checkSchool, renderTable, isProblem };
