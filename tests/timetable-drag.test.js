const fs=require("fs"),path=require("path"),R=path.join(__dirname,"..");
const source=fs.readFileSync(path.join(R,"source/34-timetable.js"),"utf8");
const checks=[["timetable editor has a drag handle",/tt-drag-handle/.test(source)],["pointer events support touch dragging",/pointerdown/.test(source)&&/pointermove/.test(source)&&/elementFromPoint/.test(source)],["drag can move periods between day and class slots",/value=newDay/.test(source)&&/value=newClass/.test(source)],["period numbers are recalculated after moving",/renumberTimetableGroup\(oldDay,oldClass\)/.test(source)],
["Add period increments from the highest current period",/nextPeriod=n\+1/.test(source)],
["class, subject and teacher are marked required",/Class <span class="tt-required"/.test(source)&&/Subject <span class="tt-required"/.test(source)&&/Teacher <span class="tt-required"/.test(source)],
["room is explicitly optional",/Room <span class="muted">\(Optional\)/.test(source)],
["save shows inline validation for missing selections and invalid time order",/Select a class\./.test(source)&&/Select a subject\./.test(source)&&/Select a teacher\./.test(source)&&/End time must be later than start time\./.test(source)],
["same-day class and teacher overlaps are checked in the editor",/a\.startsAt<b\.endsAt&&b\.startsAt<a\.endsAt/.test(source)&&/the same class/.test(source)&&/the same teacher/.test(source)],
["timetable editor has extra mobile bottom clearance",/tt-manager-stack/.test(source)]];

checks.push(
 ["Add period increments from the highest current period",/nextPeriod=n\+1/.test(source)],
 ["class, subject and teacher are marked required",/Class <span class="tt-required"/.test(source)&&/Subject <span class="tt-required"/.test(source)&&/Teacher <span class="tt-required"/.test(source)],
 ["room is explicitly optional",/Room <span class="muted">\(Optional\)/.test(source)],
 ["save validates missing selections and invalid time order",/Select a class\./.test(source)&&/Select a subject\./.test(source)&&/Select a teacher\./.test(source)&&/End time must be later than start time\./.test(source)],
 ["same-day class and teacher overlaps are checked in the editor",/a\.startsAt<b\.endsAt&&b\.startsAt<a\.endsAt/.test(source)&&/the same class/.test(source)&&/the same teacher/.test(source)],
 ["timetable editor has extra mobile bottom clearance",/tt-manager-stack/.test(source)]
);
let fail=0;checks.forEach(([n,ok])=>{console.log((ok?"PASS ":"FAIL ")+n);if(!ok)fail++;});
const timetableSource = fs.readFileSync(path.join(R,"source/34-timetable.js"),"utf8");
const timetableService = fs.readFileSync(path.join(R,"netlify/functions/_timetable-service.js"),"utf8");
const stylesheet = fs.readFileSync(path.join(R,"styles.css"),"utf8");
const extra=[
 ["guided timetable builds one class at a time",/Build timetable class by class/.test(timetableSource)&&/saveTimetableClass/.test(timetableSource)],
 ["guided builder creates Monday–Thursday eight-period and Friday six-period grids",/\{day:1,name:"Monday",periods:8\}/.test(timetableSource)&&/\{day:4,name:"Thursday",periods:8\}/.test(timetableSource)&&/\{day:5,name:"Friday",periods:6\}/.test(timetableSource)],
 ["saving one class retains the other classes already in the draft",/_ttBuilderSavedSlots\.filter\(function\(s\){return s\.classArmId!==classId;}\)\.concat\(slots\)/.test(timetableSource)],
 ["Form Teachers can switch to their class timetable",/My class timetable/.test(timetableSource)&&/formTeacherAssignments/.test(timetableSource)],
 ["Subject Teachers can switch to their assigned teaching periods",/My subject timetable/.test(timetableSource)&&/s\.teacherId===user\.id/.test(timetableSource)],
 ["admins can see all classes and filter the whole-school timetable",/All classes — whole-school timetable/.test(timetableSource)],
 ["server accepts the 570-period timetable for 15 classes",/input\.slots\.length > 1000/.test(timetableService)],
 ["navigation drawer supports vertical touch scrolling",/\.sidebar\{[^}]*overflow-y:auto[^}]*touch-action:pan-y/s.test(stylesheet)&&/height:calc\(100dvh - var\(--topbar-h\)\)/.test(stylesheet)]
];
extra.forEach(([name,ok])=>{console.log((ok?"PASS ":"FAIL ")+name);if(!ok)fail++;});

const rolloverMigration = fs.readFileSync(path.join(R,"db/migrations/0019_timetable_safe_version_rollover.sql"),"utf8");
const uiChecks=[
 ["published timetable periods can be explicitly cleared in the revision builder",/function clearTimetableBuilderPeriod\\(/.test(timetableSource)&&/Clear period/.test(timetableSource)],
 ["mobile guided timetable stacks each period into a card",/\.tt-builder-table tbody tr\{display:grid/.test(stylesheet)],
 ["mobile teacher selector is full-width and does not require horizontal panning",/\.tt-builder-table tbody td:nth-child\(4\)::before\{content:"Teacher"/.test(stylesheet)&&/\.tt-builder-table select,.tt-builder-table input\{width:100%;min-width:0/.test(stylesheet)],
 ["published timetable rollover only allows PUBLISHED to ARCHIVED",/NEW\.status = 'ARCHIVED'/.test(rolloverMigration)&&/NEW\.title = OLD\.title/.test(rolloverMigration)],
 ["archived timetable slots remain immutable",/v_status IN \('PUBLISHED','ARCHIVED'\)/.test(rolloverMigration)]
];
uiChecks.forEach(([name,ok])=>{console.log((ok?"PASS ":"FAIL ")+name);if(!ok)fail++;});
console.log((checks.length+extra.length-fail)+" passed, "+fail+" failed");process.exit(fail?1:0);
