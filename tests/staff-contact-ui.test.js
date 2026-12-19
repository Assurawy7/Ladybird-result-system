/* Runs the real openStaffContactForm / saveStaffContactForm from source/22-settings-users-backup.js in a vm. */
"use strict";
const vm = require("vm"), fs = require("fs"), path = require("path");
let pass = 0, fail = 0;
const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const src = fs.readFileSync(path.join(__dirname, "../source/22-settings-users-backup.js"), "utf8");
const start = src.indexOf("function openStaffContactForm"), code = src.slice(start);
function make(users) {
  const fields = {}, ctx = { escapeHtml: (x) => String(x == null ? "" : x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]),
    state: { users }, byId: (a, id) => a.find((x) => x.id === id), ICONS: () => "x", toasts: [], toast: (m, k) => ctx.toasts.push({ m, k }), modal: "", openModal: (h) => { ctx.modal = h; }, closeModal: () => { ctx.closed = true; },
    el: (id) => fields[id], fields, saves: 0, scheduleSave: () => { ctx.saves++; }, renderApp: () => {}, audits: [], addAudit: (s, a, d) => ctx.audits.push([a, d]) };
  vm.createContext(ctx); vm.runInContext(code, ctx); return ctx;
}
const input = (c, phone, email) => { c.fields["sc-phone"] = { value: phone }; c.fields["sc-email"] = { value: email }; };
let c = make([{ id: "u1", name: "Mr <b>X</b>", phone: "08011112222" }]);
c.openStaffContactForm("u1");
t("T1 the form shows the saved phone and escapes the name", /value="08011112222"/.test(c.modal) && !/<b>X<\/b>/.test(c.modal));
t("T2 the form states the privacy rule", /Other staff cannot see it/.test(c.modal));
input(c, "0801 234 5678", "A@School.example"); c.saveStaffContactForm("u1");
t("T3 valid phone and email are saved, an audit entry is written and the change is scheduled for saving", c.state.users[0].phone === "0801 234 5678" && c.state.users[0].email === "A@School.example" && c.saves === 1 && c.audits.length === 1);
t("T4 the audit entry does not contain the phone number or email", !JSON.stringify(c.audits).match(/0801|School\.example/));
for (const bad of ["12345", "abcdefghijk", "0801234", "+12"]) { c = make([{ id: "u1", name: "N" }]); input(c, bad, ""); c.saveStaffContactForm("u1"); t("T5 invalid phone '" + bad + "' is rejected and nothing saved", !c.state.users[0].phone && c.saves === 0 && c.toasts[0].k === "error"); }
for (const ok of ["08012345678", "8012345678", "+2348012345678", "2348012345678", "+447700900123"]) { c = make([{ id: "u1", name: "N" }]); input(c, ok, ""); c.saveStaffContactForm("u1"); t("T6 valid phone '" + ok + "' is accepted", c.state.users[0].phone === ok); }
c = make([{ id: "u1", name: "N" }]); input(c, "", "not an email"); c.saveStaffContactForm("u1");
t("T7 an invalid email is rejected", !c.state.users[0].email && c.toasts[0].k === "error" && c.saves === 0);
c = make([{ id: "u1", name: "N", phone: "08011112222", email: "a@b.co" }]); input(c, "", ""); c.saveStaffContactForm("u1");
t("T8 clearing both fields removes them from the record", !("phone" in c.state.users[0]) && !("email" in c.state.users[0]));
const list = fs.readFileSync(path.join(__dirname, "../source/09-teachers.js"), "utf8");
t("T9 the teacher list and the whole-school users list both expose a Contact action", /openStaffContactForm\(/.test(list) && /openStaffContactForm\(/.test(src.slice(0, start)));
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
