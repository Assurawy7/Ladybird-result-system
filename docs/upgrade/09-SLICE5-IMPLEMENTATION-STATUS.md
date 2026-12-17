# Slice 5 — persistent offline synchronization (implementation status)

## Safety boundary

This work is isolated on `feature/slice-5-persistent-offline-sync` (PR #8) and is also included in the Slice 6 integration branch (PR #9). No production database migration has been applied, and no live school records have been changed by this work.

**Do not enable the client/server idempotency path in a deployment until migration `0008_sync_operation_idempotency.sql` has been applied to that deployment's database and verified.** The authenticated state-save path queries `sync_ops_applied` when an operation ID is supplied. The migration is additive, but it remains a required schema dependency.

Do not apply migration 0008 to a production database without explicit approval and a verified backup. CI uses disposable localhost PostgreSQL only; it never connects to Neon or school databases.

## Implemented

- Added an IndexedDB database named `ladybird-sync`, version 1, with `ops`, `snapshots`, `drafts`, and `meta` stores. The existing media IndexedDB remains separate.
- Queue records are scoped to the authenticated user and school. No password, session cookie, access token, or other authentication credential is stored.
- `persistNow()` persists an immutable delta patch, base revision, operation ID, and matching snapshot before sending the authenticated patch save.
- Retries reuse the same operation ID and exact patch. An operation is marked synced only after a server-confirmed response; transient failures remain queued.
- Pending operations resume after the same user is authenticated on app load or interactive login.
- Replayed server responses trigger an authoritative state refresh before the client advances its server baseline.
- The top bar exposes pending/failed sync counts and a controlled oldest-first manual retry.
- Queue updates permit lifecycle metadata only. Operation identity, user/school scope, patch, snapshot, target, base revision, and creation time cannot be altered.
- Confirmed queue items have large patch/snapshot payloads cleared while small sync metadata is retained.
- Service-worker installation checks for pending work before and after asset caching. Activation checks again before cache cleanup and client claim; tests cover queue creation during installation and before activation.
- If an old save request completes after an account/session change, the callback does not apply its response to the new user's state. It releases the old save lock and resumes a pending save for the newly authenticated user.
- Migration `0008_sync_operation_idempotency.sql` and transactional server idempotency handling are implemented. The migration has NOT been applied to any live database.
- PostgreSQL endpoint tests cover first commit, identical replay, mismatched request hash, cross-user replay rejection, rollback atomicity, legacy schema compatibility, and older cached clients sending whole-record saves without an operation ID.
- Chromium IndexedDB tests cover reload persistence, user/school isolation, failed-operation recovery, retry ordering, signed-out callback protection, and immutable queued payloads.
- Chromium concurrency/rendering tests cover concurrent teacher/admin saves, data preservation, and photo-loading redraws.

## Remaining blockers before production release

1. **Migration sequencing:** every deployment must receive and verify migration 0008 before the client begins sending operation IDs. A frontend preview does not prove the database schema is ready.
2. **Offline session lifecycle:** offline session revalidation and safe cached-state boot after a browser restart are not implemented. A user may need an online session check before editing after reload. The queue itself does not authenticate a user.
3. **Local cache migration:** the user-scoped localStorage snapshot has not been migrated to IndexedDB; retention and cleanup policy still needs design and tests.
4. **End-to-end recovery:** queue reload, isolation, retry, and service-worker race tests pass. A dedicated real-browser scenario for a logout/account switch while a state-save HTTP request is still in flight, followed by reconnect and conflict recovery, remains to be added.
5. **Endpoint coverage:** only authenticated `state-save` delta patches are queued. Fees/parent-portal endpoints and separate media uploads are not covered.
6. **Manual production acceptance:** no production deployment, live database, or real school data was used. A school-owner acceptance test and backup/recovery rehearsal remain required.

## Verification

- PR #8 CI run [50141034167](https://github.com/Assurawy7/Ladybird-result-system/actions/runs/50141034167): regression, Chromium browser, and PostgreSQL sync jobs passed.
- PR #9 CI run [50143829355](https://github.com/Assurawy7/Ladybird-result-system/actions/runs/50143829355): full regression, Chromium browser, offline-sync PostgreSQL, timetable PostgreSQL, and staff-communications PostgreSQL jobs passed.
- The state-save PostgreSQL endpoint suite includes 6 passing checks, including older whole-record client compatibility.
- The service-worker offline queue race suite includes 4 passing checks.
- The parent portal Chromium suite includes 26 passing checks, and the offline IndexedDB browser suite includes 13 passing checks.
- These checks use disposable PostgreSQL and test browsers only. They do not include migration 0008 execution on a live database, production data, or production acceptance testing.

## Safe next steps

1. Add the dedicated in-flight logout/account-switch/reconnect browser scenario and finish the local cache/session lifecycle review.
2. Review the complete migration 0008 diff and confirm its additive behavior against the deployed baseline.
3. Keep migration 0008 in the consolidated migration review until every planned slice is complete.
4. Only after explicit approval and a verified backup, schedule each deployment's migration separately, then enable the client idempotency path.
5. Keep PR #8 and PR #9 draft/unmerged until all slices, release checks, and school-owner acceptance are complete.

No production migration, merge, or deployment is authorized by this status report.
