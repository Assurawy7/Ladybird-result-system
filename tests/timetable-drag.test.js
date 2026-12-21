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
let fail=0;checks.forEach(([n,ok])=>{console.log((ok?"PASS ":"FAIL ")+n);if(!ok)fail++;});console.log((checks.length-fail)+" passed, "+fail+" failed");process.exit(fail?1:0);
