# Slice 5 — persistent offline synchronization (implementation status)

## Safety boundary

This slice is being developed on `feature/slice-5-persistent-offline-sync`, branched from the audited `main` baseline. It does not modify production data or the active browser save workflow. It adds a pending versioned database migration and an optional idempotency capability to the server save endpoint; ordinary browser saves remain unchanged until client integration is complete.

## Implemented in this branch

- Added `source/02a-offline-queue.js`, an additive IndexedDB foundation.
- Database name/version: `ladybird-sync` / version 1.
- Object stores: `ops`, `snapshots`, `drafts`, and `meta`.
- Queue records include operation ID, authenticated user ID, school scope, operation type, record ID, payload, base revision, timestamp, status, retry count, and last error.
- Snapshot keys are scoped by school and user.
- No password, session cookie, access token, or other authentication credential is stored.
- Existing `ladybird-media` database remains separate and is not migrated or cleared.

## Not yet connected — do not describe Slice 5 as complete

- Existing `persistNow()` still uses the in-memory `_pendingSave` path.
- Existing full-state local cache still uses localStorage.
- The browser does not yet send operation IDs, so ordinary saves do not yet use the `sync_ops_applied` ledger.
- Queue replay, server-confirmed acknowledgement, retry backoff, and conflict resolution are not wired.
- Offline session revalidation and safe offline boot are not implemented.
- The service worker update flow does not yet wait for queued work.
- Browser refresh/restart tests for queued edits have not yet been run.

## Required next implementation steps

1. **Done:** extend the server save transaction to accept an operation ID, check/insert `sync_ops_applied` atomically, and return the original result for a replayed operation. Apply migration `0008_sync_operation_idempotency.sql` to a disposable test database before testing this path.
2. Integrate the queue with the existing delta-save path: persist the exact patch before presenting a local-save acknowledgement; retain it until a server-confirmed response is received.
3. Ensure failed/conflicted operations remain recoverable and do not silently overwrite newer server revisions.
4. Add an explicit sync status/count/retry interface without changing existing save semantics for older clients.
5. Move the user-scoped offline snapshot to IndexedDB; define and test a safe retention/migration policy before retiring the legacy localStorage cache.
6. Add service-worker update deferral while pending operations exist.
7. Add browser tests for offline edits, refresh, browser restart, reconnection, duplicate replay, conflict handling, logout/user switching, and old-client compatibility.
8. Run all existing regression suites and real PostgreSQL tests on a disposable database branch.

## Verification

No application build, browser test, or real PostgreSQL test has been executed for this branch yet. The new module is not production-active until the integration and tests above are complete.