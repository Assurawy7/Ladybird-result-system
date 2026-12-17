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

- The existing `persistNow()` workflow now persists an immutable delta patch, base revision, operation ID and matching local snapshot to IndexedDB before sending an authenticated patch save.
- Retries reuse the same operation ID and exact patch. The item is marked synced only after a server-confirmed response; failed/transient operations remain in the queue.
- Pending work is resumed after the same user has been authenticated on app load or interactive login.
- A replayed response triggers an authoritative state refresh before the client advances its server baseline, preventing a lost-response retry from resubmitting an already-applied change.
- The existing `_pendingSave` timer remains as the in-page scheduler, but IndexedDB now holds the durable pending operation.
- Confirmed queue items have their large local patch/snapshot payloads cleared while retaining small sync metadata.
- The service-worker install now checks the persistent queue and aborts an update while queued/retrying/sending operations exist; the current active worker/cache remains in place.
- Offline session revalidation and safe offline boot are not implemented.
- The service worker update flow does not yet wait for queued work.
- Browser refresh/restart tests for queued edits have not yet been run.

## Required next implementation steps

1. **Done:** extend the server save transaction to accept an operation ID, check/insert `sync_ops_applied` atomically, and return the original result for a replayed operation. Apply migration `0008_sync_operation_idempotency.sql` to a disposable test database before testing this path.
2. **Initial integration done:** persist the exact delta patch and snapshot before sending; retry with the same ID; acknowledge only after the server confirms; resume after authenticated reload.
3. Ensure failed/conflicted operations remain recoverable and do not silently overwrite newer server revisions.
4. Add an explicit sync status/count/retry interface without changing existing save semantics for older clients.
5. Move the user-scoped offline snapshot to IndexedDB; define and test a safe retention/migration policy before retiring the legacy localStorage cache.
6. Add service-worker update deferral while pending operations exist.
7. Add browser tests for offline edits, refresh, browser restart, reconnection, duplicate replay, conflict handling, logout/user switching, and old-client compatibility.
8. Run all existing regression suites and real PostgreSQL tests on a disposable database branch.

## Verification

- Added `.github/workflows/slice5-tests.yml` to run `npm ci` and the full `npm test` regression suite on pushes and pull requests.
- The first CI attempt exposed 27 stale `extraneous` package entries in `package-lock.json`, including Android-only Rollup binaries that caused `EBADPLATFORM` on Linux. Those stale entries were removed.
- CI passed both dependency installation and the full build/regression suite on commit `29cd9af6d7754de4f8640d7e112edf99980854f5` (before the later service-worker guard and static contract test were added).
- Added `tests/offline-sync-contract.test.js` to check the queue/server/service-worker integration and parse the generated JS artifacts; the newest CI run is still pending.
- No real PostgreSQL idempotency test or browser offline/restart test has yet been confirmed successful.
- IndexedDB snapshot migration, explicit pending-count/retry/recovery UI, conflict recovery tests and disposable PostgreSQL verification remain outstanding. The current queue covers authenticated `state-save` delta patches only; separate media uploads and dedicated fees/parent-portal API operations are not yet queued. Do not deploy this branch until those are completed.