# Slice 2 report — approved decisions implemented

Branch `feature/ladybird-whole-school-upgrade`. Approvals received: D1 yes · D2 yes · D3 yes · D4 yes · **D5 no online payments** · D6 as stated · D7 yes · D8 yes *after one school is verified (not done)* · D9 option A + Action · D10 lock down / delete after Neon verified.

## What changed

| Decision | Change | Files |
|---|---|---|
| **D1 scoped reads** | `projectStateForUser()` decides what each role *receives*. Whole-school roles: unchanged. Teacher: students/scores of assigned classes+subjects, own class in full if Form Teacher; other classes never leave the server; guardian phone/address/DOB/custom fields hidden for classes they only teach; no audit log; colleagues by name only. Accountant: billing identity only. Proprietor: read-only overview. Unknown roles: school name only. Also applied to the `state-save` response (it used to echo the whole record). **Default OFF** (`SCOPED_READS=on` per school). | new `_scope.js`; edited `state-get.js`, `state-save.js` |
| **D3 media permissions** | Key allow-list; images only (PNG/JPEG/WebP/GIF, no SVG/HTML); logo/stamp/signatures = Super Admin/Admin to change; student photo = whole-school roles or that class's Form Teacher (a Form Teacher may also pre-upload for a student not yet saved — needed by the add-student flow); reads follow class assignment; Accountant none. | new `_media-authz.js`; edited `media-save/get/delete.js`; `tests/server.test.js` (the legacy "any user may delete any photo" assertions replaced by 19 stricter ones — the approved rule change) |
| **D6 roles** | `PROPRIETOR`, `ACCOUNTANT` added end to end: labels, navigation (Proprietor: dashboard/students/reports/analytics; Accountant: dashboard/students), landing dashboards, creatable by Admin/Super Admin, **read-only on the school record server-side** (can only edit own profile). `ACADEMIC_SUPERVISOR` untouched; no account renamed or invalidated. | `source/03,05,07,14,22`; `_state.js` |
| **D7 admission numbers** | New students get `PREFIX/YY/NNNN` from an atomic database counter (`admission-next`, blocks of up to 500 for bulk import). Existing numbers never changed. Typed duplicates blocked on the device; server refuses a new/changed duplicate with a clear message (HTTP 422, shown once, no retry loop). If the counter table is missing or the device is offline, the old numbering is used as a fallback. | new `admission-next.js`, `_admission.js`, `api/admission-next.js`, migration `0002`; `source/02,08`; `state-save.js` |
| **D2 portal identity** | Tables for Parent/Student accounts and parent-child links, deliberately outside the staff user list. **No endpoints yet** (slice 4); nothing uses them. | migration `0002` |
| **D9 deploy health** | `.github/workflows/deploy-health.yml` + `scripts/check-deployments.js` + `schools/` descriptors. After each push (and every 6 h) each school is checked in its own job: live commit = pushed commit? its own database answers? One combined table. Needs **no secrets**. `build-info.json` stamps each deployment's commit. | new |
| **D10 Firebase** | `legacy/firestore.deny-all.rules` + `legacy/LOCK-DOWN-FIREBASE.md` (steps). **You must apply them in the Firebase console — I cannot.** | new |
| **D4** | Applies when fees are built (slice 3): all money as whole kobo. | — |
| **D8** | Not done: waits until one school is verified. | — |

Bug found by my own tests and fixed: Proprietor's Analytics page was blocked by a client-side check.

## Test results (all run in this sandbox)

| Suite | Result |
|---|---|
| 12 original Node suites (server suite now 44 after D3) | **PASSED** 334/334 |
| New: security-foundation 13 · platform 18 · migrate 20 · scope 31 · roles 12 · admission 27 · deploy-health 16 · scope-ui-smoke 10 | **PASSED** 147/147 |
| 4 Playwright browser suites (sync, data, print, ai) in real Chromium | **PASSED** 114/114 *(run with scoped reads off, the default)* |
| **Total executed** | **595 checks, 0 failures** |

**NOT executed / limits (please read):**
* **No real PostgreSQL / Neon**: migrations 0001–0002, the atomic counter, the append-only trigger and the unique indexes are verified against *mocks only*. First real run must use `--dry-run`, then a backup (below).
* **No real Netlify / Vercel / GitHub run**: the Vercel adapter, `vercel.json`, the Action YAML (syntax-checked only) and the checker (fake network) have never touched a real host.
* **Scoped reads in a live browser session**: covered by the unit/round-trip tests and the render smoke test, not by an interactive Playwright run with the flag on.
* **Needs manual verification**: Firebase lock-down (D10); real phone/PWA behaviour.

## How to apply to a school (do for ONE school first)
1. Back up: Neon branch/snapshot + the app's *Export Backup*.
2. `node --env-file=.env.local scripts/migrate.js --dry-run` → expect `WOULD APPLY 0001…, 0002…`. Then without `--dry-run`. Both migrations only create new tables.
3. Deploy. Admission numbers start using the counter automatically. The prefix is derived from the school name (e.g. "Ladybird Schools" -> `LAD`, "Noble Path Schools" -> `NP`). There is **no screen yet to choose a custom prefix** - that arrives with the school-settings/Design Studio slice.
4. **Scoped reads (optional, per school):** with the flag off nothing changes. To enable, first check as that school: sign in as a *subject teacher*, a *form teacher* and the *principal*; open Students, Score Entry, Class Review, Reports; enter a score, add a student, save. Then set `SCOPED_READS=on` in that host's environment variables and redeploy. **Rollback = remove the variable and redeploy** (instant, no data change).
5. Add `schools/<slug>.json` for the school and push; the Deploy-health Action will report it.

## Known behaviour to expect with scoped reads on
Teachers' student counts, class lists and dashboards reflect only their own classes (intended). Any future screen must not assume `state.students` is the whole school for non-admin roles.

## Next slices (unchanged plan)
S3 Fees (manual payments, kobo) → S4 Parent portal + daily attendance → S5 persistent offline queue → S6 timetable/staff portal/communication → S7 Design Studio → S8 onboarding script, backups/restore drill, isolation tests, handover docs. D8 (Netlify publish folder) after one school is verified.
