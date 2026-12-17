# Slice 6 — timetable, teaching-staff portal and communications

Status: in progress. Timetable schema, authenticated endpoint, manager draft creation/editing/publishing, role-scoped published views, and initial PostgreSQL/browser regression coverage are implemented. Staff messaging now has an additive schema, authenticated role-scoped API, in-app inbox/compose UI, delivery ledger and disposable-PostgreSQL tests. The broader staff landing-area integration, provider adapters and end-to-end permission/browser tests remain outstanding. Slice 5 and Slice 6 are not release-ready; migrations remain unapplied.

## Non-negotiable constraints

- Extend the existing Ladybird application; do not rewrite the JSONB school-state core or replace existing workflows.
- Preserve all school records, role assignments, class/subject assignments, parent accounts and published results.
- Keep every school's database isolated by its own deployment and `DATABASE_URL`.
- Do not apply any database migration during Slice 6. Prepare additive migration files only; apply the complete reviewed migration set once all planned slices are complete.
- Keep `main` unchanged until the feature work has passed its regression gates.
- Do not introduce homework, HR/payroll, general accounting, or online payment gateways.
- Never expose provider credentials in source, client bundles, logs or UI.

## Workstream A — timetable

1. Build an administrator timetable editor for draft timetables, with school days, periods, start/end times, breaks, subjects, class arms, assigned teachers and optional rooms.
2. Enforce existing teacher and form-teacher assignments on the server. A timetable must not grant a teacher access to another class or subject.
3. Detect and reject overlapping teacher, room and class slots. Validate both in the editor and transactionally on the server; database uniqueness constraints must protect concurrent edits.
4. Support draft, preview, publish and version history. Publishing creates an immutable version; editing a published timetable creates a new draft rather than mutating the published version.
5. Provide role-scoped views: administrators can design/publish; teachers see their own timetable; form teachers see their assigned class; parent/student portal users see only the relevant published class timetable.
6. Provide responsive mobile views and print-friendly A4 timetable output.

## Workstream B — teaching-staff portal

1. Add a dedicated teacher landing area showing the signed-in teacher's profile, active subject/class assignments, form-class assignment (when present), today's timetable, attendance entry points, score-entry tasks, class-review tasks and relevant announcements.
2. Preserve dual Teacher + Form Teacher behaviour. Form-teacher privileges are additive and only apply to currently active `formTeacherAssignments`.
3. Derive all scope from authenticated server-side assignments. Do not trust class, subject, teacher or role IDs supplied by the browser.
4. Keep the existing teacher restrictions: subject teachers only access their assigned subject/class pairs; form teachers can access their own class within existing permissions; whole-school roles retain their existing access.
5. Do not duplicate existing score entry, attendance, report-card or class-review modules. Link to and reuse them.
6. Include clear empty states, assignment changes, inactive-account handling and mobile-first navigation.

## Workstream C — communications

1. Extend the existing parent announcements and result-publication alerts rather than creating a parallel announcements system.
2. Support audience targeting by role and authorized class arm. Administrators may manage school-wide notices; principals may send academic notices; accountants may send approved fee reminders; teachers/form teachers may communicate only within their authorized scope.
3. Add internal staff messaging with sender, recipients, message body, timestamps, read state, archive state and audit events. Prevent unauthorized cross-class or cross-school recipient discovery.
4. Add provider-neutral SMS, email and WhatsApp delivery adapters. Provider selection and credentials are server-side environment configuration; never assume a provider is configured.
5. Track each recipient's delivery lifecycle (queued, sent, delivered, failed), provider reference and safe failure reason. Retry must not send duplicates; use a stable message/delivery idempotency key.
6. Keep in-app notices usable without external providers. If no provider is configured, show the channel as unavailable and do not claim a message was sent.
7. Add delivery summaries and audit history. Do not expose phone numbers or email addresses to users who lack permission.

## Data and migration planning

The current repository already contains migrations through `0008_sync_operation_idempotency.sql`. The earlier Phase 1 design used lower numbers for timetable and messaging before the Slice 5 ledger was added. Do not reuse or overwrite those migration numbers.

Proposed additive migration allocation (subject to final schema review):
- `0009_timetable_versions_and_slots.sql`: immutable timetable versions, periods, slots, indexes and clash constraints.
- `0010_communications_and_delivery.sql`: announcements extensions, internal messages, recipients/delivery attempts, idempotency constraints and indexes.

Treat student, teacher, class-arm and subject IDs as soft references to the existing school-state record and validate them server-side. Do not duplicate or migrate existing student/teacher identities into a new source of truth.

## Required tests and acceptance gates

- Unit/handler tests for every permission boundary and validation rule.
- PostgreSQL integration tests against disposable localhost databases for transactions, clash constraints, version publication, delivery idempotency and rollback.
- Browser tests for mobile timetable editing/viewing, teacher/form-teacher scoping, published-version immutability, message audience restrictions and delivery status.
- Regression gate: full existing `npm test` plus new Slice 6 suites.
- Verify that schools without the new migrations or external provider configuration continue to use existing functionality safely; do not release new handlers that require unapplied tables.
- Report passed, failed, not executed and manual-verification items separately.

## Delivery order

1. Finalize and verify Slice 5 lifecycle/recovery safeguards.
2. Implement timetable schema, handlers, UI and tests.
3. Implement the teaching-staff portal using existing modules and server-enforced scope.
4. Implement communications data model, handlers, provider adapters, UI and tests.
5. Run the complete regression and disposable-PostgreSQL suites.
6. Include Slice 6 migrations in the eventual combined migration review. No production migration or deployment is authorized by this design document.
