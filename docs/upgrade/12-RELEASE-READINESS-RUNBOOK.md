# Ladybird release-readiness and migration runbook

Status: draft operational procedure. This document is not an authorization to access production, run migrations, restore databases, merge branches or deploy.

## Release gates (all must be green)

- [ ] Slices 5–8 are complete on their final branch heads; every required CI job passes on those exact heads.
- [ ] Pull requests #8–#11 have been reviewed together as one dependency stack; no branch is merged early.
- [ ] The full migration set (0008–0014) has been reviewed for ordering, additive compatibility, checksums, indexes, locks and rollback implications. Migrations 0012–0014 add parent SMS consent/delivery history, staff password-reset codes and verified account-registration requests.
- [ ] A staging school with a separate disposable database has completed the migrations, application smoke tests, offline replay tests, timetable tests and staff messaging tests.
- [ ] A fresh encrypted backup has been created for each production school database using an approved secure destination and access policy.
- [ ] Backup manifests/checksums and archive readability are verified; a restore has been rehearsed against a separately provisioned empty disposable database.
- [ ] The school owner has approved the maintenance window, migration plan, deployment order, recovery point and named operator.
- [ ] Monitoring, support contact, incident owner and stop/rollback decision-maker are available throughout the window.

A failed or unchecked gate means STOP. A successful CI migration test is not a production backup or a production restore.

## School isolation rules

1. Treat every school as an independent deployment and independent database. Never use one school's DATABASE_URL for another school.
2. Resolve the school descriptor and deployment URL before each operation. Verify the intended school name, host and database name through a trusted operator channel.
3. Do not put database URLs, passwords, access tokens or provider secrets in commits, descriptors, screenshots, chat messages, artifacts or command logs.
4. Do not use School 1 as a test, restore or migration rehearsal target.
5. Never run a multi-school loop that mutates databases without an explicit per-school approval and recorded preflight result.

## Preflight and backup

For each school, separately:

1. Announce the maintenance window and temporarily stop score entry, approvals and other writes using the approved school procedure.
2. Confirm the live deployment and database identity. Record non-secret identifiers only.
3. Check current schema migration status and application health. Save the output with the change record.
4. Create a PostgreSQL custom-format backup using the reviewed `scripts/backup-school.js` procedure.
5. Store the backup in the approved encrypted, access-controlled off-host location. Keep the checksum manifest beside it; do not commit either file.
6. Verify the checksum and archive listing. Record backup timestamp, database identity, size and SHA-256; never record credentials.
7. Confirm the isolated restore rehearsal has completed successfully for the same backup process and document the application-level verification.

If any backup or identity check fails, STOP. Do not begin migrations.


## Backup protection, retention and restore evidence

The repository backup command creates a local PostgreSQL custom-format archive and a SHA-256 manifest. It does not encrypt, upload, replicate, rotate, or retain backups on behalf of a school. A successful CI backup/restore drill proves the script path against disposable CI PostgreSQL only; it is not evidence that any production school currently has a protected backup.

Before production release, the school owner and designated data operator must approve a written policy covering:

- **Encryption:** encrypt archives before they leave the operator's controlled environment; use an organization-approved encryption mechanism with keys stored separately in a managed secrets/key service. Never commit keys or place them beside the archive.
- **Off-site isolation:** store encrypted archives in an approved off-site object-storage account or backup vault that is separate from the application hosting account and production database credentials. Enable private access, least privilege, audit logging and versioning/object lock where supported.
- **Retention:** choose and record daily, weekly and monthly retention periods based on school requirements and applicable law. A suggested starting policy for owner review is 14 daily, 8 weekly and 12 monthly recovery points; this is a proposal, not a configured default or compliance guarantee.
- **Verification:** verify SHA-256 and archive readability after upload; periodically restore a randomly selected retained backup into a new empty isolated database and perform application-level checks for expected student, result, fee and attendance records.
- **Recovery evidence:** record the backup time, source school identity, archive checksum, storage object reference, encryption-key reference (never key material), restore time, target identity, verification outcome, operator and approver.
- **Access and disposal:** restrict restore permission to named operators; review access periodically; expire/delete backups only according to the approved retention schedule and legal hold requirements.

Do not report a school as protected merely because the backup script ran or CI passed. Protection is established only when the encrypted off-site copy, retention controls and restore evidence are verified for that specific school's database.

## Migration sequence

The currently planned upgrade migrations are:

1. `0008` — persistent offline synchronization and idempotent state-save replay.
2. `0009` — timetable versions, slots and publication rules.
3. `0010` — staff communications and recipient/delivery records.
4. `0011` — immutable Design Studio versions and publication pointer.
5. `0012` — parent SMS consent and delivery history.
6. `0013` — staff one-time password-reset codes.
7. `0014` — parent/staff registration requests and admin approval.

The ordered migration runner is responsible for checksums, migration tracking, advisory locking and transaction boundaries. Do not rename or edit an applied migration. Do not skip a pending migration or manually run SQL fragments.

For each school database:

1. Run the migration runner in status/dry-run mode and compare the plan with the reviewed migration manifest.
2. Confirm the reported database identity and expected pending versions.
3. Obtain the recorded go-ahead from the school owner/change approver.
4. Run the complete reviewed migration sequence using the approved operator environment.
5. Immediately re-run migration status and confirm every expected version/checksum is recorded.
6. Run database and application smoke checks before reopening writes.

Do not run these migrations now as part of development work. This runbook does not grant approval.

## Deployment and smoke checks

Deploy only the reviewed release commit to one pilot school first. Confirm the live build commit and deep health response identify the intended application, provider and that school's own database.

Pilot checks:

- Login/logout and role boundaries for Super Admin, Admin, Proprietor, Accountant, Supervisor and Teacher.
- Existing student profiles, photos, scores, attendance, fees, approvals and report cards remain intact.
- Teacher and administrator concurrent score saves preserve all fields and reject stale/malformed patches safely.
- Offline edits survive reload, retry with the same operation identity, isolate users/schools and reconcile server replay before the local baseline advances.
- Timetable drafts validate teacher/class/subject assignments and clashes; published versions cannot be edited.
- Staff inbox, recipient scopes, read/archive and idempotency work; no external SMS/email/WhatsApp delivery is assumed unless a separately approved provider integration exists.
- Report-card printing, PDF output, receipts and mobile layouts render correctly.
- Parent links expose only their linked children and published information.
- Health check reports the expected commit, provider, application identity and own-database connectivity.

Only after the pilot passes and the owner accepts it should the same controlled procedure be considered for another school. Do not bulk deploy all schools automatically.

## Stop conditions and recovery

Stop the rollout immediately if the database identity is unexpected, a backup cannot be verified, a migration fails, schema checksums differ, health is red, the wrong commit is live, or any student/score/fee data appears missing or cross-school visible.

- Keep the school in maintenance/read-only mode while investigating.
- Preserve logs and non-secret diagnostics. Do not retry a failed migration blindly.
- Because these migrations are additive and there is no approved reverse migration, do not improvise SQL rollback or delete migration records.
- Prefer application rollback only when the previous application version is compatible with the newly added schema. Confirm compatibility before switching versions.
- If data recovery is required, use the separately approved disaster-recovery procedure and a verified backup. A restore is destructive to the target and must never point at a live school database without explicit, separately documented owner approval.
- Reconcile writes made after the backup before restoring or replacing any database. Do not silently discard post-backup school activity.

## Closeout evidence

For each school, retain a change record containing:

- School slug and deployment host (no credentials).
- Approved release commit and deployed commit.
- Migration versions and checksums.
- Backup timestamp, checksum, archive verification and protected storage location reference.
- Restore rehearsal reference and verification result.
- Pre/post health and smoke-test results.
- Start/end time, operator, approver, exceptions and final acceptance.

Keep evidence access-controlled and retain it under the school's approved records policy.


### Migration 0011 — Design Studio versions

After migrations 0008, 0009 and 0010, apply `0011_design_studio_versions.sql` in the same controlled release window. It creates append-only design version records and a single published-version pointer. Verify the immutability trigger, publication pointer and restore-as-new-version behavior using the disposable PostgreSQL test before any school database is considered. Never apply this migration to production until a fresh verified backup exists and the operator has explicit approval.
