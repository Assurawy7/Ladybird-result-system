# Slice 5 — persistent offline synchronization (implementation status)

## Safety boundary

This work is isolated on `feature/slice-5-persistent-offline-sync` and PR #8. No production database migration has been applied, and no live school records have been changed by this work.

**Do not enable the client/server idempotency path in a deployment until migration `0008_sync_operation_idempotency.sql` has been applied to that deployment's database and verified.** The authenticated state-save path queries `sync_ops_applied` when an operation ID is supplied. The migration is additive, but it is still a required schema dependency.

Do not apply migration 0008 to a production database without explicit approval and a verified backup. CI uses a disposable localhost PostgreSQL service only; it never connects to Neon or school databases.

## Implemented

- Added `source/02a-offline-queue.js`, an additive IndexedDB database named `ladybird-sync`, version 1, with `ops`, `snapshots`, `drafts`, and `meta` stores. The existing media IndexedDB remains separate.
- Queue records are scoped to the authenticated user and school. No password, session cookie, access token, or other authentication credential is stored.
- The `persistNow()` workflow persists an immutable delta patch, base revision, operation ID, and matching snapshot locally before sending the authenticated patch save.
- Retries reuse the same operation ID and exact patch. An operation is marked synced only after a server-confirmed response; transient failures remain queued.
- Pending operations resume after the same user is authenticated on app load or interactive login.
- A replayed server response triggers an authoritative state refresh before the client advances its server baseline.
- The top bar exposes a live sync-status control showing pending and failed operation counts; users can request a controlled oldest-first retry without replacing queued operation IDs or payloads.
- Queue updates permit lifecycle metadata only. Operation identity, user/school scope, patch, snapshot, target record, base revision, and creation time cannot be altered through the update API.
- Confirmed queue items have large patch/snapshot payloads cleared while small sync metadata is retained.
- The service-worker install checks for queued/retrying/sending operations and defers an update if pending work exists.
- Added migration `0008_sync_operation_idempotency.sql` and transactional server idempotency handling in `state-save.js`. The migration has NOT been applied to any live database.
- Added static contract tests and real Chromium IndexedDB tests. The browser tests cover persistence across page reload, user/school isolation, failed-operation recovery, retry ordering, signed-out callback protection, and immutable queued payloads.
- Added a Chromium concurrency/rendering suite for concurrent teacher/admin saves, data preservation, and photo-loading redraws.
- Added CI workflow `.github/workflows/slice5-tests.yml` for dependency installation, the full regression suite, Chromium browser suites, and isolated PostgreSQL verification.
- Removed 27 stale `extraneous` entries from `package-lock.json` that caused Linux `npm ci` to fail due to Android-only platform packages.

## Remaining blockers before production release

1. **Endpoint integration verification:** the migration contract suite has passed on disposable PostgreSQL. The new actual-handler integration suite now exercises identical replay, request-hash mismatch, cross-user replay rejection, and transaction rollback against the same disposable service; its CI result is pending.
2. **Migration sequencing:** each deployment must receive migration 0008 before the client begins sending operation IDs. Do not assume a successful frontend preview proves the database schema is ready.
3. **Offline session lifecycle:** offline session revalidation and safe cached-state boot after a browser restart are not implemented. A user may still need an online session check before editing after reload. The queue itself does not authenticate a user.
4. **Existing local cache:** the user-scoped localStorage snapshot has not been migrated to IndexedDB; retention and cleanup policy still needs design and tests.
5. **Broader recovery scenarios:** browser tests cover IndexedDB persistence and queue ownership, but full end-to-end offline edits, network reconnection, server conflict handling, logout during an in-flight request, switching accounts during an in-flight request, and older-client compatibility still need dedicated coverage.
6. **Endpoint coverage:** only authenticated `state-save` delta patches are queued. Dedicated fees/parent-portal endpoints and separate media uploads are not covered.
7. **Service-worker race:** the update guard is an install-time check; a narrow race remains if new queued work is created after that check.
8. **Manual production acceptance:** no production deployment, live database, or real school data was used for this verification. A school-owner acceptance test and backup/recovery rehearsal remain required.

## Verification

- Latest CI run: [50099348247](https://github.com/Assurawy7/Ladybird-result-system/actions/runs/50099348247), commit `705f93516eb514bab7bb002d59921919d78409d1`.
- Regression job: passed — `npm ci` and the full `npm test` suite.
- Browser job: passed — Chromium concurrency/rendering tests and `tests/offline-sync-browser.test.js` (real IndexedDB in Chromium; no production API or database).
- The PR preview comments report successful Netlify previews for the configured school sites. Vercel reported a free-tier deployment-rate limit for one project; that is a deployment quota issue, not a successful Vercel production verification.
- These checks do not include a real PostgreSQL connection, migration 0008 execution, production data, or production acceptance testing.

## Safe next steps

1. Provision a fresh, disposable PostgreSQL test branch that is demonstrably separate from every production `DATABASE_URL`.
2. Add/run isolated integration tests for migration 0008, first application, identical replay, same-ID/different-hash rejection, different-user rejection, and rollback atomicity.
3. Finish the offline session/cache lifecycle and the in-flight logout/account-switch/reconnect browser tests.
4. Verify the migration on a disposable database, then schedule a separately backed-up migration for each deployment before enabling idempotent offline saves.
5. Re-run CI, review the complete diff, and perform a controlled school-owner acceptance test before production release.

PR #8 should not be treated as production-ready until these blockers are closed. Keep all database and deployment changes isolated from live school records until the required backup and migration checks are verified.
