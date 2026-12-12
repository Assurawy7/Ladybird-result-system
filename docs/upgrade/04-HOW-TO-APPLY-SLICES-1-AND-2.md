# How to apply Upgrade Slices 1 and 2 — step by step

**Time:** about 1 hour for the first school, 20 minutes for each school after that.
**Risk:** low. Nothing here deletes or rewrites school data. You can undo every step (see "Going back").
**Golden rule:** do everything on **ONE school first**, check it, then the others.

---

## 0. What you are about to apply

| Change | Does it affect users straight away? | Needs a database step? |
|---|---|---|
| Fix: an Admin can no longer make themselves Super Admin | Yes (silently; normal admin work is unchanged) | No |
| Pictures: teachers can no longer replace/delete the logo, signatures or other classes' student photos; only images accepted | **Yes** | No |
| New roles: **Proprietor** and **Accountant** (read-only for now) | Only once you create such an account | No |
| New students get numbers like `LAD/26/0001` (no more duplicates) | Yes, for **new** students only. Old numbers never change | **Yes** (step 4) — without it the app keeps the old numbering |
| Vercel support, health check, migration tool, Parent/Student account tables | No (foundations only) | Step 4 adds the tables |
| **Scoped reads** (teachers only receive their own classes) | **No — switched OFF by default.** You turn it on later, per school | No |
| Daily health check of every school (GitHub) | No | No |

Fees, the Parent portal, daily attendance, timetable, offline sync and the Design Studio are **not** in these slices yet.

## 1. What you need

* Access to your **GitHub** repository, **Netlify**, and **Neon** (each school's own project).
* A computer with **Git** and **Node.js 22** installed (nodejs.org → "LTS/22"). Check: open a terminal and type `node -v` — it must start with `v22`.
* The file **`ladybird-upgrade-slice2.zip`** from me.

## 2. Step 1 — Back up (10 minutes, do not skip)

For **each** school you will touch:
1. **Neon:** open the school's project → *Branches* → create a branch named `before-upgrade-2026-12` (a full, instant copy of the database). If you use a different backup method, make sure you can restore from it.
2. **In the app:** sign in as Super Admin → *Settings → Backup & Data →* button **Export Backup (.json)** → save the file somewhere safe.
3. **Netlify:** nothing to do — Netlify keeps every previous deploy, so you can republish the old version in one click.

## 3. Step 2 — Put the upgrade on a separate GitHub branch (15 minutes)

This keeps your live `main` branch untouched until you are happy.

1. Unzip `ladybird-upgrade-slice2.zip`. Inside is a folder called **`ladybird`**.
2. Get your current project on your computer (skip the clone if you already have it):
   ```
   git clone https://github.com/YOUR-NAME/YOUR-REPO.git ladybird-live
   cd ladybird-live
   git checkout -b ladybird-upgrade
   ```
3. Copy **everything inside** the unzipped `ladybird` folder **into** `ladybird-live`, choosing **"Replace files"** when asked. (Do **not** copy the hidden `.git` folder from the zip, and do not delete anything. The upgrade only adds and changes files.)
4. Save it to GitHub:
   ```
   git add -A
   git status            # look: lots of new/changed files, nothing about .env
   git commit -m "Ladybird upgrade slices 1-2"
   git push -u origin ladybird-upgrade
   ```
   *(Prefer clicking? GitHub Desktop does the same: create branch → copy files → Commit → Publish branch.)*
5. Do **not** merge into `main` yet.

## 4. Step 3 — Add the new database tables (10 minutes, per school)

These are **new, empty tables**. Existing data is not touched. (The app works without this step; it is only needed for the new admission numbers and, later, parents.)

1. In the `ladybird-live` folder run once: `npm install`
2. Create a file named **`.env.local`** in that folder containing **one line** (copy the school's connection string from *Neon → Connection details*):
   ```
   DATABASE_URL=postgresql://...your school's own connection string...
   ```
   Never share, upload or commit this file (it is already ignored by Git). **Use the connection string of the school you are working on, and no other.**
3. Look first, change nothing:
   ```
   node --env-file=.env.local scripts/migrate.js --dry-run
   ```
   You should see exactly:
   ```
   WOULD APPLY 0001_foundation.sql
   WOULD APPLY 0002_admissions_and_portal_identity.sql
   ```
4. Apply:
   ```
   node --env-file=.env.local scripts/migrate.js
   ```
   You should see `Snapshot written: backups/pre-migration-….json`, then `APPLIED 0001_foundation.sql` and `APPLIED 0002_…`.
   The snapshot file contains school data — keep it private (it is git-ignored).
5. Confirm: `node --env-file=.env.local scripts/migrate.js --status` → both lines start with `applied`. Running it again says `Database is up to date.`
6. If you see the words **STOPPED** or **REFUSED** or **FAILED**: stop, change nothing else, send me the message. The tool is built to refuse anything risky, and a failed step is rolled back automatically.

## 5. Step 4 — Deploy the upgrade to ONE school (10 minutes)

Because every school is connected to the same GitHub repo, merging into `main` would update **all** schools at once. To test one school first:

1. **Netlify →** that school's site → *Site configuration → Build & deploy → Continuous deployment → Branches and deploy contexts* → set **Production branch** to `ladybird-upgrade` → Save. (Wording may differ slightly.) Leave every other school on `main`.
2. Netlify now builds and publishes that school from the upgrade branch. Wait for **Published** (about 1–2 minutes).
3. No new settings are needed: the existing `DATABASE_URL`, `SESSION_SECRET`, `R2_*` variables are reused unchanged.

## 6. Step 5 — Check the school (15 minutes)

Use a private/incognito window, your school's address in place of `YOURSCHOOL`.

| # | Do this | You should see |
|---|---|---|
| 1 | Open `https://YOURSCHOOL/.netlify/functions/health?deep=1` | `"ok":true`, `"db":true`, `"version":"2.0.0"` |
| 2 | Open `https://YOURSCHOOL/build-info.json` | a `commit` that matches the latest commit on the `ladybird-upgrade` branch |
| 3 | Sign in as Super Admin. Open Dashboard, Students, Reports, Analytics | everything as before; your students and results are all there |
| 4 | Students → **Add Student** | the Admission No. fills in by itself like `LAD/26/0001` (the letters come from your school name) |
| 5 | Save that student, add another | the next number is `…/0002` |
| 6 | Sign in as a **Form Teacher** → add a student **with a photo** | it saves and the photo shows |
| 7 | As a teacher, enter/edit a score, wait for "All changes saved" | saved; Super Admin sees the score |
| 8 | Print one report card | looks exactly as before |
| 9 | Super Admin → Settings → Users → **Add user** | the role list now includes **Proprietor** and **Accountant** |
| 10 | Create a test Accountant, sign in as them | they see only Dashboard and Students (read-only); then **delete the test account** |

If any row does not match, go to "Going back" and tell me which row.

## 7. Step 6 (optional, later) — Turn on "teachers only receive their own classes"

Do this only after Step 5 passed, preferably another day.

1. Netlify → that school → *Site configuration → Environment variables* → **Add a variable**: key `SCOPED_READS`, value `on` → Save.
2. *Deploys → Trigger deploy → Deploy site* (the setting takes effect on the new deploy).
3. Check: sign in as a **subject teacher** → they see only the classes they teach; a **Form Teacher** → their class in full; **Principal / Admin** → everything. Enter a score, add a student, print a report as a Form Teacher.
4. Anything strange → **delete the variable and redeploy**. That fully reverts it; no data is affected.

## 8. Step 7 — Turn on the daily health check (10 minutes, after the school is verified)

1. In the repo, copy `schools/_example.json` to `schools/ladybird.json` (use the real school name) and fill in the real address, e.g.:
   ```json
   { "slug": "ladybird", "name": "Ladybird Schools", "provider": "netlify",
     "url": "https://YOURSCHOOL", "branch": "main", "projectId": "", "enabled": true }
   ```
   One file per school. **Never** put passwords or database addresses in these files.
2. It starts working after the upgrade is merged into `main` (Step 8). On GitHub, open the **Actions** tab → *Deploy health*. After each push it shows one table: every school, whether it is on the new version, and whether its own database answers.

## 9. Step 8 — Roll out to the other schools

1. **First, for each other school:** do Step 1 (backup) and Step 3 (database tables) — **before** merging, because merging deploys them.
2. On GitHub open a **Pull Request** from `ladybird-upgrade` into `main`, review, **Merge**. Every school now builds the new version automatically.
3. For the school you tested: Netlify → set **Production branch** back to `main`.
4. Run the Step 5 checks on each school, and watch the **Deploy health** table.

## 10. Step 9 — Lock the old Firebase database (5 minutes, do this today)

Follow `legacy/LOCK-DOWN-FIREBASE.md`. It is independent of everything above.

## 11. Optional — a school on Vercel instead of Netlify

(Built and unit-tested, but **never run on a real Vercel account**, so treat the first one as a trial.)
1. Vercel → *Add New → Project* → import the same GitHub repo. Leave the build settings as detected (they come from `vercel.json`).
2. *Environment Variables:* add that school's **own** `DATABASE_URL`, `SESSION_SECRET`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` (and `GROQ_API_KEY` if you use AI comments). Never reuse another school's database.
3. Deploy, then run the Step 5 checks (same addresses work on Vercel).
4. Add its `schools/<slug>.json` with `"provider": "vercel"`.
5. A brand-new school database: use the existing `scripts/new-school.js` (it refuses any database that already has data).

---

## Going back (every step is reversible)

| Problem | Fix |
|---|---|
| The school looks wrong after Step 4 | Netlify → *Deploys* → choose the deploy from before → **Publish deploy**. Instant. Then set Production branch back to `main`. |
| Odd behaviour after turning on scoped reads | Delete the `SCOPED_READS` variable → redeploy. |
| Worried about the new tables | Leave them: they are empty and harmless. The app does not need them to run the old way. |
| Data looks damaged (very unlikely) | Neon → restore from your `before-upgrade-2026-12` branch, or follow the recovery section of `docs/upgrade/02-CHANGELOG-AND-RECOVERY.md`. **Always back up the current state first.** |
| You merged into `main` and want it undone | GitHub → the merged Pull Request → **Revert**, then merge that revert. |

## If something shows an error

| You see | Meaning | Do |
|---|---|---|
| `DATABASE_URL is not set` | `.env.local` missing or in the wrong folder | create it in the project folder (Step 3.2) |
| `STOPPED: CHECKSUM MISMATCH` / `OUT OF ORDER` / `REFUSED` | the safety tool blocked a change | do nothing more, send me the text |
| Health page: `"db":false` | the school's database address in Netlify is wrong or the database is asleep/down | open the school's Neon project; check `DATABASE_URL` in Netlify |
| Admission No. box shows an old-style number like `LB/4821` | new tables not applied yet (Step 3), or the device was offline | run Step 3 for that school |
| "Admission number … is already used" when saving | you typed a number that exists | change the number; (numbers made by the app never clash) |
| A teacher cannot change a student's photo | intended: only that student's Form Teacher or an admin can | have the Form Teacher or an admin do it |

## One-page checklist (print this)

- [ ] Neon backup branch + app Export Backup (each school)
- [ ] Upgrade on branch `ladybird-upgrade` in GitHub (not merged)
- [ ] `migrate.js --dry-run` → apply → `--status` shows both applied (one school)
- [ ] Netlify production branch = `ladybird-upgrade` for that school only
- [ ] Step 5 table: all 10 rows pass
- [ ] Other schools: backup + tables done **before** merging
- [ ] Pull Request merged; test school's production branch set back to `main`
- [ ] `schools/<slug>.json` added; Actions tab shows all schools green
- [ ] Firebase locked down
- [ ] (Later) `SCOPED_READS=on` on one school, checked, then others
