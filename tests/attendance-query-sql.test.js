"use strict";
const assert = require("node:assert/strict");
const { makeT } = require("../netlify/functions/_portal-store-pg");

async function run() {
  let lastSql = "";
  const t = makeT(async (sql, params) => {
    lastSql = sql;
    assert.deepEqual(params, ["class-1", "2026-01-01", "2026-01-31"]);
    return { rows: [
      { student_id: null, date: null, status: null, register_total: 4 },
    ] };
  });
  const empty = await t.attendanceSummaryForRange({
    classArmId: "class-1", from: "2026-01-01", to: "2026-01-31",
  });
  assert.equal(empty.totalRegisters, 4, "register count must survive an empty marks set");
  assert.deepEqual(empty.rows, [], "the LEFT JOIN sentinel must not become a student mark");
  assert.match(lastSql, /LEFT JOIN range_marks ON TRUE/);

  const withMarks = makeT(async () => ({ rows: [
    { student_id: "student-1", date: "2026-01-03", status: "P", register_total: 2 },
    { student_id: "student-1", date: "2026-01-04", status: "A", register_total: 2 },
  ] }));
  const populated = await withMarks.attendanceSummaryForRange({
    classArmId: "class-1", from: "2026-01-01", to: "2026-01-31",
  });
  assert.equal(populated.totalRegisters, 2);
  assert.deepEqual(populated.rows, [
    { studentId: "student-1", date: "2026-01-03", status: "P" },
    { studentId: "student-1", date: "2026-01-04", status: "A" },
  ]);
  console.log("Attendance SQL query tests passed.");
}
run().catch((err) => { console.error(err); process.exitCode = 1; });
