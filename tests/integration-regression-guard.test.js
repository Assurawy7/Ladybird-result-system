/* Guards against the silent feature losses found when integrating Slices 5-8:
   - Slice 7 lost the timetable Print / Save-as-PDF feature (function, button, CSS)
   - Slice 8 lost the role-based dashboard widget designer (UI + dashboard wiring)
   - Slice 8 lost the CSS that makes the receipt accent / compact density visible
   Static cross-layer checks: each piece must exist AND the layers must agree. */
"use strict";
const fs = require("fs"), path = require("path");
const R = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
let pass = 0, fail = 0;
const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const tt = R("source/34-timetable.js"), css = R("styles.css"), dash = R("source/07-dashboard.js"), studio = R("source/36-design-studio.js"),
  hist = R("source/37-design-version-history.js"), fees = R("source/30-fees.js"), server = R("netlify/functions/_design-service.js");

t("G1 timetable: printTimetable() exists and is reachable from a visible button", /function printTimetable\s*\(/.test(tt) && /onclick="printTimetable\(\)"/.test(tt));
t("G2 timetable print CSS exists inside @media print", /@media print\{[^}]*#print-area \.timetable-print-sheet/.test(css.replace(/\n/g, "")));
t("G3 receipt: JS emits --receipt-accent AND the stylesheet consumes it", /--receipt-accent/.test(fees) && /var\(--receipt-accent\)/.test(css));
t("G4 receipt: JS emits rcpt-compact AND the stylesheet styles it", /rcpt-compact/.test(fees) && /\.receipt-sheet\.rcpt-compact/.test(css));
t("G5 dashboard designer functions are defined", ["normalizeLadybirdDashboardLayouts", "ladybirdDashboardWidgetVisible", "renderLadybirdDashboardDesigner", "saveLadybirdDashboardLayouts"].every((f) => new RegExp("function " + f + "\\s*\\(").test(studio)));
t("G6 the Design Studio page renders the designer and a save control", /renderLadybirdDashboardDesigner\(\)/.test(studio.split("function renderDesignStudio")[1] || "") && /saveLadybirdDashboardLayouts\(\)/.test(studio));
t("G7 the dashboards actually consult the widget settings", (dash.match(/ladybirdDashboardWidgetVisible\(/g) || []).length >= 8);
t("G8 design version history publishes and restores dashboard layouts", /dashboardLayouts:normalizeLadybirdDashboardLayouts/.test(hist) && (hist.match(/state\.school\.dashboardLayouts=data\.config\.dashboardLayouts/g) || []).length === 2);

// client widget ids must equal the server allow-list, role by role
function clientWidgets() {
  const m = studio.match(/var LADYBIRD_DASHBOARD_WIDGETS=(\{.*?\});\s*function/s); const out = {}; if (!m) return out;
  for (const r of m[1].matchAll(/([A-Z]+):\[(.*?)\]/g)) out[r[1]] = [...r[2].matchAll(/id:"(\w+)"/g)].map((x) => x[1]);
  return out;
}
function serverWidgets() {
  const m = server.match(/const allowed=(\{.*?\});/s); const out = {}; if (!m) return out;
  for (const r of m[1].matchAll(/([A-Z]+):\[(.*?)\]/g)) out[r[1]] = [...r[2].matchAll(/"(\w+)"/g)].map((x) => x[1]);
  return out;
}
t("G9 client widget ids == server allow-list for every role (no drift between layers)", Object.keys(clientWidgets()).length > 0 && JSON.stringify(clientWidgets()) === JSON.stringify(serverWidgets()));
t("G10 every widget id is referenced by a dashboard visibility check (no dead toggles)", Object.entries(clientWidgets()).every(([role, ids]) => ids.every((id) => new RegExp('ladybirdDashboardWidgetVisible\\((user\\.role|"' + role + '"),\\s*"' + id + '"').test(dash))));
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
