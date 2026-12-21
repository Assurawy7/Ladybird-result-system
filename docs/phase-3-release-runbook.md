# Ladybird Phase 3 — Release and Handover Runbook

This runbook covers the existing S5–S8 implementation. It is an operator
checklist, not evidence that production deployment, provider delivery, or a
database restore drill has already succeeded.

## S5 — Offline queue and recovery

- The IndexedDB operation queue is scoped by authenticated user and school.
- Server operation IDs are retained for idempotent replay; failed operations
  require explicit retry.
- The service worker defers activation while queued work exists.
- Private snapshots are scoped to the user/school, are cleared on explicit
  logout, reject stale authentication generations, and expire after seven days.
- Offline boot intentionally exposes public sign-in branding only. It does not
  unlock private student, score, or staff records without a server-verified
  session.
- Acceptance still required on real supported browsers: offline edit, reload,
  reconnect, conflict/retry, logout/account switch, and service-worker update
  while work is pending. The Chromium test is separate from the default suite.

## S6 — Staff portal, timetable, and communications

- Staff timetable reads are filtered by role and teaching/form-teacher scope.
- Draft timetable writes and publication are server-authorized; class,
  subject, active-teacher assignment, period, room, teacher, and class clashes
  are validated on the server.
- Published timetable versions are immutable. Restore creates a new draft
  and revalidates it against current school assignments.
- Internal staff messages are scoped to leadership or staff sharing an
  assigned class. Read/archive actions apply to the signed-in recipient.
- External SMS, email, and WhatsApp delivery is optional. It is only offered
  when provider configuration exists; leadership is required to initiate it.
  Provider acceptance is not proof that a recipient read a message.
- Acceptance still required: verify each provider with school-approved
  credentials and test numbers, confirm delivery receipts/failure handling,
  and test timetable/message permissions using separate role accounts.

## S7 — Design Studio and version history

- Design tokens are allow-listed: hex colours, fixed radius choices, and
  approved font identifiers only. Arbitrary CSS, HTML, URLs, and scripts are
  not accepted.
- Dashboard widget visibility is restricted to predefined role/widget pairs.
- Only Admin and Super Admin can publish or restore school design versions.
- Acceptance still required: verify preview, save, reload, receipt output,
  dashboard layouts, and version restore on a staging school before release.

## S8 — Onboarding, backup, restore, and handover

- Treat each customer school as a separately configured tenant/deployment
  with its own verified database configuration. Do not assume that a school
  selector alone provides database isolation.
- Before onboarding: confirm school identity/branding, academic structure,
  class arms, subjects, grading scheme, staff assignments, roles, and
  notification-provider requirements.
- Create backups with `node --env-file=.env.local scripts/backup-school.js`
  (or the approved secret-injection method). Keep the output directory private.
- Verify the archive checksum and readability. A successful `pg_restore --list`
  check is not a restore drill.
- Restore only to a newly created, empty, clearly named isolated database,
  with `CONFIRM_ISOLATED_RESTORE=YES` and
  `RESTORE_TARGET_DATABASE_URL` set by the operator. Never point this at
  School 1 production.
- After an isolated restore, compare expected school records and run login,
  permissions, result/report, media, timetable, messaging, and backup health
  checks. Record the backup hash, target identifier, date, and operator.
- Handover the school admin with login/reset guidance, staff role guidance,
  term setup, backup cadence, support contact, and incident escalation steps.

## Deferred release gate — database migrations

The repository currently contains migrations 0001–0015. The later additive
schema changes include:

- 0008: offline operation idempotency.
- 0009: timetable versions and slots.
- 0010: staff communications and delivery records.
- 0011: Design Studio version history.
- 0012: parent SMS consent and delivery history.
- 0013: staff password-reset codes.
- 0014: account registration requests.
- 0015: audited term-archive restore history.

Do not assume any of these have been applied to a particular school. The
recorded migration state of each school's own database must be inspected
individually before planning the consolidated batch.

**Do not run migrations against production as part of this development work.**
Complete all planned code slices first, obtain an independently verified
backup, inspect the target migration status, rehearse the complete migration
sequence against an isolated restored copy, verify the restore, and obtain
explicit approval before any production migration. Keep School 1 production
records untouched until that approval.

## Release evidence to attach

- Current Git commit and successful main regression workflow.
- Successful deploy-health workflow and verified active deployment URL.
- Browser acceptance results for offline recovery and mobile/desktop flows.
- Role-based staff/timetable/messaging checks.
- Staging design preview/save/restore checks.
- Backup manifest/checksum and isolated restore-drill record.
- Migration status and explicit production-change approval, if applicable.
