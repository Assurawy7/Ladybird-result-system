const fs=require("fs"),path=require("path"),R=path.join(__dirname,"..");
const migration=fs.readFileSync(path.join(R,"db/migrations/0014_account_registration_requests.sql"),"utf8");
const reg=fs.readFileSync(path.join(R,"netlify/functions/_account-registration.js"),"utf8");
const login=fs.readFileSync(path.join(R,"source/06-login.js"),"utf8");
const portal=fs.readFileSync(path.join(R,"portal.js"),"utf8");
const parents=fs.readFileSync(path.join(R,"source/32-parents.js"),"utf8");
const checks=[["requests remain pending until admin approval",/status TEXT NOT NULL DEFAULT 'PENDING'/.test(migration)],["parent approval verifies admission number and child name",/CHILD_NOT_VERIFIED/.test(reg)],["staff approvals create only Teacher accounts",/role:"TEACHER"/.test(reg)],["only admins can review requests",/Only an Administrator can review/.test(reg)],["staff login exposes account request",/id="staff-create"/.test(login)],["parent login exposes account request",/id="l-create"/.test(portal)],["admin UI can approve or reject",/parReviewRegistration/.test(parents)&&/registration-requests/.test(parents)]];
let fail=0;checks.forEach(([n,ok])=>{console.log((ok?"PASS ":"FAIL ")+n);if(!ok)fail++;});console.log((checks.length-fail)+" passed, "+fail+" failed");process.exit(fail?1:0);
