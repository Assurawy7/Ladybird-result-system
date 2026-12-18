# Integration status: Slices 5-8 reconciled on `main` (tree of `7c7c3d0`)

Applied directly to `main` (built on `7c7c3d0`), as six commits. There is no separate branch. Nothing here touches production.
No migration was applied, no database was contacted, nothing was deployed.

## 1. Silent regressions found and restored

The slice branches were stacked but diverged, so `main` (= Slice 8 tree) had lost working features that earlier slices shipped.
Each was restored from the slice that last had it, and is now guarded by `tests/integration-regression-guard.test.js`.

| # | Lost feature | Lost in | Evidence | Restored from |
|---|---|---|---|---|
| 1 | Timetable **Print / Save-as-PDF** (function, button, A4 print CSS) and its test | Slice 7 | `printTimetable` absent in Slices 7 and 8 | Slice 6 (`34-timetable.js`, `styles.css` print block) |
| 2 | **Role-based dashboard widget designer** (Teacher/Admin/Proprietor/Accountant): UI, dashboard wiring, tests | Slice 8 | server `_design-service.js` still persisted `dashboardLayouts` but nothing in the client set or applied them | Slice 7 (`36-design-studio.js` block, `07-dashboard.js`) |
| 3 | **Receipt accent colour and compact density** had no visual effect: JS emitted `--receipt-accent` / `rcpt-compact` but the CSS rules were gone | Slice 8 | CSS rules absent | Slice 7 `styles.css` receipt rules |
| 4 | Design-studio test coverage shrank 19 -> 10 assertions (dashboard layouts, hostile-input receipt normaliser) | Slice 8 | diff of `design-studio.test.js` | restored (receipt default adapted to Slice 8's `#14213D`) |

Also completed: design **version history now captures and restores `dashboardLayouts`** (`37-design-version-history.js`), matching what the server already returned.

Slice 8's own receipt-appearance UI (a different implementation from Slice 7's) was kept as is; Slice 7's receipt card was deliberately **not** restored.

Test bug fixed (not a feature bug): the Slice 6 `timetable-print.test.js` seeded its fixture before loading the module, whose top-level `var _ttData = null` erased it. It failed identically on the untouched Slice 6 snapshot, which is probably why it was dropped. Fixture is now seeded after load; assertions unchanged.

## 2. Production-safety fixes

1. **Save guard for migration 0008** (`netlify/functions/_sync-schema.js`, `state-save.js`).
   The Slice 5+ client attaches an operation ID to every save. The server ledger columns (`request_hash`, `response`) only exist after migration 0008. Code deployed *before* 0008 would answer every save with a missing-column error. The handler now checks `information_schema` (read-only, cached) and, if 0008 is absent, saves exactly as legacy clients do. Once 0008 is applied, behaviour is unchanged (replay, 409 on mismatch).
   Trade-off: until 0008 is applied, a lost-response retry is not de-duplicated by op ID. Saves remain delta patches reconciled against the freshest revision.
2. **`scripts/migrate.js --status` and `--dry-run` are now strictly read-only.** Previously both ran `CREATE TABLE IF NOT EXISTS schema_migrations` first.
3. **`npm run db:readiness`** (`scripts/schema-readiness.js`): a `BEGIN READ ONLY` report of which migrations' tables, columns and triggers already exist. Prints host and database name only, never credentials. Classifies `COMPLETE`, `ABSENT`, `ADDITIVE-PENDING`, `PARTIAL` (the last means stop and investigate).

## 2b. Feature completed: timetable version history and restore

Spec item "restore previous timetable versions" had no implementation (no server action, no UI). Added:

* `GET /timetable?action=versions` lists published and archived versions with period counts (managers only).
* `POST /timetable {action:"restore-version", versionId}` clones the chosen version into a **new draft**. Published versions are immutable, so restore never edits them. The clone goes through the existing `saveDraft` validation, so a teacher who has since left, a changed assignment or a clash is rejected (409 `RESTORE_INVALID`) instead of being republished. Fresh slot IDs are generated; an audit record `DRAFT_RESTORED_FROM` names the source.
* Manager UI: "Previous timetable versions" card with a confirm step.
* No schema change; no migration.
* `tests/timetable-restore.test.js`: 28 assertions on an in-memory fake database, including failure paths, no-partial-write on a refused restore, and no existence probing for unauthorised callers. Two deliberate mutations (reusing slot ids; removing the permission check) were confirmed to be caught.

## 2c. Deliberately NOT built, and why

| Item | Reason |
|---|---|
| Online payment gateway with server-side verification | Needs a gateway account and a webhook, and a schema change: `payments.method` has a database CHECK limited to CASH/TRANSFER/POS (migration 0003), so an ONLINE method means altering the live payments table. Financial code that cannot be exercised against the real gateway or PostgreSQL here must not be shipped as "working". Needs its own approved slice with sandbox credentials |
| SMS / email / WhatsApp delivery | Needs provider accounts, credentials, sender registration and a contact-verification flow. An adapter with no provider would be dead code |
| Report-card and invoice designers, custom CSS, visual drag-and-drop timetable editor, deployment registry dashboard | Large UI features that cannot be validated in a browser in this environment; not started so nothing half-built reaches production |

## 3. Test results (what was actually executed, Node 22, no network)

| Group | Result |
|---|---|
| `npm test` chain, each script run individually | **44 passed, 5 failed**, all 5 `Cannot find module '@neondatabase/serverless'` (driver not installable offline) |
| Those 5 re-run with throwaway stub drivers kept outside the repo (`NODE_PATH`) | **5 passed**: `staff-messages-scope`, `portal`, `portal-timetable`, `term-archives`, `design-versions-contract`. Stubbed driver, so they prove logic that does not reach a real database. Total: 49 of 49 scripts pass, 5 of them only with stubs |
| New or restored this round | `timetable-restore` (28), `sync-schema-guard` (16), `schema-readiness` (10), `integration-regression-guard` (10), `migrate` (+3, now 23), `timetable-print` (11), `design-studio` (restored dashboard and hostile-input assertions). The guard tests were verified to FAIL on the original code (save guard on the original handler; regression guard on unmodified `main`) |
| **NOT executed** | all PostgreSQL suites (`tests/db/*`, restore drill), all Chromium suites (concurrency, offline-sync browser, portal browser, print, receipts), Netlify and Vercel live deploys, real payment/SMS/email providers |
| Offline planner | the real migration planner was dry-run against a fake client over `db/migrations`: 11 pending, 0 problems, only SELECTs issued. This is **not** a check against School 1's real schema |

Caveat: the save-guard tests use a fake database that I wrote to simulate both schema states. They prove the logic, not real PostgreSQL behaviour. Run `tests/db/state-save.pg.test.js` in CI/Codespaces to confirm.

## 4. Gap analysis vs the master specification (read from code and docs, not all exercised)

| Area | State |
|---|---|
| Fees, invoices, installments, receipts, reports | Implemented (migration 0003, `fees.js`, `30-fees.js`) |
| **Online payment gateways with server-side verification** | **Not implemented.** No gateway code exists. Manual recording only |
| Parents portal, admissions, daily attendance, term archives | Implemented (0002, 0004, 0005-0007) |
| Teaching-staff scope, timetable (draft/publish/clash detection) | Implemented (0009) |
| Timetable version **restore** | Implemented in this round (section 2b). Visual **drag-and-drop**: not present |
| Staff messaging with delivery history | Internal messaging implemented (0010) |
| **SMS / Email / WhatsApp providers** | **Not implemented** (documented as disabled). Needs a provider account, credentials and a verified-contact flow |
| Design Studio: tokens, versioning, receipt design, dashboard designer | Implemented; dashboard designer now restored |
| Custom **report-card designer**, invoice designer, custom CSS | Not verified / not found |
| Persistent offline queue (IndexedDB), idempotent sync | Implemented (Slice 5); browser-level tests not executed here |
| Backup and isolated restore scripts | Implemented; not executed here (need `pg_dump`) |
| Multi-platform: Netlify and Vercel router, `check-deployments` | Implemented; live deploys not executed |
| Central deployment registry dashboard, onboarding automation beyond `new-school.js` | Partial; not verified |
| 0009: trigger blocks UPDATE of a PUBLISHED version, so `ARCHIVED` status can never be set | Known; harmless today because nothing archives |

## 5. Known unresolved items

* Server default receipt accent (`#2150BE` in `_design-service.js`) differs from Slice 8's client default (`#14213D`). The client always sends its value, so this has no live effect. Left alone because a contract test pins it.
* `index.html`, `app.js` and `service-worker.js` are generated and committed. They were regenerated from source in the final commit; resolve future merge conflicts in `source/` and regenerate.
* Remaining workstreams need real credentials or infrastructure and should each be a separate approved slice: payment gateway verification, SMS/email/WhatsApp adapters, report-card/invoice designer, deployment registry.
