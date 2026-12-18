# Migration review and production runbook (School 1 and every school)

**Nothing in this document has been run.** Every step that touches a production database
is gated: it needs your explicit approval AND a verified backup. Steps marked READ-ONLY are safe to run first.

## A. What 0008-0011 do (reviewed by reading the SQL; not executed)

| File | Adds | Risk to existing data |
|---|---|---|
| 0008 sync idempotency | `request_hash`, `response` columns on the existing `sync_ops_applied` ledger, plus index | additive; existing rows get NULLs. The only migration the *current save path* depends on |
| 0009 timetable | `tt_versions`, `tt_slots`, overlap triggers, `tt_versions` immutability trigger for PUBLISHED rows | new tables only |
| 0010 staff communications | `staff_messages` and recipient/delivery tables | new tables only |
| 0011 design versions | `school_design_versions`, `school_design_publication` | new tables only |

None carries a `-- DESTRUCTIVE:` marker; the real planner accepted all 11 files with 0 problems in an offline dry run.
Do not assume 0001-0007 are applied or recorded on School 1: **find out first (step 1).**

## B. Order of operations (per school, never in parallel with another school)

**Step 0 - protect.** Pushing to `main` triggers a build wherever `main` is the production branch. Before the push, note the school's current published deploy (that is your rollback target) and, if you want a manual gate, pause auto-publish on the host. The save guard makes the new code safe to deploy before migration 0008, but confirm health after the deploy.

**Step 1 - READ-ONLY inspection** (safe; opens a READ ONLY transaction, prints host and database name only):
```bash
npm ci
DATABASE_URL='<school DB url, read from a secret store>' npm run db:readiness
```
Interpret: `COMPLETE` fine. `ADDITIVE-PENDING` (expected for 0008 before it is applied). `ABSENT` means that migration was never applied.
**`PARTIAL` means STOP** and send me the output. If `schema_migrations` is ABSENT but 0001-0007 objects exist, earlier migrations were applied outside the tracker. In that case do **not** run `db:migrate:versioned` blind: it would re-run 0001-0007, and 0006 drops and recreates its archive-lock triggers. Apply only the pending files, as in step 4.

**Step 2 - verified backup** (needs `pg_dump`; creates a checksummed custom-format dump; it never prints the URL):
```bash
BACKUP_DIR=$HOME/ladybird-backups node --env-file=.env.local scripts/backup-school.js
```
Then prove it is restorable in a **disposable, empty** database whose name contains `restore`, `drill`, `test` or `disposable` (the script refuses anything else, and refuses the source DB):
```bash
CONFIRM_ISOLATED_RESTORE=YES RESTORE_TARGET_DATABASE_URL='<empty scratch DB url>' \
  node --env-file=.env.local scripts/restore-school.js <backup>.dump
```
Do not proceed without a backup that restored cleanly. Neon branching of the production branch is an additional, faster safety net.

**Step 3 - dry run (read-only after the fix in this release):**
```bash
node --env-file=.env.local scripts/migrate.js --dry-run
```

**Step 4 - apply (REQUIRES YOUR EXPLICIT APPROVAL).** If `schema_migrations` exists and 0001-0007 are recorded:
```bash
node --env-file=.env.local scripts/migrate.js
```
Otherwise apply only what step 1 showed missing, one file at a time, each in a single transaction that aborts on error:
```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f db/migrations/0008_sync_operation_idempotency.sql
# verify with npm run db:readiness, then 0009, 0010, 0011 the same way
```
Apply **0008 before** enabling the new code on that school (the save guard tolerates the reverse order, but do not rely on it).

**Step 5 - deploy** `main` to that school only, then run the health check (`npm run check:deployments`) and have a teacher save a score.
Repeat for the next school.

## C. Rollback

* **Code**: Netlify "Publish deploy" on the previous deploy / Vercel Instant Rollback. This never touches the database; the save guard means old and new code both work with or without 0008.
* **Schema**: 0008-0011 are additive, so the safe rollback is to leave them in place (old code ignores them). Dropping the new tables destroys any timetable, message or design-version data created since, so it needs separate approval. The only true data rollback is restoring the step-2 backup into a **new** database and repointing, never over the live one.

## D. Do not run on a production database

`npm run db:migrate` (applies the whole baseline `schema.sql`), `migrate.js --allow-destructive`, and any `restore-school.js` against a non-disposable target. `scripts/migrate.js --status` was safe to run only after the fix in this branch; use `db:readiness`.

## E. Not verified

Whether School 1's database has 0001-0007 applied or tracked; whether re-running any of 0001-0007 is a true no-op beyond the 0006 trigger recreate noted above; behaviour against real PostgreSQL and real Neon. The PG CI jobs (`tests/db/*`) should be green on this branch before step 4.
