# Slice 6 — timetable, teaching-staff portal and communications

Status: in progress. The timetable schema, authenticated endpoint, manager draft creation/editing/publishing, role-scoped published staff views, and PostgreSQL clash/immutability tests are implemented. The teacher dashboard now includes a staff workspace with today's timetable and quick links. Internal staff messaging has an additive schema, authenticated role-scoped API, in-app inbox/compose UI, read/archive actions, audit records, a delivery ledger, assignment-scope tests, handler authorization tests, and disposable-PostgreSQL tests.

External SMS/email/WhatsApp delivery is not enabled. Provider adapters, a verified staff contact-channel store, Automated real-browser A4 PDF page-size acceptance, broader staff landing-area work, and full end-to-end browser permission tests remain outstanding. Parent portal class timetable access is now implemented and tested; a separate student portal is not part of the current portal surface. Slice 5 and Slice 6 are not release-ready; migrations remain unapplied.

## Non-negotiable constraints

- Extend the existing Ladybird application; do not rewrite the JSONB school-state core or replace existing workflows.
- Preserve all school records, role assignments, class/subject assignments, parent accounts and published results.
- Keep every school's database isolated by its own deployment and `DATABASE_URL`.
- Do not apply any database migration during Slice 6. Prepare additive migration files only; apply the complete reviewed migration set once all planned slices are complete.
- Keep `main` unchanged until the feature work has passed its regression gates.
- Do not introduce homework, HR/payroll, general accounting, or online payment gateways.
- Never expose provider credentials in source, client bundles, logs or UI. Do not claim external delivery when no provider is configured.

## Workstream A — timetable

1. Administrator timetable editor supports draft creation, editing, and publishing with school days, periods, start/end times, subjects, class arms, assigned teachers, and optional rooms.
2. Server validation enforces active class/subject/teacher records and current teacher subject/class assignment pairs.
3. PostgreSQL triggers reject overlapping class, teacher, and room slots, including concurrent writes with different period numbers.
4. Published versions and slots are immutable; editing is restricted to drafts.
5. Staff views are role-scoped: administrators and academic leadership see whole-school published schedules; teachers see their own assigned slots and their form class.
6. The teacher dashboard shows today's timetable and quick links to timetable, attendance (for form teachers), reports, and staff messages.
7. Parent portal timetable access now resolves the class from the authenticated parent-child link and shows only that class's published slots. A published timetable now has a role-scoped Print / Save as PDF action using the shared isolated print root and an A4 layout; automated real-browser PDF page-size acceptance remains outstanding.

## Workstream B — teaching-staff portal

1. Reuse the existing teacher dashboard, assigned-subject workload, form-class review, attendance and score-entry modules rather than duplicating them.
2. The new staff workspace adds today's published timetable and navigation to existing staff tasks.
3. Continue with profile/contact details, assignment-change empty states, and broader mobile/print acceptance without expanding teacher permissions.
4. All timetable and message access is derived from authenticated server-side role/assignment scope; browser-supplied IDs are not trusted.

## Workstream C — communications

1. Internal staff messages support direct recipients and school-leadership all-staff broadcasts.
2. Teacher-to-teacher direct messages are restricted to colleagues sharing an active assigned subject/class or form-class scope.
3. The inbox supports read and archive state. Message bodies are escaped in the UI; recipient access is enforced server-side.
4. Message sends create audit events and idempotent in-app delivery rows.
5. The API exposes inbox, sent history, recipient lookup, read, archive, and send actions.
6. SMS/email/WhatsApp adapters and delivery lifecycle integration are not enabled. No external message is sent or reported as delivered without a configured provider and verified recipient contact channel.
7. Provider-neutral adapters, contact-channel verification, delivery retry/status UI, and provider-specific acceptance tests remain outstanding.

## Data and migration planning

The earlier phase design used lower migration numbers for timetable/messaging before the Slice 5 ledger was added. Do not reuse or overwrite migration numbers.

Proposed additive migration allocation:
- `0009_timetable_versions_and_slots.sql`: immutable timetable versions, slots, indexes, overlap triggers, and published-version protection.
- `0010_staff_communications.sql` (current filename: `0010_staff_communications.sql`): staff messages, recipients, delivery ledger, idempotency constraints, and indexes.

Student, teacher, class-arm, and subject IDs remain soft references to the existing school-state record and are validated server-side. Do not duplicate student/teacher identities into a new source of truth.

## Required tests and acceptance gates

- Unit/handler tests for every permission boundary and validation rule.
- PostgreSQL integration tests against disposable localhost databases for transactions, timetable clash constraints, published-version immutability, message recipient/read isolation, delivery idempotency, and rollback.
- Browser tests for mobile timetable editing/viewing, teacher/form-teacher scoping, published-version immutability, message audience restrictions, and delivery status. The timetable print lifecycle has a regression test; actual Chromium PDF page geometry is still a manual/automated acceptance item.
- Regression gate: full existing `npm test` plus new Slice 6 suites.
- Verify that schools without the new migrations or external provider configuration continue existing functionality safely; do not release handlers that require unapplied tables.
- Report passed, failed, not executed, and manual-verification items separately.

## Verification

- Latest Slice 6 CI run [50143829355](https://github.com/Assurawy7/Ladybird-result-system/actions/runs/50143829355): all five jobs passed (regression, browser concurrency, PostgreSQL offline-sync, PostgreSQL timetable, PostgreSQL staff communications).
- Staff messaging handler tests: 10 passed; staff messaging scope tests: 7 passed; parent timetable scope tests: 4 passed.
- Staff communications PostgreSQL tests: 5 passed; timetable PostgreSQL tests: 8 passed.
- Parent portal Chromium suite: 26 passed, including the timetable tab and cross-family access rejection. Offline IndexedDB browser suite: 13 passed.
- These checks use disposable databases and test browsers only. They do not verify production migrations, external provider delivery, A4/print acceptance, or production acceptance.

## Delivery order

1. Finish Slice 5 lifecycle/recovery safeguards.
2. Complete the staff portal and timetable portal integration.
3. Implement provider-neutral adapters and verified contact-channel storage before enabling external delivery.
4. Complete end-to-end browser permission/delivery tests and the full regression/isolated PostgreSQL suites.
5. Include migrations 0008–0010 in one consolidated migration review. No production migration or deployment is authorized by this design document.
