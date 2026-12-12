/* PHASE 0 audit probes - READ-ONLY measurements of the ORIGINAL behaviour.
   These document current facts; they are not pass/fail regression tests. */
const path = require("path");
const FN = path.join(__dirname, "..", "..", "netlify", "functions");
const Module = require("module");
const orig = Module._load;
Module._load = function (req, ...a) {
  if (req === "./_db") return { query: async () => ({ rows: [] }), withTransaction: async () => ({}) };
  if (req === "bcryptjs") return { hash: async (x) => "H:" + x, compare: async () => false, hashSync: (x) => "H:" + x };
  return orig.call(this, req, ...a);
};
const S = require(path.join(FN, "_state.js"));
const out = [];
const P = (id, desc, result) => { out.push({ id, desc, result }); console.log(`${id} ${result ? "CONFIRMED" : "not present"}: ${desc}`); };

const base = () => ({
  users: [
    { id: "t1", role: "TEACHER", active: true, name: "T1" },
    { id: "p1", role: "PRINCIPAL", active: true, name: "P" },
  ],
  students: [
    { id: "s1", name: "Own", classArmId: "caA" }, { id: "s2", name: "Other", classArmId: "caB" } ],
  formTeacherAssignments: [{ teacherId: "t1", classArmId: "caA", active: true }],
  teacherAssignments: [], scores: [], attendance: {}, auditLog: [], notifications: [],
});

// A1: what a Teacher receives from state-get = sanitizeStateForClient(whole state)
const st = base(); st.users[0].passwordHash = "x";
const cl = S.sanitizeStateForClient(st);
P("A1", "state-get gives a Teacher the WHOLE school record (all classes' students) - only password fields are stripped",
  cl.students.length === 2 && !cl.users[0].passwordHash);

// A2: Form Teacher can DELETE a student in their own class via a save
let pay = base(); pay.students = pay.students.filter((s) => s.id !== "s1");
let fin = S.buildAuthorizedState({ user: st.users[0] }, base(), pay, false);
P("A2", "a Form Teacher's save can delete a student from their own class (no admin needed)", !fin.students.some((s) => s.id === "s1"));

// A3: Principal can write ANY unknown top-level key (future fee/parent data would be writable)
pay = base(); pay.fees = { hacked: true };
fin = S.buildAuthorizedState({ user: base().users[1] }, base(), pay, false);
P("A3", "a Principal's save can write any NEW top-level key not listed as restricted (e.g. a future 'fees' collection)", !!(fin.fees && fin.fees.hacked));

// A4: unknown role (e.g. a future ACCOUNTANT/PARENT) falls into the narrowest TEACHER branch (fail-safe)
pay = base(); pay.students[1].name = "tampered";
fin = S.buildAuthorizedState({ user: { id: "x9", role: "PARENT" } }, base(), pay, false);
P("A4", "an unknown role is treated as TEACHER-narrow on writes (safe default) - but still RECEIVES the whole record on read", fin.students[1].name === "Other");

// A5: attendance key format mismatch between seed comment and code
const fs = require("fs");
const seed = fs.readFileSync(path.join(__dirname, "..", "..", "source", "01-seed.js"), "utf8");
const rep = fs.readFileSync(path.join(__dirname, "..", "..", "source", "13-reports.js"), "utf8");
P("A5", "attendance key documented with '_' in seed comment but server/clients split on '::'",
  /attendance: \{\}, \/\/ key `\$\{studentId\}_/.test(seed) && /key\.split\("::"\)/.test(fs.readFileSync(path.join(FN, "_state.js"), "utf8")));
fs.writeFileSync(path.join(__dirname, "phase0-probes.result.json"), JSON.stringify(out, null, 2));

// A6: ADMIN -> SUPER_ADMIN privilege escalation via crafted save
(function () {
  const server = base(); server.users.push({ id: "a1", role: "ADMIN", active: true, name: "Adm" });
  const pay = JSON.parse(JSON.stringify(server));
  pay.users.push({ id: "evil", role: "SUPER_ADMIN", active: true, name: "Evil", username: "evil" });
  pay.users.find((u) => u.id === "a1").role = "SUPER_ADMIN";
  const fin = S.buildAuthorizedState({ user: server.users.find((u) => u.id === "a1") }, server, pay, false);
  P("A6", "an ADMIN's crafted save can create a SUPER_ADMIN and promote itself (no server-side role-change guard)",
    fin.users.some((u) => u.id === "evil" && u.role === "SUPER_ADMIN") && fin.users.find((u) => u.id === "a1").role === "SUPER_ADMIN");
})();
