/* Upgrade Phase 5 foundation - hosting adapter tests (mocked; no real Vercel/Netlify run). */
const fs = require("fs"), path = require("path"), cp = require("child_process"), zlib = require("zlib");
const Module = require("module");
const _orig = Module._load;
const STUBS = { "@neondatabase/serverless": { Pool: function () {} }, "bcryptjs": { hash: async () => "", compare: async () => false, hashSync: () => "" }, "@aws-sdk/client-s3": {} };
Module._load = function (req, ...a) { return STUBS[req] || _orig.call(this, req, ...a); };   // sandbox has no installed runtime deps; handlers are only LOADED here, never run against them
const ROOT = path.join(__dirname, "..");
const { wrap, toEvent } = require(path.join(ROOT, "platform", "vercel-adapter.js"));
let pass = 0, fail = 0;
const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };

function fakeRes() { const r = { headers: {}, statusCode: 0, body: undefined, setHeader(k, v) { r.headers[k] = v; }, end(b) { r.body = b; r.done = true; } }; return r; }
const fakeReq = (o) => Object.assign({ method: "GET", url: "/api/x", headers: {} }, o);

(async () => {
  // --- request translation ---
  let ev = toEvent(fakeReq({ url: "/api/state-get?since=7&x=a%20b", headers: { Cookie: "ladybird_session=abc", "X-Real-IP": "5.6.7.8" } }), "");
  t("V1 query string becomes queryStringParameters", ev.queryStringParameters.since === "7" && ev.queryStringParameters.x === "a b");
  t("V2 header names are lower-cased (cookie readable by _auth.js)", ev.headers.cookie === "ladybird_session=abc");
  t("V3 client IP is exposed in the field the login throttle reads", ev.headers["x-nf-client-connection-ip"] === "5.6.7.8");
  ev = toEvent(fakeReq({ method: "post", headers: { "x-vercel-forwarded-for": "9.9.9.9, 1.1.1.1" } }), "{}");
  t("V4 method upper-cased; forwarded-for first hop used", ev.httpMethod === "POST" && ev.headers["x-nf-client-connection-ip"] === "9.9.9.9");

  // --- response translation ---
  let res = fakeRes();
  await wrap(async (e) => ({ statusCode: 201, headers: { "Content-Type": "application/json", "Set-Cookie": "a=b; HttpOnly" }, body: JSON.stringify({ ok: true, m: e.httpMethod, b: e.body }) }))(fakeReq({ method: "POST", body: { hello: 1 } }), res);
  t("V5 status, headers and Set-Cookie pass through", res.statusCode === 201 && res.headers["Set-Cookie"] === "a=b; HttpOnly");
  t("V6 an already-parsed JSON body is handed over as a JSON string", JSON.parse(JSON.parse(res.body).b).hello === 1);
  t("V7 API responses default to Cache-Control: no-store", res.headers["Cache-Control"] === "no-store");
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify({ big: "x".repeat(3000) }))).toString("base64");
  res = fakeRes();
  await wrap(async () => ({ statusCode: 200, headers: { "Content-Encoding": "gzip" }, body: gz, isBase64Encoded: true }))(fakeReq(), res);
  t("V8 gzip/base64 responses (see _http.js) are sent as real bytes, not text", Buffer.isBuffer(res.body) && JSON.parse(zlib.gunzipSync(res.body)).big.length === 3000);
  res = fakeRes();
  await wrap(async () => { throw new Error("db password is hunter2"); })(fakeReq(), res);
  t("V9 an unexpected crash returns 500 with NO internal detail", res.statusCode === 500 && !/hunter2/.test(res.body));
  res = fakeRes();
  const stream = new (require("events"))(); stream.method = "POST"; stream.url = "/api/x"; stream.headers = {}; stream.destroy = () => {};
  const p = wrap(async (e) => ({ statusCode: 200, body: e.body }))(stream, res);
  stream.emit("data", Buffer.from("raw-")); stream.emit("data", Buffer.from("body")); stream.emit("end"); await p;
  t("V10 an unparsed streamed body is read in full", res.body === "raw-body");

  // --- drift guards: one Vercel function dispatches all public Netlify handlers ---
  const nf = fs.readdirSync(path.join(ROOT, "netlify", "functions")).filter((f) => f.endsWith(".js") && f[0] !== "_").map((f) => f.slice(0, -3)).sort();
  const router = require(path.join(ROOT, "platform", "vercel-router.js"));
  const routes = Object.keys(router.ROUTES).sort();
  t("V11 router allowlist covers every public Netlify function (" + nf.length + ")", JSON.stringify(nf) === JSON.stringify(routes));
  t("V12 router accepts Vercel API, legacy Netlify and catch-all route forms",
    router.resolveRoute("/api/health") === "health" &&
    router.resolveRoute("/api/state-get?since=1") === "state-get" &&
    router.resolveRoute("/.netlify/functions/health?deep=1") === "health" &&
    router.resolveRoute("/health?deep=1") === "health" &&
    router.resolveRoute("/", "health") === "health");
  t("V13 router rejects unknown, nested and traversal paths",
    router.resolveRoute("/api/not-real") === null &&
    router.resolveRoute("/api/health/extra") === null &&
    router.resolveRoute("/api/%2e%2e%2fhealth") === null &&
    router.resolveRoute("/", "../health") === null);
  t("V14a timetable endpoint is registered for Vercel and Netlify", routes.indexOf("timetable") > -1 && router.resolveRoute("/api/timetable") === "timetable" && router.resolveRoute("/.netlify/functions/timetable") === "timetable");
  t("V14f design studio endpoint is registered for Vercel and Netlify", routes.indexOf("design-studio") > -1 && router.resolveRoute("/api/design-studio") === "design-studio" && router.resolveRoute("/.netlify/functions/design-studio") === "design-studio");
  t("V14d staff messaging endpoint is registered for Vercel and Netlify", routes.indexOf("staff-messages") > -1 && router.resolveRoute("/api/staff-messages") === "staff-messages" && router.resolveRoute("/.netlify/functions/staff-messages") === "staff-messages");
  const staffMessageSource = fs.readFileSync(path.join(ROOT, "source", "35-staff-messages.js"), "utf8");
  t("V14e staff messaging UI supports scoped inbox, compose and message actions", staffMessageSource.includes("renderStaffMessagesView") && staffMessageSource.includes("sendStaffMessage") && staffMessageSource.includes("staffMessageAction"));
  const timetableSource = fs.readFileSync(path.join(ROOT, "source", "34-timetable.js"), "utf8");
  t("V14b timetable UI uses the shared routed endpoint and exposes manager draft creation", timetableSource.includes("/.netlify/functions/timetable") && timetableSource.includes("saveTimetableDraft") && timetableSource.includes("publishTimetableDraft"));
  t("V14c timetable drafts support authorized loading and editing", timetableSource.includes("editTimetableDraft") && timetableSource.includes("versionId:_ttEditingId") && timetableSource.includes("action=draft&id="));
  t("V14g new account registration and password recovery endpoints are registered for Vercel", routes.indexOf("account-registration") > -1 && router.resolveRoute("/api/account-registration") === "account-registration" && routes.indexOf("auth-reset") > -1 && router.resolveRoute("/api/auth-reset") === "auth-reset");
  t("V14 every allowlisted Netlify handler loads", routes.every((n) => {
    try { return typeof require(path.join(ROOT, "netlify", "functions", n + ".js")).handler === "function"; }
    catch (e) { console.log("  load error", n, e.message); return false; }
  }));
  const vj = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
  const functionKeys = Object.keys(vj.functions || {});
  t("V15 Vercel config declares exactly one catch-all API function", functionKeys.length === 1 && functionKeys[0] === "api/[...path].js");
  t("V16 vercel.json maps /.netlify/functions/:name -> /api/:name (browser code unchanged)", vj.rewrites.some((r) => r.source === "/.netlify/functions/:name" && r.destination === "/api/:name"));
  const nt = fs.readFileSync(path.join(ROOT, "netlify.toml"), "utf8");
  const csp = (s) => (s.match(/default-src[^"]*/) || [""])[0].trim();
  t("V17 Vercel and Netlify ship the same Content-Security-Policy", csp(JSON.stringify(vj)).replace(/\\/g, "") === csp(nt));

  // --- health endpoint ---
  const health = require(path.join(ROOT, "netlify", "functions", "health.js")).handler;
  let h = await health({ httpMethod: "GET", queryStringParameters: {} });
  const hb = JSON.parse(h.body);
  t("V18 /health answers with version and provider, and no school data", h.statusCode === 200 && hb.ok && !!hb.version && Object.keys(hb).every((k) => ["ok", "app", "version", "provider", "commit", "time"].indexOf(k) > -1));
  t("V19 /health rejects non-GET", (await health({ httpMethod: "POST" })).statusCode === 405);

  // --- stage-public: only browser files leave the repo ---
  const stage = path.join(ROOT, ".tmp-stage-test");
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts", "stage-public.js")], { env: Object.assign({}, process.env, { STAGE_DIR: ".tmp-stage-test" }), encoding: "utf8" });
  const staged = r.status === 0 ? fs.readdirSync(stage).sort() : [];
  t("V20 stage-public copies the app shell and icons", ["app.js", "icons", "index.html", "manifest.json", "service-worker.js", "styles.css", "portal.js", "portal.css"].every((f) => staged.indexOf(f) > -1));
  t("V21 stage-public never copies source, server code, db, docs, tests or env files", ["source", "netlify", "db", "docs", "tests", "scripts", ".env", "package.json", "api"].every((f) => staged.indexOf(f) === -1));
  fs.rmSync(stage, { recursive: true, force: true });

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
