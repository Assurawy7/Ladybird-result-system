"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { _internals } = require("../netlify/functions/term-archives");
const { keyBelongsToClass, keyBelongsToStudent, keyBelongsToTerm, termStateSlice, archiveClassSummary, sliceSnapshotForClass, stableStringify, mergeArchivedAcademicState } = _internals;

const sessionId = "session-a", termId = "term-1";
const state = {
  scores: [
    { id: "s1", sessionId, termId },
    { id: "s2", sessionId, termId: "term-2" },
    { id: "s3", sessionId: "session-b", termId },
  ],
  teacherAssignments: [
    { id: "ta1", sessionId, termId },
    { id: "ta2", sessionId, termId: "term-2" },
  ],
  subjectProgress: {
    "class::subject::session-a::term-1": { percent: 100 },
    "class::subject::session-a::term-2": { percent: 20 },
  },
  classSubjectStatus: { "class_subject_session-a_term-1": "PUBLISHED" },
  classApproval: { "class_session-a_term-1": { status: "APPROVED" } },
  studentComments: { "student_session-a_term-1": { principalComment: "Good" } },
  domainScores: { "student_session-a_term-1": { affective: {} } },
  attendance: { "student_session-a_term-1": { present: 80 } },
};

const slice = termStateSlice(state, sessionId, termId);
assert.deepStrictEqual(slice.scores.map((x) => x.id), ["s1"]);
assert.deepStrictEqual(slice.teacherAssignments.map((x) => x.id), ["ta1"]);
assert.deepStrictEqual(Object.keys(slice.subjectProgress), ["class::subject::session-a::term-1"]);
assert.strictEqual(slice.classSubjectStatus["class_subject_session-a_term-1"], "PUBLISHED");
assert.strictEqual(slice.classApproval["class_session-a_term-1"].status, "APPROVED");
assert.strictEqual(slice.studentComments["student_session-a_term-1"].principalComment, "Good");
assert.strictEqual(slice.domainScores["student_session-a_term-1"].affective !== undefined, true);
assert.strictEqual(slice.attendance["student_session-a_term-1"].present, 80);
assert.strictEqual(keyBelongsToTerm("class::subject::session-a::term-1", {}, "term-1", sessionId), true);
assert.strictEqual(keyBelongsToTerm("class::subject::session-a::term-10", {}, "term-1", sessionId), false);
assert.strictEqual(keyBelongsToTerm("student_session-a_term-10", {}, "term-1", sessionId), false);
assert.strictEqual(keyBelongsToTerm("student_session-a_term-1", {}, "term-1", sessionId), true);
assert.strictEqual(keyBelongsToTerm("class::subject::session-b::term-1", {}, "term-1", sessionId), false);
assert.strictEqual(keyBelongsToTerm("student_session-b_term-1", {}, "term-1", sessionId), false);
const adjacentTerms = termStateSlice({
  studentComments: {
    "student::session-a::term-1": { note: "old" },
    "student::session-a::term-10": { note: "newer" },
    "student_session-a_term-1": { note: "legacy-old" },
    "student_session-a_term-10": { note: "legacy-newer" }
  }
}, sessionId, "term-1");
assert.deepStrictEqual(Object.keys(adjacentTerms.studentComments).sort(), [
  "student::session-a::term-1", "student_session-a_term-1"
].sort());


const snapshot = {
  referenceData: {
    students: [{id:"stu1",name:"A",classArmId:"class-a"},{id:"stu2",name:"B",classArmId:"class-b"}],
    classArms: [{id:"class-a",name:"Class A"},{id:"class-b",name:"Class B"}],
    subjects: [{id:"eng",name:"English"}]
  },
  academic: {
    scores: [{id:"a1",studentId:"stu1",classArmId:"class-a"},{id:"b1",studentId:"stu2",classArmId:"class-b"}],
    teacherAssignments: [{id:"ta1",classArmId:"class-a"},{id:"ta2",classArmId:"class-b"}],
    subjectProgress: {"class-a::eng::term-1":{percent:100},"class-b::eng::term-1":{percent:50}},
    classSubjectStatus: {"class-a_eng_term-1":"PUBLISHED","class-b_eng_term-1":"PENDING"},
    classApproval: {"class-a_term-1":{status:"APPROVED"}},
    studentComments: {"stu1_session-a_term-1":{principalComment:"Good"},"stu2_session-a_term-1":{principalComment:"Fair"},"stu1::session-a::term-1":{principalComment:"Current format"},"stu10::session-a::term-1":{principalComment:"Other student"}},
    domainScores: {"stu1::session-a::term-1":{affective:{current:true}},"stu2::session-a::term-1":{affective:{}},"stu1_session-a_term-1":{affective:{legacy:true}},"stu2_session-a_term-1":{affective:{}}},
    attendance: {"stu1::session-a::term-1":{present:90},"stu2::session-a::term-1":{present:80},"stu1_session-a_term-1":{present:88},"stu2_session-a_term-1":{present:80}}
  },
  relational: { finance: { invoices: [{id:"private-finance"}] } }
};
const classA = sliceSnapshotForClass(snapshot, "class-a");
assert.deepStrictEqual(classA.referenceData.students.map(x=>x.id), ["stu1"]);
assert.deepStrictEqual(classA.academic.scores.map(x=>x.id), ["a1"]);
assert.deepStrictEqual(Object.keys(classA.academic.studentComments).sort(), ["stu1_session-a_term-1", "stu1::session-a::term-1"].sort());
assert.deepStrictEqual(Object.keys(classA.academic.domainScores).sort(), ["stu1::session-a::term-1", "stu1_session-a_term-1"].sort());
assert.deepStrictEqual(Object.keys(classA.academic.attendance).sort(), ["stu1::session-a::term-1", "stu1_session-a_term-1"].sort());
assert.strictEqual(classA.academic.domainScores["stu1::session-a::term-1"].affective.current, true);
assert.strictEqual(classA.academic.domainScores["stu1_session-a_term-1"].affective.legacy, true);
assert.strictEqual(classA.academic.attendance["stu1::session-a::term-1"].present, 90);
assert.strictEqual(classA.academic.attendance["stu1_session-a_term-1"].present, 88);
assert.strictEqual(classA.relational, undefined);
assert.strictEqual(keyBelongsToClass("class-a::subject::session-a::term-1", "class-a"), true);
assert.strictEqual(keyBelongsToClass("class-ab::subject::session-a::term-1", "class-a"), false);
assert.strictEqual(keyBelongsToStudent("stu1::session-a::term-1", "stu1"), true);
assert.strictEqual(keyBelongsToStudent("stu10::session-a::term-1", "stu1"), false);

assert.deepStrictEqual(archiveClassSummary(snapshot), [
  {id:"class-a",name:"Class A",students:1},
  {id:"class-b",name:"Class B",students:1}
]);
assert.strictEqual(stableStringify({b:2,a:1}), stableStringify({a:1,b:2}));


const restoredState = mergeArchivedAcademicState({
  sessions: [{id:"session-new",name:"2026/2027"}],
  terms: [{id:"term-new",sessionId:"session-new",name:"First Term"}],
  students: [{id:"stu1",name:"A current"}],
  scores: [{id:"new-score"}],
  attendance: {}
}, {
  session: {id:"session-a",name:"2025/2026"},
  term: {id:"term-1",sessionId:"session-a",name:"Third Term"},
  referenceData: {students:[{id:"stu1",name:"A archived"},{id:"stu2",name:"B"}]},
  academic: {
    scores:[{id:"old-score",studentId:"stu2",termId:"term-1"}],
    teacherAssignments:[{id:"assignment-old"}],
    attendance:{"stu2_session-a_term-1":{present:90}}
  }
});
assert.deepStrictEqual(restoredState.scores.map(x=>x.id), ["new-score","old-score"]);
assert.deepStrictEqual(restoredState.students.map(x=>x.id), ["stu1","stu2"]);
assert.strictEqual(restoredState.students[0].name, "A current");
assert.strictEqual(restoredState.attendance["stu2_session-a_term-1"].present, 90);
assert.strictEqual(restoredState.terms.some(x=>x.id==="term-1"), true);

console.log("Term archive slice and class filtering tests passed.");


// Re-archiving contract: restored snapshots remain immutable and a new
// snapshot may be created for the same term after the previous one is restored.
const archiveHandlerSource = fs.readFileSync(path.join(__dirname, "../netlify/functions/term-archives.js"), "utf8");
const rearchiveMigration = fs.readFileSync(path.join(__dirname, "../db/migrations/0018_term_archive_rearchive.sql"), "utf8");
assert.match(archiveHandlerSource, /NOT EXISTS\s*\(SELECT 1 FROM term_archive_snapshot_restores r WHERE r\.snapshot_id=a\.id\)/);
assert.match(archiveHandlerSource, /SELECT snapshot_id FROM term_archive_snapshot_restores WHERE snapshot_id=\$1/);
assert.match(archiveHandlerSource, /INSERT INTO term_archive_snapshot_restores/);
assert.match(rearchiveMigration, /CREATE TABLE IF NOT EXISTS term_archive_snapshots/);
assert.match(rearchiveMigration, /CREATE TABLE IF NOT EXISTS term_archive_snapshot_restores/);
assert.match(rearchiveMigration, /INSERT INTO term_archive_snapshots[\s\S]*FROM term_archives[\s\S]*ON CONFLICT \(id\) DO NOTHING/);
assert.match(rearchiveMigration, /INSERT INTO term_archive_snapshot_restores[\s\S]*FROM term_archive_restores[\s\S]*ON CONFLICT \(snapshot_id\) DO NOTHING/);
assert.doesNotMatch(rearchiveMigration, /DROP TABLE|TRUNCATE|DELETE FROM|DROP CONSTRAINT/i);

const archiveUiSource = fs.readFileSync(path.join(__dirname, "../source/33-term-archives.js"), "utf8");
assert.match(archiveUiSource, /function viewArchivedClassResults\\(/);
assert.match(archiveUiSource, /View results/);
assert.match(archiveUiSource, /generateReportCardHtml\\(stu.id,ca.id,snap.session.id,snap.term.id\\)/);
assert.match(archiveUiSource, /Read-only/);
assert.match(archiveUiSource, /finally\\{state=oldState;\\}/);
console.log("Read-only archived result viewer contract tests passed.");
console.log("Term archive re-archive contract tests passed.");
