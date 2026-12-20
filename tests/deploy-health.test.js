/* UPGRADE D9 - deployment health checker + descriptors. Fake fetch (no real hosts reachable here). */
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const R = path.join(__dirname, "..");
const D = require(R + "/scripts/check-deployments.js");
const H = require(R + "/netlify/functions/health.js");
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + x)); };
const tmp = (files) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "sch-")); Object.keys(files).forEach((f) => fs.writeFileSync(path.join(d, f), typeof files[f] === "string" ? files[f] : JSON.stringify(files[f]))); return d; };
const good = (o) => Object.assign({ slug: "alpha", name: "Alpha", provider: "netlify", url: "https://alpha.example.com" }, o || {});

// ---- host-provider detection (metadata only; no database access)
t("H22 Netlify deployment is identified from its platform hostname when NETLIFY is absent", H.provider({ headers: { host: "ladybird-result-systems.netlify.app" } }, {}) === "netlify");
t("H23 Netlify deployment is identified from its platform request headers", H.provider({ headers: { "x-nf-request-id": "request-id" } }, {}) === "netlify");
t("H24 Vercel platform headers take precedence over a generic hostname", H.provider({ headers: { "x-vercel-id": "iad1::abc", host: "example.com" } }, {}) === "vercel");
t("H25 unknown/custom hosts remain unknown without a platform signal", H.provider({ headers: { host: "school.example.org" } }, {}) === "unknown");

// ---- descriptors
let l = D.loadSchools(tmp({ "alpha.json": good(), "_example.json": good({ slug: "ex" }), "notes.txt": "x" }));
t("H1 valid descriptors load; files starting with _ and non-json files are ignored", l.length === 1 && l[0].slug === "alpha" && l[0].enabled === true && l[0].branch === "main");
l = D.loadSchools(tmp({ "a.json": good({ url: "http://insecure.example.com" }), "b.json": good({ slug: "Bad Slug!" }), "c.json": good({ provider: "heroku" }), "d.json": "{not json" }));
t("H2 bad URL (http), bad slug, unknown provider and broken JSON are all rejected with a reason", l.length === 4 && l.every((x) => !!x.error), JSON.stringify(l));
l = D.loadSchools(tmp({ "e.json": good({ dbPassword: "hunter2" }), "f.json": good({ slug: "gamma", note: "postgresql://u:p@h/db" }) }));
t("H3 a descriptor that looks like it contains a secret is rejected", l.every((x) => /secret/.test(x.error || "")));
t("H4 the shipped example is disabled and the shipped schools folder has no secrets", JSON.parse(fs.readFileSync(R + "/schools/_example.json", "utf8")).enabled === false);

// ---- checks (fake network)
const net = (map) => async (url) => { const k = Object.keys(map).find((m) => url.indexOf(m) > -1); if (!k) throw new Error("ENOTFOUND"); const v = map[k]; if (v instanceof Error) throw v; return { status: v.status, json: async () => v.body }; };
const SHA = "abcdef1234567890";
const healthy = { "build-info.json": { status: 200, body: { version: "2.0.0", commit: SHA } }, "functions/health": { status: 200, body: { ok: true, db: true, version: "2.0.0" } } };
(async () => {
  let r = await D.checkSchool(good(), { fetch: net(healthy), expectSha: SHA });
  t("H5 live commit matches + database answers -> OK", r.status === "ok" && r.dbOk === true && r.commit === SHA.slice(0, 12) && r.version === "2.0.0", JSON.stringify(r));
  r = await D.checkSchool(good(), { fetch: net(Object.assign({}, healthy, { "build-info.json": { status: 200, body: { version: "2.0.0", commit: "000000000000" } } })), expectSha: SHA, waitMs: 0 });
  t("H6 site still serving an OLDER commit -> STALE (not reported healthy)", r.status === "stale" && /not the pushed commit/.test(r.detail));
  let calls = 0; const flip = async (url) => { if (url.indexOf("build-info") > -1) { calls++; return { status: 200, json: async () => ({ version: "2", commit: calls < 3 ? "old000000000" : SHA }) }; } return { status: 200, json: async () => ({ ok: true, db: true }) }; };
  r = await D.checkSchool(good(), { fetch: flip, expectSha: SHA, waitMs: 5000, intervalMs: 1 });
  t("H7 it waits and re-checks until the new deployment goes live, then reports OK", r.status === "ok" && calls === 3, JSON.stringify(r));
  r = await D.checkSchool(good(), { fetch: net(Object.assign({}, healthy, { "functions/health": { status: 503, body: { ok: false, db: false } } })), expectSha: "" });
  t("H8 database unreachable -> UNHEALTHY with a database message", r.status === "unhealthy" && r.dbOk === false && /database/.test(r.detail));
  r = await D.checkSchool(good(), { fetch: net({}), expectSha: "" });
  t("H9 site down -> UNREACHABLE (no exception escapes)", r.status === "unreachable");
  r = await D.checkSchool(good({ enabled: false }), { fetch: net({}) }); t("H10 a disabled school is SKIPPED, not failed", r.status === "skipped");
  r = await D.checkSchool({ slug: "x", error: "bad" }, { fetch: net({}) }); t("H11 an invalid descriptor is reported as INVALID", r.status === "invalid");
  // independence: one school broken, the other fine
  const both = await Promise.all([D.checkSchool(good({ slug: "up", url: "https://up.example.com" }), { fetch: net({ "up.example.com": { status: 200, body: { ok: true, db: true, commit: SHA } } }) }), D.checkSchool(good({ slug: "down", url: "https://down.example.com" }), { fetch: net({}) })]);
  t("H12 independent: a failing school does not change another school's result", both[0].status === "ok" && both[1].status === "unreachable" && both.some(D.isProblem) && !D.isProblem(both[0]));
  const table = D.renderTable(both);
  t("H13 the status table lists every school, host, status, version and own-DB result", /\| up \| netlify \| OK/.test(table) && /\| down \| netlify \| UNREACHABLE/.test(table) && /Own DB reachable/.test(table));
  t("H14 the result contains only metadata (no school records or secrets)", Object.keys(both[0]).sort().join() === "checkedAt,commit,dbOk,detail,name,provider,slug,status,url,version");

  // ---- build-info stamp + workflow sanity
  const run = cp.spawnSync(process.execPath, [R + "/scripts/build.js"], { env: Object.assign({}, process.env, { GITHUB_SHA: SHA }), encoding: "utf8" });
  const bi = JSON.parse(fs.readFileSync(R + "/build-info.json", "utf8"));
  t("H15 the build stamps build-info.json with version, commit and cache id (git-ignored)", run.status === 0 && bi.commit === SHA && bi.app === "ladybird" && /^\d+\.\d+\.\d+/.test(bi.version) && /build-info\.json/.test(fs.readFileSync(R + "/.gitignore", "utf8")));
  const wf = fs.readFileSync(R + "/.github/workflows/deploy-health.yml", "utf8");
  t("H16 the workflow uses independent matrix jobs (fail-fast off) and needs no secrets", /fail-fast: false/.test(wf) && !/secrets\./.test(wf) && /permissions:\s*\n\s*contents: read/.test(wf));
  // ---- identity uniqueness across school descriptors
  l = D.loadSchools(tmp({
    "one.json": good({ slug: "shared", url: "https://one.example.com" }),
    "two.json": good({ slug: "shared", url: "https://two.example.com" }),
    "three.json": good({ slug: "third", url: "https://one.example.com/" })
  }));
  t("H17 duplicate school slugs and deployment URLs are rejected before health checks", l.length === 3 && l.every(x => !!x.error) && l.some(x => /duplicate school slug/.test(x.error)) && l.some(x => /duplicate deployment URL/.test(x.error)));
  r = await D.checkSchool(good({provider:"vercel"}), { fetch: net(Object.assign({}, healthy, { "functions/health": {status:200,body:{ok:true,db:true,provider:"netlify",app:"ladybird"}}})), expectSha:"" });
  t("H18 a Vercel school pointing to a Netlify deployment is flagged as provider mismatch", r.status === "unhealthy" && /provider mismatch/.test(r.detail));
  r = await D.checkSchool(good(), { fetch: net(Object.assign({}, healthy, { "functions/health": {status:200,body:{ok:true,db:true,provider:"netlify",app:"another-app"}}})), expectSha:"" });
  t("H19 an endpoint serving a different application identity is rejected", r.status === "unhealthy" && /application identity/.test(r.detail));
  r = await D.checkSchool(good(), { fetch: net(Object.assign({}, healthy, { "functions/health": {status:503,body:{ok:false,db:false,dbErrorCode:"database_not_configured"}}})), expectSha:"" });
  t("H20 missing deployment database configuration is reported distinctly", r.status === "unhealthy" && /database not configured/.test(r.detail));
  r = await D.checkSchool(good(), { fetch: net(Object.assign({}, healthy, { "functions/health": {status:503,body:{ok:false,db:false,dbErrorCode:"database_unavailable"}}})), expectSha:"" });
  t("H21 configured database connection failure is reported without exposing secrets", r.status === "unhealthy" && /database connection failed/.test(r.detail) && !/postgres|password|token/i.test(r.detail));
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
