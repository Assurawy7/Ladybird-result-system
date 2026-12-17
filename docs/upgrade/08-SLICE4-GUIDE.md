# Slice 4 — Parents' portal + daily attendance: what you get, and how to apply it

Same golden rules: **one school first where you can · backup before every migration · never commit secrets.**
Applied **directly to `main`** (no branches), exactly like the slice 3 guide `07-DIRECT-APPLY-NO-BRANCHES.md`. Paste one block at a time.

---
## What is new

**Daily attendance (staff)** — menu **Attendance** (Form Teachers, Administrators, Principal, Academic Supervisor)
* One register per class per day. Tap **P / A / L / E** (Present, Absent, Late, Excused) per student; "Mark everyone present" is one button; every active student must be marked before it saves.
* A Form Teacher takes and corrects **their own class only**, and only up to **7 days back**; an Administrator can go further back. Every correction needs a reason and is kept in a permanent log.
* **Summary** tab: month view per student, attendance rate, class rate, and **warnings** (3 unexcused absences in a row, or under 75% over at least 10 days).
* **"Use daily totals for report cards"** copies the term totals into the report-card attendance boxes that already exist (nothing about report cards changes unless you press it).
* Parents are alerted when their child is marked **absent** — once per child per day, never for present/late/excused.

**Parents' portal** — a separate page at **`https://YOUR-SCHOOL/portal.html`** (parents never download staff code)
* Menu **Parents** (Administrator / Super Admin): create a parent account, link children (one parent → many children; siblings in different classes are fine), remove a child, deactivate, and issue a **one-time reset code** when a password is forgotten.
* The parent signs in with phone / username / email and a **temporary password shown once**; they must choose their own before seeing anything.
* Parents see **only their own linked children**: published **results and the report card** (printable as one A4 page), **fee invoices, payments and receipts**, **attendance**, **school notices and alerts**. It is **read-only** — there is no way to pay, edit or delete from the portal.
* Results appear **only when the class is Published** (Approved is not enough). Parents are alerted once when their child's class is published.
* **Announcements** (menu Parents → Announcements): Principal / Administrator to all parents or one class; a Form Teacher to their own class only.

## Rules the system enforces on its own
* A parent asking for another family's child — or a made-up id — gets the **same "not found"** (nothing can be probed). Checked on every request, not just at sign-in.
* Unlinking a child or deactivating an account takes effect **immediately**, even for someone already signed in.
* Report cards are produced on the server by **the app's own engine** (identical numbers and layout to what staff print); the HTML contains no classmate's name or admission number.
* Sign-in: 8 wrong attempts pause that account+connection (same protection as staff); a wrong username and a wrong password give the **same** message; passwords and reset codes are stored hashed; codes expire in 24 h and work once; changing a password signs out the parent's other devices.
* Staff cookies do nothing on the parent endpoints, and parent cookies do nothing on staff endpoints.
* Absence alerts, announcements and publication alerts reach **only** the right parents.

## Not in this slice (honest list)
* **No SMS, email or WhatsApp** delivery yet (slice 6). Alerts and notices appear **inside the portal**. Because of that, a forgotten password is handled by **staff issuing a reset code** — there is no self-service email/SMS reset.
* **Teacher ↔ parent messaging** (slice 6). **Offline attendance** and offline sync (slice 5): taking attendance needs a connection; the screen tells you plainly if nothing was saved.
* The portal is not an installable offline app; results are shown as the report card.
* Staff-side attendance reports are on screen/print only (no export file yet).

---
## Apply it (directly to `main`)

**1. Copy the files in.** Drag `ladybird-upgrade-slice4.zip` into the Codespace, then:
```bash
git status
git pull
git tag pre-slice4-baseline
git push origin pre-slice4-baseline
mv ladybird-upgrade-slice4.zip /tmp/
rm -rf /tmp/up && mkdir /tmp/up && unzip -q /tmp/ladybird-upgrade-slice4.zip -d /tmp/up
rm -rf /tmp/up/ladybird/.git /tmp/up/ladybird/node_modules
cp -R /tmp/up/ladybird/. ./
```
`git status` before the copy must be clean. **Safety check** — only these 14 existing files may show as modified:
```bash
printf '%s\n' app.js docs/upgrade/01-PHASE1-DESIGN.md netlify.toml netlify/functions/_fees-service.js netlify/functions/state-save.js package.json scripts/build.js scripts/stage-public.js service-worker.js service-worker.template.js source/05-shell.js styles.css tests/roles.test.js vercel.json | sort > /tmp/expected.txt
echo "--- modified files NOT on the expected list (must print nothing):"
git status --short | grep '^ M' | awk '{print $2}' | sort | comm -13 /tmp/expected.txt -
echo "--- deleted files (must print nothing):"
git status --short | grep '^ D'
echo "--- check finished"
```
**If anything prints between the dashes, STOP** (do not commit) and send me the output.

**2. Install, build, test, push** (about 5 minutes):
```bash
npm install
node scripts/build.js
npm test 2>&1 | tail -45
```
Every `... passed, N failed` line must say **0 failed**. Then:
```bash
git add -A
git commit -m "Slice 4: parents portal and daily attendance"
git push
```
Both schools rebuild. **Until the database is updated (step 4) nothing changes for anyone** except two new menu items that explain they are not switched on. The existing student/teacher/report-card/fees features are untouched.

**3. The real-database test (strongly recommended before using it with real families).** Use a **fresh throw-away copy** of your database (Neon → Branches → create `portal-test` from production, copy its connection string into `.env.test`; delete the copy afterwards). The fee tests and these both need an empty copy, so do the two runs one after the other on the same copy:
```bash
node --env-file=.env.test scripts/migrate.js --dry-run
node --env-file=.env.test scripts/migrate.js
export TEST_DATABASE_URL="$(grep '^DATABASE_URL=' .env.test | cut -d= -f2-)"
export FEES_TEST_CONFIRM=yes-this-is-a-test-branch
npm run test:db
npm run test:db:portal
```
**Expected:** `[REAL PostgreSQL @ <host>] 56 passed, 0 failed` (fees) and `[REAL PostgreSQL @ <host>] 33 passed, 0 failed` (attendance + portal). If anything says **FAIL**, stop and send me the FAIL lines — nothing is switched on yet. When finished:
```bash
unset TEST_DATABASE_URL FEES_TEST_CONFIRM
rm -f .env.test backups/pre-migration-*.json
```
Then delete the `portal-test` copy in Neon.

**4. Switch it on, one school at a time** (only after step 3 passed): Neon backup copy `backup-before-slice4` → put that school's address in `.env.local` → confirm the host with `grep -o '@[^/]*' .env.local`:
```bash
node --env-file=.env.local scripts/migrate.js --dry-run
node --env-file=.env.local scripts/migrate.js
node --env-file=.env.local scripts/migrate.js --status
rm -f backups/pre-migration-*.json
```
The dry-run must list only `0004_attendance_and_parent_portal.sql` (plus `0003` if that school never got fees). It only creates new tables and adds one column to the parent-accounts table created in 0002.

---
## First use — onboarding a parent (2 minutes each)
1. Sign in as Administrator → **Parents** → **Add parent**: name, phone, relationship, tick the child (or children).
2. The screen shows a **username** and a **temporary password — once**. Write it down for the parent (or read it out). It cannot be shown again.
3. Tell the parent to open `https://YOUR-SCHOOL/portal.html` on their phone, sign in, and choose their own password.
4. Forgot password later? **Parents → Open → "Forgot password: get a reset code"** → give the parent the 8-character code; they tap *I forgot my password* on the sign-in page.
5. A child leaves the family's care or you made a mistake? **Open → Remove** (access ends instantly) or **Deactivate account**.

Test with **one friendly parent first**, with a real child, before telling everyone.

## Rollback
* Website: Netlify → Deploys → previous deploy → **Publish deploy** (per school, instant). Code: `git revert HEAD && git push`.
* Database: nothing to undo; migration 0004 only adds tables. Registers and parent accounts already created stay (they are never deleted by a rollback).

---
## Test results (all executed in my sandbox)
| Suite | Result |
|---|---|
| 12 original suites + slices 1–3 (25 suites) | **PASSED** — 631 checks |
| Slice 4 Node: attendance+portal rules 33 · server report cards (real engine) 14 · HTTP endpoints 28 · staff screens 35 · publish alerts 6 · build safety 5 | **PASSED** — 121 checks |
| Real Chromium: **parents' portal on a phone (25)** · sync 9 · data 11 · print 13 · receipt print 7 · AI 81 | **PASSED** — 146 checks |
| Attendance + portal rules on **real PostgreSQL** (33 tests) | **NOT EXECUTED here — step 3 is yours** |
| Fee rules on real PostgreSQL (56 tests) | **NOT EXECUTED here — still yours (slice 3)** |
| Migration 0004 on a real database | **NOT EXECUTED here** (lint only) |
| Real phones / real Netlify or Vercel build including `app.js` in the functions bundle | **NOT EXECUTED** — see risk 1 |

I broke the rules on purpose to check the tests notice: 8 mutations of security rules (parent isolation, receipt ownership, inactive-session check, reset-code reuse, announcement permission, Form-Teacher-only access, 7-day window, correction reason). The first run **missed one** (the "deactivated account" safety net was masked by session deletion); I added a test for it and re-ran: all 8 now caught.

## Risks to know about (please read)
1. **Report cards on the server need `app.js` inside the function bundle.** I added `included_files = ["app.js"]` to `netlify.toml` and `includeFiles` to `vercel.json`, but I could not run a real Netlify/Vercel build here. **After deploying, open a published report card in the portal for one test child**; if it says "Report cards are not available yet" or a server error, tell me — it will be this bundling setting.
2. **First real use of migration 0004 and the SQL is yours to verify** (step 3).
3. Taking attendance needs internet (no offline yet). If the connection drops mid-save the screen says nothing was saved; press Save again.
4. Staff menus gained two entries; the existing items are unchanged and unreordered (checked by a test).

## Corrections found and fixed while building this (disclosed)
* My new build step for the parents' print helper made a **stand-in test project fail to build** (an existing test caught it). It now never fails a deployment; a test locks that in.
* My first portal screen had **unreadable dark-on-dark header text** that my text-based checks could not see; a real screenshot showed it. Fixed, with an automated contrast test (verified it fails on the old bug).
* Two of my own test expectations were wrong (not the code) and were corrected; every such case was diagnosed, not just edited to pass.
