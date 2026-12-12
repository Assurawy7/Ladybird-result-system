/* Upgrade Phase 2 - security foundation tests (mocked DB; no network). */
const path = require("path");
const Module = require("module");
const FN = path.join(__dirname, "..", "netlify", "functions");
const orig = Module._load;
Module._load = function (req, ...a) {
  if (req === "./_db") return { query: async () => ({ rows: [] }), withTransaction: async () => ({}) };
  if (req === "bcryptjs") return { hash: async (x) => "H:" + x, compare: async () => false, hashSync: (x) => "H:" + x };
  return orig.call(this, req, ...a);
};
const S = require(path.join(FN, "_state.js"));
const { applyPatch } = require(path.join(FN, "_patch.js"));
let pass = 0, fail = 0;
const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const clone = (x) => JSON.parse(JSON.stringify(x));

const server = () => ({
  users: [
    { id: "sa", username: "boss", role: "SUPER_ADMIN", name: "Boss", active: true, passwordHash: "HS" },
    { id: "ad", username: "adm", role: "ADMIN", name: "Adm", active: true, passwordHash: "HA" },
    { id: "tc", username: "tee", role: "TEACHER", name: "Tee", active: true, passwordHash: "HT" },
  ],
  students: [], scores: [], auditLog: [], notifications: [],
});
const admin = () => ({ user: server().users[1] });
const sup = () => ({ user: server().users[0] });
const run = (auth, mutate, stale) => { const p = clone(server()); mutate(p); return S.buildAuthorizedState(auth, server(), p, !!stale); };
const byId = (st, id) => st.users.find((u) => u.id === id);

let r = run(admin(), (p) => p.users.push({ id: "x", username: "x", role: "SUPER_ADMIN", name: "X", active: true }));
t("S1 ADMIN cannot create a SUPER_ADMIN", !byId(r, "x"));
r = run(admin(), (p) => { byId(p, "ad").role = "SUPER_ADMIN"; });
t("S2 ADMIN cannot promote itself (record reverted to ADMIN)", byId(r, "ad").role === "ADMIN");
r = run(admin(), (p) => { byId(p, "tc").role = "SUPER_ADMIN"; });
t("S3 ADMIN cannot promote a teacher to SUPER_ADMIN", byId(r, "tc").role === "TEACHER");
r = run(admin(), (p) => { byId(p, "sa").name = "Hacked"; byId(p, "sa").password = "newpw"; byId(p, "sa").active = false; });
t("S4 ADMIN cannot rename, reset the password of, or deactivate a SUPER_ADMIN", byId(r, "sa").name === "Boss" && !byId(r, "sa").password && byId(r, "sa").active === true);
r = run(admin(), (p) => { p.users = p.users.filter((u) => u.id !== "sa"); });
t("S5 ADMIN cannot delete a SUPER_ADMIN", !!byId(r, "sa"));
r = run(admin(), (p) => { byId(p, "sa").role = "TEACHER"; });
t("S6 ADMIN cannot demote a SUPER_ADMIN", byId(r, "sa").role === "SUPER_ADMIN");
r = run(admin(), (p) => p.users.push({ id: "pr", username: "pr", role: "PRINCIPAL", name: "Prin", active: true }));
t("S7 legit: ADMIN can still create a PRINCIPAL", !!byId(r, "pr") && byId(r, "pr").role === "PRINCIPAL");
r = run(admin(), (p) => { byId(p, "tc").name = "Tee Renamed"; byId(p, "tc").active = false; });
t("S8 legit: ADMIN can still edit/deactivate a TEACHER", byId(r, "tc").name === "Tee Renamed" && byId(r, "tc").active === false);
r = run(admin(), (p) => { p.users = p.users.filter((u) => u.id !== "tc"); });
t("S9 legit: ADMIN can still delete a TEACHER", !byId(r, "tc"));
r = run(sup(), (p) => p.users.push({ id: "sa2", username: "sa2", role: "SUPER_ADMIN", name: "Second", active: true }));
t("S10 SUPER_ADMIN CAN create another SUPER_ADMIN (unchanged)", !!byId(r, "sa2"));
r = run(admin(), (p) => { p.users.push({ id: "x", role: "SUPER_ADMIN", name: "X", active: true }); }, true);
t("S11 protection also holds on the stale-merge path", !byId(r, "x"));
const patch = { v: 1, o: { users: { a: { u: [{ id: "x", r: { id: "x", username: "x", role: "SUPER_ADMIN", name: "X", active: true } }, { id: "ad", n: { o: { role: { "=": "SUPER_ADMIN" } } } }] } } } };
r = S.buildAuthorizedState(admin(), server(), applyPatch(server(), patch), false);
t("S12 protection also holds on the delta-patch path (the normal save route)", !byId(r, "x") && byId(r, "ad").role === "ADMIN");
const r2 = S.protectSuperAdmins(server().users, server().users);
t("S13 a no-change save leaves every user identical", JSON.stringify(r2.map((u) => u.id).sort()) === JSON.stringify(["ad", "sa", "tc"]));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
