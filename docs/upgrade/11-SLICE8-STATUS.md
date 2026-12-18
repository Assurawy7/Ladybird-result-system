# Slice 8 — Operations, onboarding, backups and multi-school readiness

Status: in progress. This branch is isolated on `feature/slice-8-operations-readiness`, stacked on the Slice 7 foundation. It does not change `main`, merge any earlier slice, run a migration, or deploy a school.

## Existing capabilities verified in the repository

- `scripts/check-deployments.js` checks each school descriptor independently, waits for expected commit metadata, calls that school's deep health endpoint, verifies the live provider and application identity when reported, and emits a combined status table.
- `.github/workflows/deploy-health.yml` runs on main pushes, manual dispatch and a six-hour schedule. It monitors; it does not deploy.
- `scripts/new-school.js` creates a clean school only in an empty database, creates a single Super Admin with a generated one-time password, and refuses populated school databases.
- `scripts/migrate.js` has ordered/checksummed migrations, advisory locking, dry-run/status, destructive-operation safeguards, and a pre-migration state snapshot.
- The Settings UI currently offers manual JSON export/import. The migration runner snapshot is not a full PostgreSQL backup.

## Added in this branch

- `scripts/backup-school.js`: explicit operator-run PostgreSQL custom-format backup using `pg_dump`.
- Backup output is stored in a private directory with restrictive file permissions.
- Database names are sanitized before becoming filenames; the backup path cannot be escaped through a crafted database name.
- A manifest records only non-secret host/database metadata, timestamp, file size and SHA-256 checksum.
- `verifyBackup` checks the checksum and asks `pg_restore --list` to parse the archive.
- Connection credentials are passed to the child process through environment variables, not command-line arguments or logs.
- The script does not automatically run, upload backups, restore databases, or touch school data.
- `scripts/restore-school.js` adds an explicit isolated restore drill: requires `CONFIRM_ISOLATED_RESTORE=YES`, a target database name marked restore/disposable/drill/test, a different source identity and a different database name (to guard against host aliases), a valid checksum/archive, and a target with zero public tables. Restore uses one PostgreSQL transaction and never uses `--clean` or overwrites existing objects.
- `tests/restore-school.test.js` mocks refusal paths; `tests/restore-school.pg.test.js` now performs a real `pg_dump` → checksum/archive verification → isolated `pg_restore` against two disposable PostgreSQL databases in CI, then verifies restored rows and drops both temporary databases.
- Unit checks cover URL parsing, required SSL mode, and credential-safe metadata boundaries.

## Remaining acceptance work

1. Add a scheduled backup execution strategy with encrypted off-host retention, without putting production DB credentials into unreviewed workflows.
2. Verify the new real-PostgreSQL restore job passes on the final Slice 8 head. A production-derived backup restore rehearsal and application-level validation remain separate operator tasks and must use an approved, isolated target; never use School 1 as a test target.
3. Define backup retention, encryption-at-rest, access control, alerting and recovery-point/recovery-time objectives.
4. Extend multi-school isolation tests across independent DB connections, parent links, branding, role scopes and deployment descriptors.
5. Verify onboarding against a disposable database and add a guided readiness checklist / handover report.
6. Verify deploy-health reporting for every configured school; CI test descriptors must remain non-secret.
7. Complete release runbook, school-owner sign-off and production backup verification.
8. Validate provider/application identity checks against disposable Netlify and Vercel deployments; unit tests cover mismatch detection.

## Non-negotiable safety

- Never run a backup or restore against a production database as part of CI.
- Never store database URLs, passwords or provider secrets in school descriptors, source, artifacts, or logs.
- Never restore over an existing school database. Restore drills must use a separately provisioned empty database and explicit operator action.
- Keep School 1 untouched. Do not run migrations 0008–0010 or any future migration against production.
- Do not merge or deploy until S5–S8, the consolidated migration review, backups and release acceptance are complete.

## Release procedure

- `docs/upgrade/12-RELEASE-READINESS-RUNBOOK.md` defines per-school release gates, backup and migration sequence, pilot deployment checks, stop conditions and recovery evidence. It is a procedure draft, not permission to execute production changes.\n- `docs/upgrade/13-BACKUP-RETENTION-AND-DR-PLAN.md` proposes per-school backup cadence/retention, encryption and off-site storage controls, integrity monitoring, restore rehearsal, incident roles and owner-approved RPO/RTO. It is a policy proposal; it does not enable automation or authorize production access.

## Verification status

The backup helper's unit tests are included in the regression command. A successful `pg_restore --list` check proves archive readability only; it does not prove a successful restore. The guarded restore script now has a real disposable-PostgreSQL CI acceptance test in addition to mocked refusal tests. This proves the helper's mechanics against synthetic data only; it does not verify a production backup, a production database, or a production restore.
