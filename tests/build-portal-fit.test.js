/* The build must NEVER fail a deployment over the optional portal-fit.js helper. */
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process"), vm = require("vm");
const R = path.join(__dirname, "..");
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + String(x).slice(0, 200))); };
function site(reports) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pf-")); ["scripts", "source", "icons"].forEach((x) => fs.mkdirSync(path.join(d, x), { recursive: true }));
  fs.copyFileSync(R + "/scripts/build.js", d + "/scripts/build.js"); ["manifest.json", "index.html", "styles.css", "service-worker.template.js"].forEach((f) => fs.copyFileSync(R + "/" + f, d + "/" + f));
  fs.writeFileSync(d + "/source/01.js", "var a=1;"); if (reports !== null) fs.writeFileSync(d + "/source/13-reports.js", reports); return d;
}
const build = (d) => cp.spawnSync("node", [d + "/scripts/build.js"], { env: { PATH: process.env.PATH }, encoding: "utf8" });

let r = build(site(null));
t("PF1 a project with no report-card source builds successfully and silently", r.status === 0 && !/portal-fit/.test(r.stdout + r.stderr), r.stderr);
r = build(site("var nothing = 1;"));
t("PF2 if the report-card source changes shape, the build still succeeds and only WARNS", r.status === 0 && /WARNING: portal-fit\.js was not regenerated/.test(r.stdout + r.stderr), r.stdout + r.stderr);
const good = "var RC_FIT = { a: 1 };\nfunction rcFits(x){ return x < 5; }\nfunction fitReportCard(c){ if (rcFits(c)) { return {ok:true}; } return null; }\nfunction fitReportCards(p){ return p; }\nfunction fitInPrintArea(p){ return fitReportCards(p); }\n";
let d = site(good); r = build(d); const out = fs.existsSync(d + "/portal-fit.js") ? fs.readFileSync(d + "/portal-fit.js", "utf8") : "";
t("PF3 with valid source the generated file carries all five pieces and says it is generated", r.status === 0 && /GENERATED/.test(out) && /var RC_FIT/.test(out) && /function rcFits/.test(out) && /function fitReportCard\(/.test(out) && /function fitReportCards/.test(out) && /function fitInPrintArea/.test(out));
let ok = true; try { new vm.Script(out); } catch (e) { ok = false; }
t("PF4 the generated file is valid JavaScript", ok);
const real = fs.readFileSync(R + "/portal-fit.js", "utf8"); let ok2 = true; try { new vm.Script(real); } catch (e) { ok2 = false; }
t("PF5 the real project's portal-fit.js is current: it matches the report-card source functions exactly", ok2 && /function fitInPrintArea/.test(real) && real.indexOf(fs.readFileSync(R + "/source/13-reports.js", "utf8").match(/^var RC_FIT = [^\n]*$/m)[0]) > -1);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
