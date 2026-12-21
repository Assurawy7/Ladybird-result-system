# Phase 4.1 — Incremental Sync Compatibility Audit

Audit basis: read-only inspection of `state-get.js`, `state-save.js`, `_patch.js`, `_scope.js`, `_sync-schema.js`, `source/02-state.js`, `source/02a-offline-queue.js`, `source/02b-delta.js`, and the existing delta/offline tests on the Phase 4 roadmap commit.

This is a code-path audit, not a live database or production test.

## Current behaviour

| Area | Existing contract | Consequence for incremental delivery |
|---|---|---|
| Revision | `school_state.revision` increments once per committed save | A durable feed needs a cursor tied to this revision, not client time. |
| Save transaction | State update, revision increment, and (when migration 0008 is available) idempotency response are committed in one transaction | Change-feed records must be inserted in this same transaction or a committed state change could have no event. |
| Save payload | Browser sends compact `02b-delta` patches; server applies them to the freshest state with `_patch.js` | The feed must represent the accepted server result, not blindly trust the incoming client patch. |
| Authorization | `buildAuthorizedState` reconciles accepted changes; archive/fee/admission/publish guards may further alter final state | Build feed entries only after all server-side guards have produced `finalState`. |
| Read scope | `stateForClient` may return a role-filtered projection when `SCOPED_READS=on`; otherwise sanitised full state | Never return raw feed records. A user's feed must enforce the same role visibility as snapshot reads. |
| Polling | `state-get` reads revision first; when changed, it returns the complete role-scoped state | This is the largest remaining transfer cost identified in `docs/data-usage.md`. |
| Client baseline | `_serverBase` is the last server state used to compute save patches | A change feed needs a separate durable read cursor and must keep the save baseline consistent with accepted remote changes. |
| Offline work | IndexedDB stores immutable queued operations scoped to user/school, with operation IDs and base revisions | Remote updates must not overwrite queued local patches; replay remains ordered and idempotent. |
| Recovery | Offline snapshots are private, scope-checked and time-limited; offline boot does not unlock private data | A missing/expired cursor must force an authenticated full snapshot, never trust a local cursor as authorisation. |
| Compatibility | Existing clients expect `state-get` full-state responses and save responses may include a full state when merged | Introduce the feed as an opt-in capability; preserve the old endpoint/response for old clients and safe fallback. |

## Main design hazards

1. **Role leakage:** a raw event stream could disclose student, guardian, score, comment, or staff information that `_scope.js` intentionally withholds.
2. **False events:** recording the client patch before server reconciliation could expose rejected edits or claim that an unauthorised change was accepted.
3. **Missing events:** writing the change feed outside the `state-save` transaction could leave a revision without its corresponding feed entry.
4. **Cursor gaps:** retention, cold starts, old clients, or deleted history can leave a client cursor that cannot be served. The only safe recovery is a fresh authenticated snapshot.
5. **Offline conflicts:** applying remote changes directly over local unsaved edits can destroy user work. Queue payloads and IDs must remain immutable.
6. **Projection complexity:** filtering individual changed paths is not automatically equivalent to projecting the complete state. The feed must prove parity with `projectStateForUser`, including assignment changes that alter which records a teacher can see.
7. **Multi-school boundaries:** derive school identity from the authenticated server/database context. Never accept a client-supplied tenant ID as the authority for feed reads or writes.
8. **Legacy schema:** migration 0008 is already guarded because the idempotency ledger may not exist on every school. A new feed schema must also have a safe capability check and a full-state fallback until the consolidated migration batch is approved and applied.
9. **Non-state endpoints:** timetable, messaging, fees, media, and other feature endpoints may write their own tables without incrementing `school_state.revision`. Phase 4.1 must explicitly decide which domains are in scope; it must not silently claim to deliver every app update.

## Proposed compatibility contract

- Keep `state-get` as the authoritative full-snapshot and compatibility endpoint.
- Add a separate, feature-flagged feed capability/read endpoint. A client must explicitly negotiate support before using it.
- Cursor is an opaque server-issued value tied to a school database and revision. Treat malformed, expired, future, or cross-scope cursors as a request for snapshot recovery, not as permission.
- Feed entries are generated from the server-accepted transition from previous state to final state, after all permission and business guards.
- Feed insertion and school-state revision update are atomic in the same PostgreSQL transaction.
- Feed responses are projected for the authenticated user. The safest first implementation may use conservative invalidation markers (e.g. “refresh this authorised domain”) where a fine-grained patch cannot be proven safe.
- If a role/assignment/configuration change alters a user's visibility, return a full snapshot-required response rather than attempting an incomplete filtered patch.
- Client applies each revision once, in order. Duplicate events are harmless. A missing revision, unsupported event version, or failed patch application triggers snapshot recovery.
- Never apply a remote patch over an active local edit without reconciling it against the pending operation queue.
- Feature flag remains off by default until tests prove parity and a staged school validates it.

## Test matrix required before implementation is enabled

| Test | Expected result |
|---|---|
| Admin receives a normal score change | Only authorised data; cursor advances exactly once. |
| Teacher receives an assigned subject score change | Assigned record updates; unrelated class/subject remains invisible. |
| Teacher assignment is removed | Visibility is revoked immediately; snapshot-required response is acceptable. |
| Teacher assignment is added | Newly visible records are loaded through a safe snapshot or authorised event. |
| Guardian phone/address changes | Roles that cannot read the fields never receive them in events. |
| Rejected or filtered client patch | No feed event claims the rejected mutation. |
| Archive/fee/admission guard modifies final state | Feed describes the committed final transition only. |
| Two saves race | Ordered revisions, no missing or duplicate committed events. |
| Duplicate operation ID replay | No new revision and no duplicate feed event. |
| Event insert fails | Entire state transaction rolls back. |
| Cursor older than retention | Explicit snapshot-required response; no silent partial sync. |
| Cursor is future-dated/malformed/cross-school | Rejected or snapshot-required; no data leakage. |
| Offline queue has pending operations | Remote sync does not mutate queued operation IDs or payloads. |
| Browser reload/reconnect | Cursor resumes or falls back safely; no duplicate local application. |
| Old client without feed support | Existing full-state sync continues unchanged. |
| Feature endpoint writes outside school_state | Behaviour is documented; no false claim that the feed covers it. |

## Existing test assets

- `tests/delta-save.test.js`: patch generation/application, stale saves, record-level merge and role restrictions.
- `tests/offline-sync-browser.test.js`: real IndexedDB queue persistence, scope isolation, immutable operations, snapshot lifecycle and retry.
- `tests/offline-sync-contract.test.js`, `tests/offline-session-recovery.test.js`, `tests/offline-sync-status-isolation.test.js`: offline lifecycle contracts.
- `tests/scope.test.js`, `tests/scope-ui-smoke.test.js`: read projection and scope completeness.
- `tests/db/state-save.pg.test.js`, `tests/db/sync-ops.pg.test.js`: PostgreSQL transaction/idempotency coverage when an isolated test database is configured.

The current tree has no dedicated state-get change-feed contract or end-to-end cursor browser test. Those must be added before enabling the feed.

## Implementation decision

Do not modify the live sync protocol or add a migration in this audit step. The next coding slice should add isolated server-side feed primitives and transaction tests behind a disabled feature flag, then add the endpoint and client negotiation only after the role-projection and offline-queue tests pass.
