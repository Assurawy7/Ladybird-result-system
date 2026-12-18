/* Migration framework tests - FAKE client (no real Postgres available in this sandbox). */
const fs = require("fs"), os = require("os"), path = require("path");
const M = require("../scripts/migrate.js");
let pass = 0, fail = 0;
const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const quiet = () => {};

function fakeClient() {
  const c = { applied: {}, log: [], sqlRun: [], failOn: null, schemaRows: [{ state: { school: { name: "X" } }, revision: 5, updated_at: "t" }], inTx: false };
  c.query = async (sql, p) => {
    c.log.push(sql.split("\n")[0].slice(0, 60));
    if (/^BEGIN/.test(sql)) { c.inTx = true; c.pendingApplied = {}; return { rows: [] }; }
    if (/^COMMIT/.test(sql)) { Object.assign(c.applied, c.pendingApplied); c.inTx = false; return { rows: [] }; }
    if (/^ROLLBACK/.test(sql)) { c.pendingApplied = {}; c.inTx = false; return { rows: [] }; }
    if (/CREATE TABLE IF NOT EXISTS schema_migrations/.test(sql)) { c.trackingCreated = true; return { rows: [] }; }
    if (/to_regclass\('public\.schema_migrations'\)/.test(sql)) return { rows: [{ t: (c.trackingCreated || Object.keys(c.applied).length) ? "schema_migrations" : null }] };
    if (/SELECT version, name, checksum FROM schema_migrations/.test(sql)) return { rows: Object.keys(c.applied).sort().map((v) => c.applied[v]) };
    if (/pg_advisory_xact_lock/.test(sql)) return { rows: [] };
    if (/SELECT 1 FROM schema_migrations WHERE version/.test(sql)) return { rows: c.applied[p[0]] ? [{}] : [] };
    if (/INSERT INTO schema_migrations/.test(sql)) { c.pendingApplied[p[0]] = { version: p[0], name: p[1], checksum: p[2] }; return { rows: [] }; }
    if (/FROM school_state WHERE id = 1/.test(sql)) return { rows: c.schemaRows };
    if (c.failOn && sql.indexOf(c.failOn) > -1) throw new Error("boom");
    c.sqlRun.push(sql); return { rows: [] };
  };
  return c;
}
function tmpDir(files) { const d = fs.mkdtempSync(path.join(os.tmpdir(), "mig-")); Object.keys(files).forEach((f) => fs.writeFileSync(path.join(d, f), files[f])); return d; }
const opts = (dir, extra) => Object.assign({ dir, log: quiet, backupDir: path.join(dir, "bk") }, extra || {});

(async () => {
  // real migration shipped in the repo
  const real = M.listMigrations(path.join(__dirname, "..", "db", "migrations"));
  t("M1 the shipped migrations are named correctly and non-empty", real.length >= 1 && real.every((f) => f.sql.length > 50));
  t("M2 the shipped migrations are classified NON-destructive by the safety check", real.every((f) => M.destructiveReasons(f.sql).length === 0));
  t("M3 the shipped migration touches no existing table (only creates new ones)", real.every((f) => !/ALTER\s+TABLE\s+(school_state|media|sessions|login_attempts)/i.test(f.sql)));

  // fresh database
  let d = tmpDir({ "0001_a.sql": "CREATE TABLE IF NOT EXISTS a(id int);", "0002_b.sql": "CREATE TABLE IF NOT EXISTS b(id int);" });
  let c = fakeClient(); let r = await M.runMigrations(c, opts(d));
  t("M4 pending migrations apply in order", JSON.stringify(r.applied) === JSON.stringify(["0001_a.sql", "0002_b.sql"]));
  t("M5 a snapshot of the school record is written BEFORE changes", fs.readdirSync(path.join(d, "bk")).length === 1 && JSON.parse(fs.readFileSync(path.join(d, "bk", fs.readdirSync(path.join(d, "bk"))[0]), "utf8")).state.school.name === "X");
  t("M6 snapshot file is private (mode 600)", (fs.statSync(path.join(d, "bk", fs.readdirSync(path.join(d, "bk"))[0])).mode & 0o077) === 0);
  r = await M.runMigrations(c, opts(d));
  t("M7 running again applies nothing (idempotent)", r.applied.length === 0);

  // dry-run / status change nothing
  c = fakeClient(); r = await M.runMigrations(c, opts(d, { dryRun: true }));
  t("M8 --dry-run lists pending work and executes none of it", r.pending.length === 2 && c.sqlRun.length === 0 && !fs.existsSync(path.join(d, "bk2")));
  r = await M.runMigrations(c, opts(d, { status: true }));
  t("M9 --status reports without applying", r.pending.length === 2 && c.sqlRun.length === 0);
  t("M9a --status on a database with no tracking table creates nothing (read-only)", !c.trackingCreated);
  c = fakeClient(); await M.runMigrations(c, opts(d, { dryRun: true }));
  t("M9b --dry-run creates nothing either (read-only)", !c.trackingCreated && c.sqlRun.length === 0);
  c = fakeClient(); await M.runMigrations(c, opts(d)); const afterApply = Object.keys(c.applied).length;
  r = await M.runMigrations(c, opts(d, { status: true }));
  t("M9c --status after apply reads the existing tracking table and reports nothing pending", afterApply === 2 && r.pending.length === 0);

  // history protection
  c = fakeClient(); await M.runMigrations(c, opts(d));
  fs.writeFileSync(path.join(d, "0001_a.sql"), "CREATE TABLE IF NOT EXISTS a(id int, extra int);");
  let err = null; try { await M.runMigrations(c, opts(d)); } catch (e) { err = e; }
  t("M10 editing an already-applied migration is refused", err && /safety check/.test(err.message) && /CHECKSUM/.test(err.problems[0]));
  d = tmpDir({ "0002_b.sql": "SELECT 1;" }); c = fakeClient(); await M.runMigrations(c, opts(d));
  fs.writeFileSync(path.join(d, "0001_old.sql"), "SELECT 2;"); err = null;
  try { await M.runMigrations(c, opts(d)); } catch (e) { err = e; }
  t("M11 a new migration older than the newest applied one is refused (out of order)", err && /OUT OF ORDER/.test(err.problems[0]));
  fs.unlinkSync(path.join(d, "0002_b.sql")); fs.unlinkSync(path.join(d, "0001_old.sql")); err = null;
  try { await M.runMigrations(c, opts(d)); } catch (e) { err = e; }
  t("M12 an applied migration whose file vanished is reported", err && /MISSING FILE/.test(err.problems[0]));

  // destructive protection
  const bad = { "0001_x.sql": "DROP TABLE students;", "0001_y.sql": "TRUNCATE school_state;", "0001_z.sql": "DELETE FROM sessions;", "0001_w.sql": "ALTER TABLE t DROP COLUMN c;", "0001_v.sql": "UPDATE school_state SET revision = 0;" };
  let allRefused = true;
  for (const f of Object.keys(bad)) { const dd = tmpDir({ [f]: bad[f] }); const cc = fakeClient(); let e2 = null; try { await M.runMigrations(cc, opts(dd, { allowDestructive: true, backupConfirmed: true })); } catch (e) { e2 = e; } if (!(e2 && /REFUSED/.test(e2.message) && cc.sqlRun.length === 0)) allRefused = false; }
  t("M13 DROP / TRUNCATE / DELETE FROM / ALTER..DROP / UPDATE are refused even WITH both flags if the file lacks the marker", allRefused);
  d = tmpDir({ "0001_x.sql": "-- DESTRUCTIVE: retire legacy column\nALTER TABLE t DROP COLUMN c;" }); c = fakeClient(); err = null;
  try { await M.runMigrations(c, opts(d)); } catch (e) { err = e; }
  t("M14 a marked destructive file is still refused without --allow-destructive and --backup-confirmed", err && /--allow-destructive AND --backup-confirmed/.test(err.message) && c.sqlRun.length === 0);
  c = fakeClient(); err = null; try { await M.runMigrations(c, opts(d, { allowDestructive: true })); } catch (e) { err = e; }
  t("M15 --allow-destructive alone (no confirmed backup) is not enough", !!err && c.sqlRun.length === 0);
  c = fakeClient(); r = await M.runMigrations(c, opts(d, { allowDestructive: true, backupConfirmed: true }));
  t("M16 marker + both flags + snapshot -> allowed", r.applied.length === 1 && fs.existsSync(path.join(d, "bk")));
  const safe = "CREATE TABLE IF NOT EXISTS q(a int);\nINSERT INTO q VALUES (1) ON CONFLICT (a) DO UPDATE SET a = 1;\nCREATE TRIGGER t1 BEFORE UPDATE OR DELETE ON q FOR EACH ROW EXECUTE FUNCTION f();\n-- DROP TABLE in a comment\nSELECT 'DELETE FROM x';";
  t("M17 no false alarms: ON CONFLICT DO UPDATE, trigger UPDATE/DELETE events, comments and string literals", M.destructiveReasons(safe).length === 0);

  // failure rolls back
  d = tmpDir({ "0001_a.sql": "CREATE TABLE ok1(id int);", "0002_bad.sql": "CREATE TABLE explode(id int);" }); c = fakeClient(); c.failOn = "explode"; err = null;
  try { await M.runMigrations(c, opts(d)); } catch (e) { err = e; }
  t("M18 a failing migration is rolled back and earlier ones stay applied", !!err && !!c.applied["0001"] && !c.applied["0002"] && c.log.indexOf("ROLLBACK") > -1);
  t("M19 bad file names are rejected", (() => { try { M.listMigrations(tmpDir({ "add stuff.sql": "x" })); return false; } catch (e) { return /Bad migration file name/.test(e.message); } })());
  c = fakeClient(); await M.runMigrations(c, opts(tmpDir({ "0001_a.sql": "SELECT 1;" }), { baselineSql: "-- baseline schema" }));
  t("M20 the original db/schema.sql baseline runs first", c.sqlRun[0] === "-- baseline schema");

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
