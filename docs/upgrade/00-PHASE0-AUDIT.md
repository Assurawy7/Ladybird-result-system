# PHASE 0 — SOURCE CODE AUDIT

Project: Ladybird Whole-School Academic Result Management System v2.0.0
Audited: the supplied ZIP (113 files, 2.47 MB), extracted unmodified.
Baseline: git tag `baseline-original` (commit `cc19367`); pristine copy kept as `ladybird-ORIGINAL-BACKUP/`.
Method: every source, function, script, config and test file was opened. Claims marked **[PROVEN]** were
reproduced by running code (`tests/audit/phase0-probes.js`); **[CODE-READ]** were established by reading
code only; **[NOT VERIFIABLE]** need production access.

---

## 1. Existing architecture

```
Browser: index.html + app.js (generated from source/*.js, 5,583 lines, plain JS, no framework) + styles.css
   │  fetch /.netlify/functions/*   (same origin, HTTP-only cookie)
   ▼
Netlify Functions (netlify/functions/*.js, CommonJS, esbuild)   ── Cloudflare R2 (photos/logo/signatures, private bucket)
   │  @neondatabase/serverless Pool
   ▼
Neon PostgreSQL: school_state (ONE row, id=1, JSONB) · sessions · login_attempts · media(legacy, unused)
```

* **One deployment = one school = one database.** Tenancy is by deployment, not by row. This is already the
  isolation model the upgrade requires, so it is retained.
* The *entire* academic record (students, scores, users, assignments, approvals, settings, comments,
  attendance summaries, audit log) is one JSONB document. Concurrency uses a `revision` counter, row lock
  (`SELECT … FOR UPDATE`), an in-memory revision cache, and **field-level delta patches** (`source/02b-delta.js`
  → `_patch.js`) applied on top of the freshest server copy and then filtered by `buildAuthorizedState()`.
* Live sync = polling `state-get` every 5/15/45 s depending on activity.
* Build: `scripts/build.js` concatenates `source/*.js` → `app.js`, applies optional per-school branding
  (`APP_NAME`, `BRAND`, `THEME_COLOR`), and generates `service-worker.js` from the template with a content hash.
  **The build is deterministic** (rebuilding leaves the tree byte-identical).

## 2. API routes (all under `/.netlify/functions/`)

| Route | Method | Auth | Notes |
|---|---|---|---|
| `auth-login` | POST | none | bcrypt(10), constant-time dummy hash, throttle 8/user+IP and 40/IP per 15 min |
| `auth-session` | GET | cookie | light single-user query |
| `auth-logout` | POST | cookie | deletes server session |
| `state-get` | GET | cookie | returns whole record minus password fields; signed-out first load returns only school name + motto |
| `state-save` | POST | cookie | delta patch (or full state for first-ever seed); row lock; role filter `buildAuthorizedState` |
| `media-get/save/delete` | GET/POST | cookie | R2; **no per-key authorization** (see F3) |
| `ai-comments` | GET/POST | cookie | role-checked (whole-school or that class’s Form Teacher); anonymised facts only |

## 3. Roles (as implemented)

`SUPER_ADMIN, ADMIN, PRINCIPAL, ACADEMIC_SUPERVISOR, TEACHER`. “Form Teacher” is **not a role**: it is a
TEACHER with a row in `formTeacherAssignments`; a user can be Subject Teacher and Form Teacher at once.
`isWholeSchoolRole` = SUPER_ADMIN/ADMIN/PRINCIPAL/ACADEMIC_SUPERVISOR. `canManageSettings` = SUPER_ADMIN/ADMIN.
`canPublish` = SUPER_ADMIN/ADMIN/PRINCIPAL. **Absent:** Proprietor, Accountant/Bursar, Parent, Student.
Roles are mirrored client-side (`source/03-auth.js`) and enforced server-side (`_auth.js`, `_state.js`).
Unknown roles fall into the narrowest (TEACHER) write branch — a good fail-safe **[PROVEN A4]**.

## 4. Security audit

| ID | Sev | Finding | Evidence | Status |
|---|---|---|---|---|
| F1 | **High** | `state-get` sends the **entire** school record (every class’s students, guardian phones, addresses, scores, comments) to **every** signed-in user including ordinary Teachers. Writes are filtered; reads are not. This contradicts the new requirement that teachers must not receive all student records, and makes it unsafe to ever put Parents/Students in `state.users`. | **PROVEN A1** | OPEN — needs approval (changes the client↔server contract) |
| F2 | **High** | An `ADMIN` could craft a save that creates a `SUPER_ADMIN` or promotes itself; the server had no role-change guard. The UI never offers it, so only API callers could exploit it. | **PROVEN A6** | **FIXED** in this upgrade (`protectSuperAdmins`, 13 tests) |
| F3 | **High** | Media endpoints check only “signed in”. Any user can read, overwrite or **delete** any key (`logo`, `stamp`, `sig_*`, every `student_*` photo). No key-format or MIME allow-list. The existing test suite *asserts* a Teacher may do this (“rule unchanged”). | CODE-READ + `tests/server.test.js` | OPEN — needs approval (changes an asserted rule) |
| F4 | Med | A Principal/Supervisor save may write **any top-level key not on the restricted list** — every new collection I add would be writable by them unless listed. | **PROVEN A3** | OPEN — handled by design (§ Phase 1: allow-list) |
| F5 | Med | A Form Teacher’s save can delete students of their own class; nothing blocks deleting a student who has scores/invoices. | **PROVEN A2** | OPEN — will be guarded once fees exist |
| F6 | Med | `ADMIN`/`SUPER_ADMIN` saves accept the raw payload. “Wipe All Data”/“Reload Demo” are protected only by browser confirmations, not by the server. | CODE-READ (`_state.js`) | OPEN |
| F7 | Med | **Admission numbers are `LB/`+random 4 digits with no uniqueness check.** A 300-student bulk add has a **~99.4 %** chance of at least one duplicate (simulated). Fees/parent links will key on this. | simulation + CODE-READ (`08-students.js`) | OPEN — new sequential generator proposed; existing numbers never changed |
| F8 | Med | Audit log lives in the mutable JSON document and is truncated at 500 entries — not tamper-resistant and unsuitable for financial audit. | CODE-READ (`addAudit`) | Mitigated for new modules: relational append-only `audit_events` (migration 0001) |
| F9 | Low-Med | No CSRF/Origin check (SameSite=Lax limits it); CSP is *report-only*; `SESSION_SECRET` unused; 30-day sessions with no rotation or “sign out everywhere”; no password policy; **no password recovery**. | CODE-READ | OPEN |
| F10 | Low | Netlify publishes the repo root (`publish="."`): `source/`, `docs/`, `db/schema.sql`, `tests/`, `legacy/` are downloadable. No private secrets were found in tracked files (scan below). | CODE-READ + secret scan | Vercel target avoids it (`stage-public.js`); Netlify change needs approval |
| F11 | **High if live** | `legacy/firestore.rules` lets **any anonymously-signed-in** client read/write the old school record and the public config is served at `/legacy/firebase-config.js`. If the Firebase project still holds data and anonymous sign-in is on, the old copy is open. | CODE-READ | **NOT VERIFIABLE** — owner should check the Firebase console now (set rules to deny-all or delete the data once the Neon migration is verified) |
| F12 | Low | Attendance key documented as `student_session_term` with `_` but code and server split on `::`. | **PROVEN A5** | Doc fix only |

Secret scan: no database URLs, access keys, private keys or API secrets in tracked files; only the Firebase
*web* identifier (F11) and the placeholder `.env.example`.

Strengths worth preserving: bcrypt + constant-time login, hashed session tokens, HTTP-only/Secure/SameSite
cookies, login throttling that fails open, server-side write authorization, R2 bucket kept private, no
authenticated API responses in the service-worker cache, delta saves that cannot clobber others’ work.

## 5. PWA and offline — what really exists

* Service worker: app-shell cache-first, content-hash cache name, install aborts on any failed asset,
  old caches deleted on activate, never touches `/.netlify/functions/*`. **Good; retained.**
* Photos cached in IndexedDB (`ladybird-media`, v1) with daily revalidation. **Good; reused, not duplicated.**
* Whole school record cached in **`localStorage`** (`ladybird_state_cache_v1`) in plain JSON, cleared on logout.
* **Pending work is held only in memory** (`_pendingSave`, `saveTimer`, `_serverBase`). A refresh, tab close or
  browser restart while offline **loses unsynced edits** **[CODE-READ]**.
* **Offline restart is a dead end:** if the server is unreachable at boot, `loadState` falls back to the cached
  state but forces `currentUser = null` and the login view; login needs the server. So a teacher cannot even
  open the app offline after closing it **[CODE-READ — to be confirmed with a Playwright test in Phase 4]**.
* Conflict handling: server-side field-merge, last-writer-wins for the *same* field; no user-visible conflict.
* No idempotency key: a retried save is re-applied (harmless for “set” patches, not for appends).

## 6. Feature classification (what exists vs. what the brief asks for)

| Module / feature | Status | Source files involved |
|---|---|---|
| **M1 Admin dashboard** | Partially implemented (academic counts only; no attendance/fees/charts/widget layout) → *Needs improvement* | `07-dashboard.js`, `14-analytics-audit.js` |
| **M2 Students** biodata, class/section allocation, photo (compressed), custom fields, profile-completion %, status (Active/Inactive/Graduated/Transferred/Repeated), movement with preserved `enrollmentHistory` | **Already implemented** | `08-students.js`, `01-seed.js` |
| M2 online application + review/approval, sequential admission no., parent/guardian entity, emergency contacts, previous school, withdrawal, **promotion workflow**, ID cards | **Completely new** (admission no. generation = *Needs improvement*, F7) | — |
| **M3 Fees** | **Completely new.** Only `nextFees`/`examFee` per student/term, typed by the Form Teacher and printed on the report card. Must be preserved. | `11-form-review.js`, `13-reports.js` |
| **M4 Parent portal** | **Completely new.** Only a `guardianPhone` text field exists. | `08-students.js` |
| **M5 Daily attendance** | *Partially implemented:* per-student per-term **summary** (`totalDays/present/absent/late`) shown on report cards and used by AI comments. No daily register. Score-level Absent/Excused is a different thing and stays. | `13-reports.js`, `11b-ai-comments.js`, `04-engine.js` |
| **M6 Teaching-staff portal** | *Partially implemented:* teacher dashboard, assigned subjects/classes, form-teacher assignment, dual role. Missing: workload view, timetable, read-scoping (F1). | `07-dashboard.js`, `09-teachers.js`, `03-auth.js` |
| **M7 Timetable** | **Completely new** (nothing exists) | — |
| **M8 Communication** | *Partially implemented:* an empty `notifications` array and append-only merge exist, nothing writes/reads it meaningfully. Everything else **new**. | `02b-delta.js`, `_state.js` |
| **Design Studio:** school name/logo/stamp/motto/contacts; 10 report-card themes with per-template toggles (photo, attendance, affective, fees); signatures | *Partially implemented* | `21-settings-school.js`, `20-settings-domains-templates.js`, `13-reports.js` |
| Design Studio: colours/fonts/dark mode/layout/menu/dashboard designer/receipt designer/versioning | **Completely new** | `styles.css` (no theme tokens yet — to be introduced) |
| System configuration (sessions, terms, sections, classes, departments, subjects, grading, assessment, ranking, comment bank, domains) | **Already implemented** | `15`–`19`, `22` |
| Backup/restore | *Partially:* manual JSON export/import in the UI. No scheduled backups, verification, retention or restore drill. | `02-state.js`, `22-settings-users-backup.js` |
| Multi-school onboarding | *Partially:* `new-school.js` (safe: refuses a populated DB), `package-school.js` (zip packaging), per-school branding env. No registry, no CI fan-out, no Vercel. | `scripts/*` |
| Roles Proprietor/Accountant/Parent/Student | **Completely new** | — |

## 7. Database as-is

`school_state(id, state JSONB, revision, updated_at, updated_by)` · `sessions(token_hash, user_id, expires_at, user_agent)`
· `login_attempts` · `media` (legacy; media now in R2). Single migration file `db/schema.sql`, idempotent,
no versioning table, no foreign keys possible into the JSON. **There is no backup automation.**
Records referenced from relational tables will therefore be **soft references** (`student_id TEXT`) validated
server-side — see Phase 1, risk R2.

## 8. Tests as-is

12 Node suites (318 assertions) run by `npm test`; 4 Playwright suites (`test:print|ai|sync|data`) are separate.
All use mocks (no real Neon/Netlify). **Baseline result before any change: 12/12 suites, 318/318 assertions passed.**

## 9. Technical risks for the upgrade

* **R1** One-document design: read-scoping (F1) must be solved *before* Parents/Students/Accountant exist.
* **R2** Relational tables cannot hold foreign keys into JSONB student ids → orphan/rename risk. Mitigate with
  server-side existence checks, a delete-guard, and a nightly orphan report.
* **R3** Big-bang changes to the 5,583-line client would be unsafe; all UI will be additive modules in
  `source/` with the existing file-order build.
* **R4** Serverless limits: Vercel request bodies ≤ 4.5 MB (media ceiling in code is 8 MB; real photos are ~20–80 KB), 10 s function time.
* **R5** The sandbox used for this work has **no network and no real PostgreSQL**; runtime dependencies are not installed
  (empty shells), so every DB/gateway/host behaviour is verified against mocks only. Production-credential and real-host
  tests are listed as *not executed*.

## 10. Environment limitations of this audit

* No real Postgres, Neon, Netlify, Vercel, GitHub Actions or payment gateway could be reached. Nothing was deployed.
* The live Firebase project (F11) and live data could not be inspected.
* Playwright + Chromium are present; browser tests will be run for the offline work in Phase 4.
