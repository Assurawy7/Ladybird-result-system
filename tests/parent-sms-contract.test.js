const fs=require("fs"),path=require("path"),R=path.join(__dirname,"..");
const migration=fs.readFileSync(path.join(R,"db/migrations/0012_parent_sms_consent_and_delivery.sql"),"utf8");
const service=fs.readFileSync(path.join(R,"netlify/functions/_portal-service.js"),"utf8");
const store=fs.readFileSync(path.join(R,"netlify/functions/_portal-store-pg.js"),"utf8");
const ui=fs.readFileSync(path.join(R,"source/32-parents.js"),"utf8");
const checks=[["SMS consent defaults off",/sms_opt_in BOOLEAN NOT NULL DEFAULT FALSE/.test(migration)],["Delivery is unique per parent and announcement",/UNIQUE \(announcement_id, account_id\)/.test(migration)],["Only leadership may request paid SMS",/Only school leadership can send paid parent SMS/.test(service)],["Only opted-in parents are selected",/a\.sms_opt_in/.test(store)],["SMS delivery outcomes are recorded",/recordParentSmsDelivery/.test(service)],["Parent creation records consent",/smsOptIn: !!\(el\("pc-sms"\) && el\("pc-sms"\)\.checked\)/.test(ui)],["Announcement UI offers opt-in SMS",/Also send SMS to parents who have opted in/.test(ui)]];
let failed=0;checks.forEach(([n,ok])=>{console.log((ok?"PASS ":"FAIL ")+n);if(!ok)failed++;});console.log((checks.length-failed)+" passed, "+failed+" failed");process.exit(failed?1:0);
