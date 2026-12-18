/* scripts/schema-readiness.js: logic tests with a FAKE client (no PostgreSQL in this sandbox). */
"use strict";
const path = require("path");
const R = require("../scripts/schema-readiness.js");
let pass = 0, fail = 0;
const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const DIR = path.join(__dirname, "..", "db", "migrations");

function fake(world) {   // world: { tables:Set, columns:Set("t.c"), triggers:Set, tracking:null|[versions] }
  const log = [];
  return { log, query: async (sql, p) => {
    log.push(sql);
    if (/to_regclass\('public\.schema_migrations'\)/.test(sql)) return { rows: [{ t: world.tracking ? "schema_migrations" : null }] };
    if (/FROM schema_migrations/.test(sql)) return { rows: (world.tracking || []).map((v) => ({ version: v })) };
    if (/to_regclass\(\$1\)/.test(sql)) return { rows: [{ t: world.tables.has(p[0].replace("public.", "")) ? p[0] : null }] };
    if (/information_schema\.columns/.test(sql)) return { rows: world.columns.has(p[0] + "." + p[1]) ? [{}] : [] };
    if (/pg_trigger/.test(sql)) return { rows: world.triggers.has(p[0]) ? [{}] : [] };
    throw new Error("unexpected SQL: " + sql);
  } };
}
const d9 = R.describeMigration(require("fs").readFileSync(path.join(DIR, "0009_timetable_versions_and_slots.sql"), "utf8"));
t("R1 parser finds 0009 tables and triggers", d9.tables.includes("tt_versions") && d9.tables.includes("tt_slots") && d9.triggers.includes("tt_slots_no_time_overlap"));
const d8 = R.describeMigration(require("fs").readFileSync(path.join(DIR, "0008_sync_operation_idempotency.sql"), "utf8"));
t("R2 parser finds 0008's added columns (the ones the save guard depends on)", d8.columns.some((c) => c.table === "sync_ops_applied" && c.column === "request_hash") && d8.columns.some((c) => c.column === "response"));

(async () => {
  // a pre-slice database: baseline tables only, no tracking table
  const baseline = new Set(["audit_events", "sync_ops_applied", "app_meta"]);
  let c = fake({ tables: baseline, columns: new Set(), triggers: new Set(), tracking: null });
  let rep = await R.assess(c, DIR);
  const st = (v) => rep.migrations.find((m) => m.version === v).state;
  t("R3 no tracking table is reported as absent, not created", rep.tracking.exists === false);
  t("R4 0009/0010/0011 are ABSENT on a baseline database", ["0009", "0010", "0011"].every((v) => st(v) === "ABSENT"));
  t("R4b 0008 on a baseline database is ADDITIVE-PENDING (legacy table present, new columns missing) - not a false PARTIAL alarm", st("0008") === "ADDITIVE-PENDING" && !/WARNING: PARTIAL/.test(R.render(rep)));
  t("R5 every query issued is a SELECT (strictly read-only)", c.log.every((q) => /^\s*SELECT/i.test(q)));
  t("R6 no DDL/DML keywords in any issued query", !c.log.some((q) => /\b(CREATE|ALTER|INSERT|UPDATE|DELETE|DROP|TRUNCATE)\b/i.test(q)));

  // 0009 half applied => PARTIAL must be flagged loudly
  c = fake({ tables: new Set([...baseline, "tt_versions"]), columns: new Set(), triggers: new Set(), tracking: ["0001"] });
  rep = await R.assess(c, DIR);
  t("R7 a half-applied migration is PARTIAL and produces a warning", rep.migrations.find((m) => m.version === "0009").state === "PARTIAL" && /WARNING: PARTIAL/.test(R.render(rep)));
  t("R8 recorded-as-applied comes from the tracking table when it exists", rep.migrations.find((m) => m.version === "0001").recordedAsApplied === true && rep.migrations.find((m) => m.version === "0009").recordedAsApplied === false);

  // fully migrated
  const all = new Set(), cols = new Set(), trg = new Set();
  for (const f of require("fs").readdirSync(DIR).filter((x) => /\.sql$/.test(x))) { const d = R.describeMigration(require("fs").readFileSync(path.join(DIR, f), "utf8")); d.tables.forEach((x) => all.add(x)); d.columns.forEach((x) => cols.add(x.table + "." + x.column)); d.triggers.forEach((x) => trg.add(x)); }
  c = fake({ tables: all, columns: cols, triggers: trg, tracking: ["0001", "0002", "0003", "0004", "0005", "0006", "0007", "0008", "0009", "0010", "0011"] });
  rep = await R.assess(c, DIR);
  t("R9 a fully migrated database reports every object-bearing migration COMPLETE", rep.migrations.every((m) => m.state === "COMPLETE" || m.state === "NO-OBJECTS"));
  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
