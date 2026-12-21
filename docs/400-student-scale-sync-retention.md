# 400-student scale: sync and retention safeguards

This is a code-path engineering note, not a claim that production traffic or Neon transfer has been measured.

## Student and result retrieval

The primary academic state is still stored in one `school_state.state` JSONB document. The browser's normal workflow expects a coherent state snapshot, and the existing role projection in `_scope.js` is applied after the database read. Do not add ad-hoc student/result pagination to the existing snapshot contract: doing so would make the browser's save baseline incomplete and could cause valid records to be omitted or overwritten.

A future student/result read API must:
- use a server-derived school scope and the existing role rules;
- return stable keyset pages (not offsets over mutable names);
- include only fields required by the current screen;
- keep a separate read model from the browser's full-state save baseline;
- prove teacher/form-teacher visibility parity and offline queue compatibility;
- fall back to the existing snapshot for old clients.

Until those conditions and browser tests exist, keep the existing snapshot contract unchanged.

## Sync transfer

The current unchanged-poll fast path reads the revision and validates the user's active account without loading the JSONB document. On a changed revision, it still returns the complete role-projected state. The incremental change-feed foundation remains feature-flagged and migration-guarded.

Do not enable `INCREMENTAL_SYNC` or apply migration 0016 as part of this implementation. The change-feed audit in `docs/phase-4-incremental-sync-audit.md` describes the missing cursor, role-projection, offline-queue and recovery tests. A feed must not be enabled until those tests pass on the actual release candidate.

## Historical data retention

The following records are audit or financial evidence and must not be automatically deleted:
- fee payments, reversals, invoice items and fee-structure history;
- attendance corrections and attendance registers;
- financial and security audit events;
- term archive manifests and restore records.

Parent notifications and operational messages may eventually support configurable retention, but only after the school owner approves a retention period and export/archive behaviour. Do not add an automatic DELETE job or silently trim the JSONB `auditLog` / `notifications` arrays.

Use `scripts/audit-school-data-growth.sql` to collect read-only row-count, table-size and JSONB-section measurements before deciding whether a retention or relational extraction project is necessary.

## Release and migration safety

- Migration 0017 is additive and is not applied by application deployment.
- Apply it only with the consolidated migration batch, a verified backup and explicit approval.
- No production school rows are modified by this work.
- Compare measured payload bytes, Neon transfer, query latency and mobile memory before and after staged rollout; source comments and in-memory traffic tests are not production measurements.
