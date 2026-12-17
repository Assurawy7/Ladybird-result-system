# PHASE 1 — TECHNICAL DESIGN

Principle: **extend, never replace.** The JSONB school record, delta saves, the `source/` → `app.js` build, the
service worker and every existing workflow stay. New capability is added beside them.

## 0. Decisions that need your approval (nothing below is implemented until you say yes)

| # | Decision | Why it needs approval | My recommendation |
|---|---|---|---|
| **D1** | **Role-scoped reads.** `state-get` returns each role only what it may see (Teacher: own classes’ students and own score pairs; Form Teacher: own class in full; Accountant/Proprietor: no academic detail). Whole-school roles unchanged. | Changes the client↔server contract of the most important endpoint; client screens that assume “everything is in `state`” must be checked. | **Yes — mandatory** for the Parent/Teacher/Accountant requirements. Ship behind a per-school flag `SCOPED_READS=on`, default off, enabled school by school after the regression run. |
| **D2** | **Parents and Students are NOT stored in `state.users`.** They get their own tables (`portal_accounts`, `guardians`, `guardian_students`) and their own endpoints that return only their linked children’s *published* data. They can never call `state-get`. | New identity store + a new `account_type` on `sessions`. | **Yes.** It is the only design where a parent cannot receive the whole school record. |
| **D3** | **Media authorization.** Key-format allow-list (`logo`, `stamp`, `sig_<id>`, `student_<id>`); image MIME allow-list; writes: `logo/stamp/sig` = SUPER_ADMIN/ADMIN, `student_*` = whole-school roles or that class’s Form Teacher; reads: scoped like D1. | Overturns a rule the current test-suite asserts (“Teacher may delete any media”). I will update that test only on your approval. | **Yes.** |
| **D4** | **Money stored as integer kobo (BIGINT)**, displayed as ₦. | Schema decision that is expensive to change later. | **Yes** (no floating-point errors in balances). |
| **D5** | **No online payments (DECIDED).** Fees are recorded manually by the Accountant/authorised staff: cash, bank transfer, POS, instalments. No payment gateway, no card/bank credentials, no webhooks anywhere in the system. | — | **Approved: remove online payments entirely.** |
| **D6** | **Roles:** add `PROPRIETOR`, `ACCOUNTANT`, plus portal identities `PARENT`, `STUDENT`. Keep `ACADEMIC_SUPERVISOR` exactly as is (legacy, whole-school academic, cannot publish/settings) — documented as “Academic Supervisor (legacy)”; no account is renamed or invalidated. | Role naming. | As stated. |
| **D7** | **Sequential admission numbers** for *new* students (`<PREFIX>/<YEAR>/<0001>`, per-school prefix, unique-checked server-side). Existing numbers are never rewritten; duplicates among existing students are reported, not auto-fixed. | Fixes F7 for new data only. | Yes. |
| **D8** | **Netlify publish directory.** Switch from `publish="."` to a staged `public/` folder so source/docs/tests are not downloadable (Vercel already does this). | Touches the production Netlify config of existing schools. | Yes, after one school is verified. |
| **D9** | **Multi-deploy mechanism.** (A) Each host project is connected to the same GitHub repo and auto-deploys on push (zero new infrastructure, already satisfies “one push, many deployments” for both Netlify and Vercel) **plus** a GitHub Action that, after each push, health-checks every school and posts one status table; or (B) the Action itself deploys every school with the host CLIs. | Which fits how your two live schools are wired today. | **A + the Action** (simpler, no hosting tokens in GitHub for deploys, health/reporting only). B is designed in §8 if you prefer. |
| **D10** | **Firebase legacy (finding F11).** Please check the Firebase console for project `ladybird-school` today. | I cannot see it. | Set rules to deny-all, or delete the old data once Neon is verified. |

Already done without approval because it only *removes* an exploit and changes no legitimate workflow: **F2**
(ADMIN→SUPER_ADMIN escalation).

## 1. Target architecture

```
                        ┌──────────── one GitHub repo (main) ────────────┐
                        │ source/  netlify/functions/  platform/  api/   │
                        │ db/migrations/  schools/*.json (non-secret)    │
                        └───────────────┬─────────────────────────────────┘
      push ─►  host project per school (Netlify OR Vercel) ─► own env vars + own Neon DB (+ own R2 bucket)
                        │
Browser ─ /.netlify/functions/* ─(Vercel: rewrite to /api/*)─► thin wrapper ─► shared handlers in netlify/functions
                                                                              │
                                    ┌─────────────────────────────────────────┴──────────────┐
                                    │ JSONB school_state (academic core, unchanged)          │
                                    │ + new relational tables (finance, parents, attendance, │
                                    │   timetable, admissions, design, sync ledger, audit)   │
                                    └────────────────────────────────────────────────────────┘
```

Provider code lives only in `platform/` and `api/`. **Already built:** `platform/vercel-adapter.js`, 10 `api/*.js`
wrappers, `vercel.json` (rewrite keeps browser code unchanged; same CSP/headers), `scripts/stage-public.js`,
`netlify/functions/health.js`, with 18 tests.

## 2. Database design (all additive; money = BIGINT kobo; ids = TEXT/UUID; every table in its school’s own DB)

| Area | Tables (key columns) |
|---|---|
| **Foundation (migration 0001, done)** | `audit_events` (append-only; trigger blocks UPDATE/DELETE), `sync_ops_applied(op_id PK …)`, `app_meta`, `schema_migrations` |
| **Finance (0003)** | `fee_categories`, `fee_structures` (+`fee_structure_history`), `fee_assignments` (class/session/term/student/group), `invoices`, `invoice_items`, `payments` (UNIQUE `reference`), `payment_allocations`, `receipts` (UNIQUE number from a per-school sequence), `adjustments` (discount/scholarship/waiver with approver), `payment_reversals` (references original; originals never deleted). *(No gateway tables: online payments were removed by decision D5.)* Financial writes in one transaction; `payments`/`receipts`/`payment_reversals` protected by the same no-UPDATE/DELETE trigger; balance is *derived*, never typed. |
| **Parents (0002 done; rest later)** | **Done in 0002:** `portal_accounts` (PARENT/STUDENT, unique username/email/phone), `guardian_students(account_id, student_id, relationship, verified_by, verified_at)`, `admission_counters`. **Later, with the portal endpoints:** `notification_prefs`, and `sessions.account_type` (deliberately NOT added yet: nothing uses it, and adding a column the login queries depend on before the migration is applied everywhere could break sign-in) |
| **Attendance (0004)** | `attendance_sessions(class_arm_id, date, taken_by, UNIQUE(class_arm_id,date))`, `attendance_marks(session_id, student_id, status[P/A/L/E], note)`, `attendance_corrections` (who/why/before/after). A rollup job writes the existing `state.attendance[student::session::term]` summary so **report cards keep working untouched**. |
| **Timetable (0005)** | `tt_versions(status draft/published, created_by, snapshot JSONB)`, `tt_periods`, `tt_slots(version, day, period, class_arm, subject, teacher, room)` with partial UNIQUE indexes that make teacher/room/class clashes impossible in the database as well as the editor |
| **Admissions (0006)** | `applications`, `application_decisions`, `admission_counters` (sequential numbers) |
| **Design (0007)** | `design_configs(id, status draft/published, tokens JSONB, created_by, created_at)` — immutable versions; “restore” = publish an older version as a new row |
| **Messaging (0008)** | `messages`, `message_recipients(status queued/sent/delivered/failed, provider_ref)`, `announcements` |
| **Backups (0009)** | `backup_runs(kind, size, checksum, verified_at)` |

Student/teacher/class identifiers stay in JSONB; relational rows hold them as **soft references** validated
server-side. The server blocks deleting (or changing the id of) a student who has invoices/payments/attendance, and a
nightly “orphan check” reports any drift.

## 3. Migration plan

`scripts/migrate.js` (**done, 20 tests**): applies the original `db/schema.sql` then `db/migrations/NNNN_*.sql`
one transaction each, with checksum lock, out-of-order refusal, destructive-SQL refusal (needs marker **and**
`--allow-destructive --backup-confirmed`), automatic pre-migration snapshot, `--dry-run`, `--status`, advisory lock.
Rollback of an additive migration = leave the empty new tables (harmless) or run the paired
`NNNN_name.down.md` instructions; the pre-migration snapshot restores `school_state` if ever needed.

## 4. API design

One contract, thin wrappers. New handlers follow the existing shape `(event) → {statusCode, headers, body}` and
are exported once; Netlify loads them directly, Vercel via `api/<name>.js`. Planned groups:
`fees-*` (config, invoices, payments [manual], receipts, reports, reverse),
`portal-auth-*`, `portal-me`, `portal-results`, `portal-fees`, `attendance-*`, `timetable-*`, `admissions-*`,
`design-*`, `notify-*`, `sync-push`/`sync-pull`, `backup-*`. Every handler: authenticate → authorize (shared
`_authz.js`) → validate input against a schema → act in a transaction → write `audit_events`. Errors never echo
internal details (pattern already in the adapter).

## 5. Permission matrix (server-enforced; ✔ full · ◐ scoped · – none)

| Capability | SUPER_ADMIN | PROPRIETOR | ADMIN | PRINCIPAL | ACCOUNTANT | TEACHER | FORM TEACHER (+) | PARENT | STUDENT |
|---|---|---|---|---|---|---|---|---|---|
| Design Studio, system settings, roles | ✔ | – | – | – | – | – | – | – | – |
| Create/modify SUPER_ADMIN | ✔ | – | – | – | – | – | – | – | – |
| Users (non-super) | ✔ | – | ◐ | – | – | – | – | – | – |
| Students & admissions | ✔ | view stats | ✔ | view | view names (billing) | ◐ own pairs | ◐ own class | own children | self |
| Score entry | ✔ | – | ✔ | ✔ | – | ◐ own subject×class | ◐ + own class | – | – |
| Approve / publish results | ✔ | – | ✔ | ✔ (publish) | – | – | review own class | – | – |
| Read published results | ✔ | summary | ✔ | ✔ | – | ◐ | ◐ own class | own children | self |
| Fee structures, invoices, payments, receipts | ✔ (config) | view reports | view | – | ✔ | – | – | own invoices | – |
| Reverse a payment | ✔ | – | – | – | ✔ (reason + 2nd approver config) | – | – | – | – |
| Mark daily attendance | ✔ | – | ✔ | ✔ | – | ◐ own classes | ◐ own class | view own children | – |
| Timetable design / publish | ✔ | – | – | – | – | view own | view own class | view | view |
| Announcements / audience select | ✔ | – | ✔ | ✔ academic | ✔ fee reminders | – | ◐ own class | receive | receive |
| Audit log, backups | ✔ | view | view | – | financial only | – | – | – | – |

Legacy `ACADEMIC_SUPERVISOR` keeps today’s permissions. Teacher/Form-Teacher scope is always derived from
`teacherAssignments` / `formTeacherAssignments` on the server, never from client claims.

## 6. Offline synchronization design (Phase 4)

* **IndexedDB `ladybird-sync` (versioned migrations v1…)**: stores `ops` (queue), `snapshots` (per tenant+user
  school record), `drafts`, `meta` (last sync, revision, tenant id). Existing `ladybird-media` DB is reused as is.
* **Operation record**: `{opId (UUID), userId, tenantId, type, recordKey, payload (delta patch), baseRevision,
  before (for score/attendance cells), createdAt, status: queued|sending|synced|failed|conflict, attempts, lastError}`.
  Written to IndexedDB **before** the UI is told “saved locally”, so refresh/restart cannot lose it.
* **Client change detection** keeps using the existing `deltaBuild(_serverBase, state)`; the new queue persists its
  output instead of relying on `_pendingSave`.
* **Server**: `sync_ops_applied` makes replays idempotent (same `opId` → stored result returned, nothing re-applied).
  Score/attendance ops carry the value the user *saw*; if the server now holds a different value that is neither
  the old nor the new one → **conflict**, not overwrite: stored, returned, shown in a resolve screen
  (keep mine / keep theirs / edit). Everything else uses the existing safe field-merge.
* **Confirmed only on server acknowledgement**; failed ops are kept and retryable; the UI indicator shows the
  seven states you listed with pending count, manual sync, last-sync time.
* **Offline start without a password**: the app stores a *non-secret* session hint (user id, role, tenant, last
  verified time) and the user-scoped snapshot; on boot with no network it opens in clearly-labelled offline mode
  for that same user. The HTTP-only cookie (never readable by JS) authenticates the queue when the network returns;
  if it has expired, the user signs in and the queue is replayed under the *same* user id (ops from a different
  user are refused). No password, token or cookie is ever stored in IndexedDB/localStorage.
* **Never offline**: publish, final approval, online-payment confirmation, account creation, security settings,
  financial reversals. A payment entered offline is stored locally as `pending` and only becomes a recorded payment (with a receipt number) once the server accepts it for that authorised user; a duplicate reference is refused.
* **Privacy**: snapshot is scoped to the user’s role (D1), stored per tenant+user, wiped on logout, expires after a
  configurable offline window (default 14 days), and `localStorage` full-record cache is retired.
* **Service worker**: keep app-shell design; add versioned cache cleanup and an update flow that *waits* until the
  queue is empty (or user confirms) before activating; still never caches `/.netlify/functions/*` or `/api/*`.

## 7. Multi-school isolation strategy

* Isolation boundary = **the deployment**: own DB (`DATABASE_URL`), own R2 bucket, own secrets, own domain, own
  `school_state`. No shared database, no cross-school endpoint exists.
* Non-secret school descriptors live in `schools/<slug>.json` (name, provider, project id, branch, domain, brand
  folder). Secrets exist only as host env vars / GitHub Secrets named by slug.
* A software update never writes school data: code deploys; school config is in that school’s DB (`design_configs`,
  settings in `school_state`) and `brand/<slug>/`.
* A future central registry stores deployment metadata only (id, provider, URL, version, status), never records.
* Isolation tests (Phase 6): two simulated schools with separate fake DBs; assert no handler can resolve the other’s
  connection, branding/settings/users independent, parent accounts rejected across schools.

## 8. Hosting compatibility and deployment coordination

* **Done:** Netlify unchanged; Vercel via adapter + rewrite; `health` endpoint (`?deep=1` checks that deployment’s own DB, returns no data).
* **Next (D9):** `.github/workflows/deploy-health.yml` — matrix over `schools/*.json`, `fail-fast: false`, each job
  independent: wait for the host deployment, call `/health?deep=1`, record version/time/status, publish one summary table
  (and, optionally, a static `ops/status.json` with metadata only). Option B adds a per-school CLI deploy job using
  `NETLIFY_AUTH_TOKEN_<SLUG>` / `VERCEL_TOKEN_<SLUG>` GitHub Secrets. Rollback: host “redeploy previous” per school, or
  `git revert` + push; DB migrations are additive so code rollback never needs a DB rollback.
* `new-school.js` / `package-school.js` are **extended, not replaced**: a new `scripts/onboard-school.js` wraps them
  (create/verify DB → versioned migrate → seed clean school → generate one-time Super Admin password → write
  `schools/<slug>.json` → print the env-var checklist → readiness check). It refuses any populated database.

## 9. UI/UX plan

Additive modules in `source/` (file order = load order, same build): `24-theme.js` (design tokens → CSS variables;
`styles.css` gains a `:root` token layer that defaults to today’s exact colours so nothing changes visually),
`25-sync-ui.js`, `30-fees.js`, `31-attendance.js`, `32-timetable.js`, `33-admissions.js`, `34-comms.js`,
`35-design-studio.js`, a separate lightweight `portal.html` + `portal.js` for Parents/Students (so parents never
download staff code). Mobile-first workflows: score-entry and attendance as one-student-per-row tap targets with
sticky save state; tables become cards under 640 px; print CSS for report cards/receipts/timetables is kept A4.
Design Studio stores *tokens only* from an allow-list (hex colours, font from a fixed list, radii, toggles); **no custom
CSS and no HTML/JS injection in v1**; draft → live preview → publish → restore previous → reset default.

## 10. Testing strategy

Keep the 12 existing suites green after every slice (gate). Each module ships with unit tests (mocked DB, as today)
and, where a real database is needed (transactions, triggers, unique indexes), a **`tests/db/` suite that runs against
a real Postgres when `TEST_DATABASE_URL` is provided and is reported as “not executed” otherwise** — I will never mark
those as passed from mocks. Playwright covers offline refresh/restart/sync/conflict, mobile layouts and print. Results
are reported as: passed / failed / not executed / needs production credentials / needs manual verification.

## 11. Delivery slices (each is shippable and regression-gated)

| Slice | Contents | State |
|---|---|---|
| **S0** | Audit, baseline tag, design (this folder) | **done** |
| **S1** | F2 fix · migration framework · Vercel adapter · health · stage-public | **done** (51 new tests, 318 old still pass) |
| **S2** | D1 scoped reads · D3 media authz · D2 portal identity tables · D6 roles · D7 admission numbers · D9 deploy-health Action · D10 Firebase lock-down files | **done** (see 03-SLICE2-REPORT.md) |
| **S3** | Fees & payments (manual only, kobo) + delete-guard for students with fee records | **built and tested here against an in-memory store**; the real-PostgreSQL run is for you to do (see 06-SLICE3-GUIDE.md) |
| **S4** | Parent portal (accounts, sign-in, results/report card, fees/receipts, attendance, notices, publication alerts) · daily attendance (registers, corrections, summaries, warnings) | **built and tested here against an in-memory store + real Chromium**; real-PostgreSQL run is yours to do (08-SLICE4-GUIDE.md) |
| **S5** | Persistent offline queue + conflict UI + SW update flow | **NOT STARTED** (touches the core save path; needs its own careful browser testing) |
| **S6** | Timetable · teaching-staff portal · communication (SMS/email/WhatsApp, internal messaging) | **NOT STARTED** (in-app parent announcements/alerts exist from S4) |
| **S7** | Design Studio · dashboard designer · report/receipt designer | **NOT STARTED** |
| **S8** | Deploy-health workflow · onboarding script · backups/restore drill · multi-school isolation tests · handover docs | |
