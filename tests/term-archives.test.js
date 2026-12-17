"use strict";
const assert = require("assert");
const { _internals } = require("../netlify/functions/term-archives");
const { termStateSlice } = _internals;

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
console.log("Term archive slice tests passed.");
