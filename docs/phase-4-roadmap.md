# Ladybird Phase 4 — Scalability and Product Completion

Status: roadmap established from the deferred work recorded in the repository. This document is a development plan, not evidence that any feature or production release is complete.

## Goals

1. Reduce mobile data use and database transfer as school size and concurrent activity grow.
2. Complete deferred parent/guardian workflows using the existing notification foundation.
3. Add online payments only with server-side verification, reconciliation, and auditable financial records.
4. Close the remaining high-value academic design and operational gaps without destabilising existing workflows.

Phase 4 development may proceed while Phase 3 acceptance evidence is being collected, but Phase 4 is not a production-release approval. Phase 3 regression, browser, deployment, provider, and isolated-restore gates remain mandatory.

## P4.1 — Incremental change delivery (first priority)

The current state-get endpoint checks revisions cheaply, but when a revision changes it can still return the complete compressed school-state document. Replace this transfer pattern incrementally with a durable change feed.

- Audit every state-save mutation path and identify a canonical, tenant-scoped change representation.
- Design an append-only change-log schema with monotonically ordered cursors, bounded retention, and indexes suitable for school/user scope.
- Record a change entry atomically with the corresponding school-state revision and idempotency result.
- Add a read endpoint that returns changes after a cursor, with server-side authentication and the same role/record visibility rules as normal state reads.
- Preserve a safe full-snapshot fallback for first login, expired cursors, unsupported clients, and integrity mismatches.
- Update clients to apply changes idempotently, detect cursor gaps, and fall back to a fresh snapshot without losing queued offline work.
- Measure bytes transferred and Neon reads for idle polls, one-record changes, concurrent score entry, and full snapshot recovery.

Acceptance: old and new clients can coexist during rollout; duplicate delivery is harmless; cursor expiry recovers safely; tenant and role isolation are tested; the existing offline queue remains intact; no private data is exposed to an unauthorised session.

## P4.2 — Parent/guardian communication

Build on the existing provider adapter and guardian contact fields.

- Parent/guardian contact verification and consent records.
- Leadership-controlled fee reminders, absence notices, and result-publication notifications.
- Message templates, recipient previews, delivery history, retry rules, and opt-out handling.
- Avoid sending sensitive student results to unverified or non-consenting contacts.
- Provider configuration remains optional; internal app workflows must continue when providers are absent.

Acceptance: consent and role checks are enforced server-side; fake-provider tests cover retries and failures; live-provider tests use school-approved credentials and test recipients only.

## P4.3 — Online payment verification

A separate, security-critical workstream.

- Select a supported payment gateway and define the exact supported payment flows.
- Verify transactions server-to-server; never trust a browser success redirect.
- Validate amount, currency, school/tenant, student, reference, and transaction status.
- Make webhook processing idempotent and resistant to replay.
- Preserve manual cash/transfer/POS recording and distinguish verified online payments.
- Add immutable audit/reconciliation records, refund/reversal handling, and finance reports.
- Test in gateway sandbox before any live credentials or production activation.

Acceptance: duplicate webhooks cannot duplicate receipts or balances; forged callbacks and amount mismatches are rejected; reconciliation is repeatable; financial tests pass against an isolated database. No live payment activation without explicit approval.

## P4.4 — Academic workflow and document design gaps

Prioritise the documented gaps based on user value and browser-test feasibility:

- Custom report-card and invoice layout options that preserve A4 fit and legibility.
- A safer visual timetable editing experience, only after keyboard, touch, clash, and restore acceptance tests are defined.
- Persistent deployment-health history and school-level operational visibility.
- Keep existing report-card templates, receipt/invoice output, and role-based dashboard layouts backward compatible.

Acceptance: real Chromium print/layout tests cover all existing report themes and representative class sizes; timetable edits are server-validated; historical health records are tenant-scoped.

## P4.5 — Scale, observability, and release hardening

- Define performance budgets for state size, API response bytes, sync latency, and database queries.
- Add structured, secret-safe operational metrics and actionable error reporting.
- Test realistic school sizes and concurrent staff activity.
- Verify retention/cleanup policies for change logs and notification records.
- Document rollback and staged rollout for old/new client compatibility.

Acceptance: repeatable load/traffic tests, bounded storage growth, no cross-school leakage, and an operator-ready rollback procedure.

## Delivery order

1. P4.1 incremental change delivery — design and compatibility tests first, then implementation behind a feature flag.
2. P4.2 parent/guardian communication.
3. P4.3 online payment verification (separate isolated security review).
4. P4.4 academic/document design gaps.
5. P4.5 performance, observability, and release hardening.

## Production and migration safeguards

- Development must not run production migrations or mutate School 1 data.
- Additive schema changes are documented and tested against disposable fixtures/isolated databases first.
- Keep the consolidated migration batch deferred until all planned slices are complete.
- Before any production migration: independently verify a backup, inspect each school's migration state, rehearse the complete migration sequence against an isolated restored copy, verify the restore, and obtain explicit user approval.
- Never describe a feature as production-ready solely because static tests or fake providers pass.

## First implementation task

Complete a read-only audit of state-save and state-get paths, patch shapes, role-scoped reads, idempotency handling, offline cursor state, and current browser sync tests. Produce a compatibility matrix and test plan before introducing a schema or changing the live sync protocol.
