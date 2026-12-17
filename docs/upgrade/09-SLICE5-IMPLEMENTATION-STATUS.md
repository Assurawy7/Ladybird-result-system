# Slice 5 — persistent offline synchronization (implementation status)

## Safety boundary

This work is isolated on `feature/slice-5-persistent-offline-sync` and its draft PR. It has not been merged into `main`. The client save path on this branch is integrated with a durable IndexedDB queue for authenticated `state-save` delta patches. Do not deploy this branch until the migration and remaining recovery/testing work are complete.

No production database migration has been applied, and no live school records have been changed by this work.

## Implemented

- Added `source/02a-offline-queue.js`, an additive IndexedDB database named `ladybird-sync`, version 1, with `ops`, `snapshots`, `drafts`, and `meta` stores.
- Queue records are scoped to the authenticated user and school. No password, session cookie, access token, or other authentication credential is stored.
- The existing `persistNow()` workflow persists an immutable delta patch, base revision, operation ID, and matching snapshot locally before sending the authenticated patch save.
- Retries reuse the same operation ID and exact patch. An operation is marked synced only after a server-confirmed response; transient failures remain queued.
- Pending operations resume after the same user is authenticated on app load or interactive login.
- A replayed server response triggers an authoritative state refresh before the client advances its server baseline.
- The top bar exposes a live sync-status control showing pending and failed operation counts; users can request a controlled oldest-first retry without replacing queued operation IDs or payloads.
- Queue creation and status transitions refresh the indicator, and manual recovery moves the oldest failed item back into the normal ordered retry flow.
- Confirmed queue items have large patch/snapshot payloads cleared while small sync metadata is retained.
- The service-worker install checks for queued/retrying/sending operations and defers an update if pending work exists.
- Added migration `0008_sync_operation_idempotency.sql` and transactional idempotency handling in `state-save.js`. The migration has NOT been applied to any live database.
- Added `tests/offline-sync-contract.test.js` to check integration contracts and parse generated JS artifacts.
- Removed 27 stale `extraneous` entries from `package-lock.json` that caused Linux `npm ci` to fail due to Android-only platform packages.
- Added CI workflow `.github/workflows/slice5-tests.yml` for `npm ci` and the full `npm test` suite.

## Not yet complete — do not deploy or merge as production-ready

1. Offline session revalidation and safe offline boot after a browser restart are not implemented. A user may still need an online session check before editing after reload.
2. The recovery control retries one failed operation per manual recovery action; a richer guided recovery experience and clearer conflict resolution remain future work.
3. The existing user-scoped localStorage snapshot has not been migrated to IndexedDB; retention and cleanup policy still needs design and tests.
4. Browser-level tests for offline edits, refresh/restart, reconnection, conflict handling, logout/user switching, and older-client compatibility have not been completed.
5. Real PostgreSQL tests for migration 0008, duplicate operation replay, request-hash mismatch, and transaction rollback have not been completed on a disposable database.
6. Only authenticated `state-save` delta patches are queued. Dedicated fees/parent-portal endpoints and separate media uploads are not covered.
7. The service-worker update guard is an install-time check; a narrow race remains if new queued work is created after that check.

## Verification

- CI run for latest branch commit `79a5d634edfec244a294d7c91763ec0fe36f865e` (run `50075113886`) completed successfully: dependency installation and the full regression workflow passed.
- This workflow runs `npm ci` and `npm test`; it does not perform browser-driven IndexedDB tests or connect to PostgreSQL.
- Static contract tests do not replace real IndexedDB/browser tests or PostgreSQL integration tests.

## Next steps

1. Implement safe offline session revalidation and cached-state boot without treating an expired session as authenticated.
2. Define and test IndexedDB snapshot migration/retention without deleting existing local data.
3. Add browser restart/reconnect/conflict/logout/user-switch tests using isolated test data.
4. Run PostgreSQL idempotency tests against a disposable database with migration 0008.
5. Close the service-worker install/activate race and verify older-client compatibility.
6. Re-run all CI checks and review the complete diff before considering merge.

Keep this PR in draft. Do not apply migration 0008 to a production database without an explicit approval and a verified backup.
