"use strict";
/* Phase 3 release-safety contracts: S5 offline recovery, S6 staff/timetable,
   S7 design controls, and S8 backup/restore safeguards. These are static
   guards; live provider delivery and isolated PostgreSQL drills remain
   separate environment-dependent acceptance tests. */
const assert=require("assert");
const fs=require("fs");
const path=require("path");
const root=path.join(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const readOpt=p=>fs.existsSync(path.join(root,p))?read(p):"";   // staff messaging was deliberately removed from main; its contract checks run only if the files exist
const staffRoute=readOpt("netlify/functions/staff-messages.js");
const staff=readOpt("netlify/functions/_staff-messages-service.js");
const timetableRoute=read("netlify/functions/timetable.js");
const timetable=read("netlify/functions/_timetable-service.js");
const design=read("netlify/functions/_design-service.js");
const backup=read("scripts/backup-school.js");
const restore=read("scripts/restore-school.js");
const sw=read("service-worker.template.js");
const pkg=JSON.parse(read("package.json"));

staffRoute&&assert.match(staffRoute,/getAuthedUserLight/);
staffRoute&&assert.match(staffRoute,/crossSite\(event\)/);
staffRoute&&assert.match(staffRoute,/"Cache-Control":"no-store"/);
staff&&assert.match(staff,/function canMessage\(/);
staff&&assert.match(staff,/sharedClassIds\(/);
staff&&assert.match(staff,/async function ownMessage\(/);
staff&&assert.match(staff,/sender_id !== actor\.id/);
staff&&assert.match(staff,/Only school leadership can send by SMS, email or WhatsApp/);
assert.match(timetableRoute,/getAuthedUserLight/);
assert.match(timetableRoute,/crossSite\(event\)/);
assert.match(timetable,/validateTimetableOverlaps\(normalized\)/);
assert.match(timetable,/Only a draft timetable can be published/);
assert.match(timetable,/Only draft timetables can be edited/);
assert.match(timetable,/async function restoreVersion\(/);
assert.match(design,/const MANAGERS=\["SUPER_ADMIN","ADMIN"\]/);
assert.match(design,/const HEX=\/\^#\[0-9a-fA-F\]\{6\}\$\//);
assert.match(design,/function normalizeConfig\(/);
assert.match(design,/async function restore\(/);
assert.doesNotMatch(sw,/ladybirdWorkerHasPendingSync/);   // newer contract (offline-sync-contract): shell updates never block on the durable queue
assert.doesNotMatch(sw,/Service-worker update deferred/);   // see offline-sync-contract: no deferral on the queue
assert.match(backup,/--format=custom/);
assert.match(backup,/sha256/);
assert.match(backup,/pg_restore could not read the backup archive/);
assert.match(restore,/CONFIRM_ISOLATED_RESTORE/);
assert.match(restore,/RESTORE_TARGET_DATABASE_URL/);
assert.match(restore,/target database is not empty/);
assert.match(restore,/--single-transaction/);
for(const migration of [
 "0008_sync_operation_idempotency.sql",
 "0009_timetable_versions_and_slots.sql",
 "0010_staff_communications.sql",
 "0011_design_studio_versions.sql",
 "0012_parent_sms_consent_and_delivery.sql",
 "0013_staff_password_reset.sql",
 "0014_account_registration_requests.sql",
 "0015_term_archive_restore.sql"
]) assert.ok(fs.existsSync(path.join(root,"db/migrations",migration)),migration+" must exist");
assert.ok(pkg.scripts.test.includes("tests/phase3-release-readiness.test.js"));
console.log("Phase 3 release-safety contract checks passed.");
