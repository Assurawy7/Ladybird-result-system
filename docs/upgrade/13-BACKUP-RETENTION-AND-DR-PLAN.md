# Backup retention, encryption and disaster-recovery policy

Status: proposed baseline for owner/operator approval. This document does not authorize production backup jobs, database access, restore, migration or deployment.

## 1. Scope and isolation

- Treat each school deployment and PostgreSQL database as an independent backup unit.
- Every backup must be labelled with a non-secret school slug, database name, UTC timestamp and backup-tool version.
- Never combine school databases into one archive or use one school's credentials to back up another school.
- Never use School 1 or another live school as a restore-drill target.
- Keep backup archives, manifests and restore logs out of Git, public artifacts, chat messages and client devices.

## 2. Proposed retention schedule

The following is a starting policy, not an approved retention commitment:

| Backup class | Proposed frequency | Proposed retention |
| --- | --- | --- |
| Daily | Once every 24 hours | 14 most recent successful daily backups |
| Weekly | Once every 7 days | 8 most recent successful weekly backups |
| Monthly | Once every calendar month | 12 most recent successful monthly backups |
| Pre-change | Before each approved migration or release | Retain until the change is accepted and the owner approves disposal |

Do not delete the last known-good backup. A failed or incomplete backup does not count toward retention. Retention cleanup must be scoped to one school and must never run until a newer backup has passed checksum and archive-readability verification.

The school owner must approve the final schedule and any legal, regulatory or contractual retention requirements before automation is enabled.

## 3. Encryption and storage

- Use an organization-approved off-site object-storage account with encryption at rest enabled (preferably a customer-managed KMS key where available).
- Require TLS for upload and download.
- Keep encryption keys separate from backup objects and database credentials. Restrict key administration to named operators; enable key rotation and record rotation events.
- Use least-privilege service identities: backup writers may create new objects but must not read unrelated school backups or change retention policy.
- Restrict restore access to designated operators. Require MFA for human access and audit every read, download, delete and restore.
- Enable object versioning and immutable/WORM retention where supported and approved. Do not claim immutability unless the storage policy has been verified.
- Store manifests beside archives, but do not place connection strings, usernames, passwords, access tokens or private key material in manifests.
- Do not upload backups to a personal drive, public bucket, repository, issue, workflow artifact or unapproved storage provider.

The repository backup helper currently creates a local custom-format archive and checksum manifest only. It does not encrypt, upload, schedule, retain or delete backups. These controls must be implemented in an approved storage environment before production automation.

## 4. Integrity and monitoring

For every backup:
1. Record school slug, non-secret database identity, UTC start/end time, archive size, SHA-256 checksum and tool version.
2. Verify the checksum after creation and after transfer to off-site storage.
3. Run `pg_restore --list` to confirm that PostgreSQL can parse the archive directory.
4. Alert the operator and school owner if a scheduled backup is missing, too small, fails checksum, cannot be listed, or exceeds the approved recovery-point objective.
5. Keep an access-controlled audit trail of creation, verification, transfer, retention and restore events.

A successful checksum and archive listing do not prove that a database can be restored or that the application works against it.

## 5. Restore rehearsal

- Provision a separate, empty, disposable PostgreSQL database with a distinct database name and isolated credentials.
- Confirm the source backup identity and target identity independently. Never use an alias or alternate hostname to disguise the same database.
- Verify the archive checksum and listing before restore.
- Require explicit operator approval for each restore drill.
- After restore, verify migration history, critical table counts, school identity, application health and representative read-only workflows.
- Record the source backup checksum, target database identity, restore duration, verification results and any exceptions.
- Destroy the disposable target only after evidence has been retained and the operator confirms that no further investigation is needed.

The guarded restore script has mocked refusal-path tests and a real PostgreSQL pg_dump → checksum/archive verification → isolated pg_restore integration test in CI. That CI drill uses disposable CI databases and is not a production-school restore rehearsal. A separate operator-provisioned rehearsal using the approved encrypted off-site backup remains outstanding.

## 6. Recovery objectives and incident roles

The following values are intentionally unassigned. The school owner and service operator must set and approve them before a production disaster-recovery commitment is made:

- Recovery Point Objective (RPO): **TBD per school**.
- Recovery Time Objective (RTO): **TBD per school**.
- Maximum tolerated data-entry interruption: **TBD per school**.
- Primary incident commander and alternate: **TBD**.
- Authorized restore operators: **TBD**.
- Owner/change approver and emergency contact: **TBD**.

Do not advertise a recovery guarantee until the objectives have been approved and demonstrated by timed restore rehearsals.

## 7. Incident procedure

1. Declare the incident, stop risky writes using the approved school procedure, and preserve logs and non-secret diagnostics.
2. Confirm the affected school and database identity. Do not run a multi-school recovery loop.
3. Identify the latest verified backup that meets the approved recovery point.
4. Restore only to a newly provisioned isolated target first. Do not overwrite the source database.
5. Validate data and application behavior with the school owner or delegated verifier.
6. Plan how post-backup transactions will be reconciled. Never silently discard activity recorded after the backup.
7. Obtain explicit owner approval before any production cutover or restore.
8. Record the decision, operator, approver, timestamps, backup checksum, verification evidence and follow-up actions.

Application rollback is not database rollback. Confirm that the previous application version is compatible with the schema before switching traffic.

## 8. Automation gate

Automated backup scheduling, off-site transfer and retention cleanup may be introduced only after:
- an approved storage provider, account, encryption key and access policy exist;
- per-school credentials are stored in the approved secret manager;
- a disposable PostgreSQL backup-and-restore integration test passes;
- alerting and audit evidence are verified;
- the school owner approves frequency, retention, RPO and RTO; and
- the workflow is proven unable to target another school's database.

Until then, use the backup helper only as an explicitly invoked operator procedure in a controlled environment. No production credentials belong in GitHub Actions variables unless separately reviewed and approved under the organization's secret-management policy.
