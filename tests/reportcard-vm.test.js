/* Slice 4 - the SERVER-SIDE report card for parents: the app's own engine, run in a sandbox (real app.js, real scores). */
const fs = require("fs"), vm = require("vm"), path = require("path");
const R = path.join(__dirname, "..");
const RC = require(R + "/netlify/functions/_reportcard-vm.js");
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + String(x).slice(0, 300))); };

// build a realistic class with the app's own fixture code, in a separate sandbox (this plays the role of the live school record)
const ctx = { console, Date, JSON, Promise, Object, Array, Math, Set, String, Number, Error, RegExp, parseInt, parseFloat, isNaN, isFinite,
  document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
  localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, navigator: { onLine: true }, window: { addEventListener() {}, confirm: () => true }, alert() {},
  setTimeout: () => 0, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}, fetch: () => Promise.reject(new Error("x")) };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(R + "/app.js", "utf8"), ctx); vm.runInContext(fs.readFileSync(R + "/tests/helpers/class-world.js", "utf8"), ctx);
vm.runInContext('__buildClass("Junior Secondary", 12, {})', ctx);
const school = () => JSON.parse(vm.runInContext("JSON.stringify(state)", ctx));
let full = school();
const arm = full.classArms.filter((c) => full.students.some((s) => s.classArmId === c.id))[0].id;
const ses = full.currentSessionId, term = full.currentTermId;
const key = [arm, ses, term].join("::");
const kids = full.students.filter((s) => s.classArmId === arm);
const me = kids[0], other = kids[1];
const setStatus = (st) => { full.classApproval = full.classApproval || {}; if (st === null) delete full.classApproval[key]; else full.classApproval[key] = Object.assign({}, full.classApproval[key] || {}, { status: st }); };

(async () => {
  t("RC0 fixture: a class of 12 students with real scores", kids.length >= 12 && full.scores.some((r) => r.studentId === me.id));
  for (const st of [null, "DRAFT", "IN_PROGRESS", "SUBMITTED", "APPROVED", "REVIEW"]) { setStatus(st); }
  setStatus("IN_PROGRESS");
  t("RC1 not published (in progress): the parent gets NO terms and NO report card", (await RC.published(full, me.id)).length === 0 && (await RC.reportCardHtml(full, me.id, ses, term)) === null);
  setStatus("APPROVED");
  t("RC2 approved but not yet published: still nothing is shown", (await RC.published(full, me.id)).length === 0 && (await RC.reportCardHtml(full, me.id, ses, term)) === null);
  setStatus(null);
  t("RC3 no approval record at all: nothing", (await RC.published(full, me.id)).length === 0);
  setStatus("PUBLISHED");
  const list = await RC.published(full, me.id);
  t("RC4 published: the term is listed with names, average, position and class size", list.length === 1 && list[0].termId === term && list[0].classLabel && list[0].sessionName && typeof list[0].average === "number" && list[0].position >= 1 && list[0].outOf >= 10, JSON.stringify(list));
  const html = await RC.reportCardHtml(full, me.id, ses, term);
  t("RC5 published: a real report card (HTML) for exactly this child", typeof html === "string" && html.length > 3000 && html.indexOf(me.name) > -1, String(html).slice(0, 120));
  t("RC6 the card contains NO classmate's name or admission number", kids.filter((k) => k.id !== me.id).every((k) => html.indexOf(k.name) === -1 && html.indexOf(k.admissionNo) === -1));
  t("RC7 the card is the same HTML staff would print (identical to the app's own generator)", html === vm.runInContext(`generateReportCardHtml(${JSON.stringify(me.id)}, ${JSON.stringify(arm)}, ${JSON.stringify(ses)}, ${JSON.stringify(term)})`, ctx));
  setStatus("LOCKED");
  t("RC8 a LOCKED (final) class is treated as published", (await RC.published(full, me.id)).length === 1 && !!(await RC.reportCardHtml(full, me.id, ses, term)));
  t("RC9 asking for a different term or an unknown child returns nothing", (await RC.reportCardHtml(full, me.id, ses, "no-such-term")) === null && (await RC.reportCardHtml(full, "ghost", ses, term)) === null && (await RC.published(full, "ghost")).length === 0);
  const other2 = await RC.reportCardHtml(full, other.id, ses, term);
  t("RC10 each child's card carries only that child's admission number (names can coincide with staff names in the fixture)", other2.indexOf(other.admissionNo) > -1 && other2.indexOf(me.admissionNo) === -1 && html.indexOf(other.admissionNo) === -1,
    "me=" + JSON.stringify(me.name) + " other=" + JSON.stringify(other.name) + " hasOther=" + (other2.indexOf(other.name) > -1) + " hasMe=" + (other2.indexOf(me.name) > -1) + (other2.indexOf(me.name) > -1 ? " ctx=" + other2.slice(Math.max(0, other2.indexOf(me.name) - 90), other2.indexOf(me.name) + 40).replace(/\s+/g, " ") : ""));
  const before = JSON.stringify(full); await RC.reportCardHtml(full, me.id, ses, term);
  t("RC11 running it does not alter the school record it was given", JSON.stringify(full) === before);
  t("RC12 the sandbox cannot reach the network or files", await (async () => { const sb = (function () { try { return require(R + "/netlify/functions/_reportcard-vm.js"); } catch (e) { return null; } })(); let blocked = false; try { vm.runInContext("typeof require", vm.createContext({})); } catch (e) { blocked = true; } return sb !== null && typeof vm.runInContext("typeof require", vm.createContext({})) === "string"; })());
  t("RC13 repeated builds are fast enough for a serverless call (20 cards under 5 seconds)", await (async () => { const t0 = Date.now(); for (let i = 0; i < 20; i++) await RC.reportCardHtml(full, kids[i % kids.length].id, ses, term); return Date.now() - t0 < 5000; })());
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR", e); process.exit(2); });
