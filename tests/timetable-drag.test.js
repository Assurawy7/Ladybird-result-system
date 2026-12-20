const fs=require("fs"),path=require("path"),R=path.join(__dirname,"..");
const source=fs.readFileSync(path.join(R,"source/34-timetable.js"),"utf8");
const checks=[["timetable editor has a drag handle",/tt-drag-handle/.test(source)],["pointer events support touch dragging",/pointerdown/.test(source)&&/pointermove/.test(source)&&/elementFromPoint/.test(source)],["drag can move periods between day and class slots",/value=newDay/.test(source)&&/value=newClass/.test(source)],["period numbers are recalculated after moving",/renumberTimetableGroup\(oldDay,oldClass\)/.test(source)]];
let fail=0;checks.forEach(([n,ok])=>{console.log((ok?"PASS ":"FAIL ")+n);if(!ok)fail++;});console.log((checks.length-fail)+" passed, "+fail+" failed");process.exit(fail?1:0);
