# Applying Slices 1 + 2 with GitHub Codespaces — exact commands

Golden rules: **one school first · backup before every migration · never commit secrets.**
Run everything in the Codespace terminal (`` Ctrl+` ``) unless it says "in the browser".
(A plain-language, non-Codespaces version of the same plan is in `04-HOW-TO-APPLY-SLICES-1-AND-2.md`.)

---
## PART A — Put the upgrade on a SAFE branch (production untouched)

**A1. Open your repo in a Codespace:** GitHub → your repo → green **Code** button → **Codespaces** → create.

**A2. Check Node, start clean**
```bash
node -v                      # must start with v22 (if not: nvm install 22 && nvm use 22)
git checkout main && git pull
git status                   # must say: nothing to commit, working tree clean
```

**A3. Create a recoverable baseline tag and the upgrade branch**
```bash
git tag pre-upgrade-baseline
git push origin pre-upgrade-baseline
git checkout -b feature/ladybird-whole-school-upgrade
```

**A4. Upload the zip.** Drag `ladybird-upgrade-slice2.zip` into the Codespace file list, then move it out of the repo so it can never be committed:
```bash
mv ladybird-upgrade-slice2.zip /tmp/
```

**A5. Copy the upgrade over your files** (adds/updates only, never deletes; the zip's own `.git` history is removed first so it cannot replace yours):
```bash
rm -rf /tmp/up && mkdir /tmp/up && unzip -q /tmp/ladybird-upgrade-slice2.zip -d /tmp/up
rm -rf /tmp/up/ladybird/.git /tmp/up/ladybird/node_modules
cp -R /tmp/up/ladybird/. ./
```

**A6. SAFETY CHECK — only these 20 existing files may show as modified.** Paste this whole block:
```bash
printf '%s\n' .env.example .gitignore app.js netlify/functions/_state.js netlify/functions/media-delete.js netlify/functions/media-get.js netlify/functions/media-save.js netlify/functions/state-get.js netlify/functions/state-save.js package.json scripts/build.js service-worker.js source/02-state.js source/03-auth.js source/05-shell.js source/07-dashboard.js source/08-students.js source/14-analytics-audit.js source/22-settings-users-backup.js tests/server.test.js | sort > /tmp/expected.txt
echo "--- modified files NOT on the expected list (must print nothing):"
git status --short | grep '^ M' | awk '{print $2}' | sort | comm -13 /tmp/expected.txt -
echo "--- deleted files (must print nothing):"
git status --short | grep '^ D'
echo "--- check finished"
```
**If anything prints between the dashes, STOP.** It means your repo contains changes that were not in the files I worked from. Send me the output; do not continue.

**A7. Install, build, test (about 3 minutes)**
```bash
npm install
node scripts/build.js
npm test 2>&1 | tail -30
```
Success = every `... passed, N failed` line says **0 failed** and no line starts with `FAIL`.
Optional browser tests: `npx playwright install chromium` then `npm run test:sync && npm run test:data && npm run test:print && npm run test:ai`.

**A8. Commit and push the branch** (only `main` deploys your live sites, so production is unaffected)
```bash
git add -A
git status --short | grep -E "\.zip|\.env\.local|backups/|node_modules" || echo "ok: nothing secret or zipped is staged"
git commit -m "Ladybird upgrade: slices 1-2"
git push -u origin feature/ladybird-whole-school-upgrade
```

---
## PART B — Prepare ONE school's database (School 1)

**B1. Backup (browser).** Neon Console → that school's project → **Branches** → *Create branch* → name `backup-before-upgrade`, parent = your production branch, current data. Also in the app: Settings → Backup & Data → **Export Backup** and keep the file.

**B2. Point the Codespace at that school's database.** Neon Console → **Connect** → choose the *production* branch (NOT `backup-before-upgrade`) → copy the connection string. Then:
```bash
nano .env.local
```
Type one line, `DATABASE_URL=` followed by the pasted string; save with `Ctrl+O`, `Enter`, exit with `Ctrl+X`. (`.env.local` is git-ignored.) Confirm which database it is — this prints only the host part:
```bash
grep -o '@[^/]*' .env.local
```
The host must belong to the school you intend. **Each school has its own string; edit this file for every school and never mix them.**

**B3. Dry run (changes nothing)**
```bash
node --env-file=.env.local scripts/migrate.js --dry-run
```
Expected: `WOULD APPLY 0001_foundation.sql` and `WOULD APPLY 0002_admissions_and_portal_identity.sql`.

**B4. Apply (creates NEW empty tables only; takes a private snapshot first)**
```bash
node --env-file=.env.local scripts/migrate.js
node --env-file=.env.local scripts/migrate.js --status
```
Expected: `Snapshot written…`, `APPLIED 0001…`, `APPLIED 0002…`; then `--status` shows both as `applied`.
If you see `STOPPED`, `REFUSED` or `FAILED … rolled back`, the database was not changed by that step — send me the message.
These are the first-ever runs of these migrations on a real database, which is why the backup comes first.
Then delete the snapshot from the Codespace (it holds pupil data; the Neon backup branch is your real safety copy):
```bash
rm -f backups/pre-migration-*.json
```

---
## PART C — Verify on a Netlify BRANCH deploy (still not production)

**C1. Browser:** Netlify → School 1's site → *Site configuration* → *Build & deploy* → *Continuous deployment* → *Branches and deploy contexts* → **Branch deploys** → "Let me add individual branches" → add `feature/ladybird-whole-school-upgrade` → Save. Menu wording can differ slightly. The address becomes
`https://feature-ladybird-whole-school-upgrade--YOUR-SITE-NAME.netlify.app`.
This branch site uses the **same database**, so use clearly named test records (e.g. "ZZ Test Student") and delete them afterwards.

**C2. Checks** (put your site name in):
```bash
SITE=https://feature-ladybird-whole-school-upgrade--YOUR-SITE-NAME.netlify.app
curl -s $SITE/build-info.json
curl -s "$SITE/.netlify/functions/health?deep=1"
```
The second must contain `"ok":true` and `"db":true`. Then in the browser on that address:
1. Sign in as Super Admin → dashboard loads, all your data is there.
2. Students → **Add student** → the admission number fills itself, like `LAD/26/0001` (letters from your school name); add a second → `…/0002`.
3. Settings → Users → role list includes **Accountant / Bursar** and **Proprietor**. Create a test Accountant, sign in (private window): only Dashboard + Students. Delete the test account.
4. As a teacher: Score Entry → enter a score → refresh → still there.
5. As a Form Teacher: add a student **with a photo** → it saves and shows.
6. Print one report card → unchanged.
If anything differs, do **not** merge; tell me which step.

---
## PART D — Go live for ALL schools

**D1. Every other school first:** repeat PART B for each one (its own Neon backup branch, its own `.env.local`, host check, dry-run, apply). The code still works un-migrated (old-style admission numbers), but migrate before merging.

**D2. Merge** — this rebuilds **every** school connected to the repo:
```bash
gh pr create --base main --head feature/ladybird-whole-school-upgrade --title "Ladybird upgrade slices 1-2" --body "Verified on branch deploy; all school databases migrated."
gh pr merge --merge
```
(Or use *Create pull request* → *Merge* in the browser.) Afterwards run the C2 checks on each school's real address.

**D3. Register schools for the daily health report** (public info only — never passwords). Replace the two web addresses:
```bash
git checkout main && git pull
cp schools/_example.json schools/ladybird.json
cp schools/_example.json schools/noblepath.json
nano schools/ladybird.json      # set slug "ladybird", name, provider "netlify", url, and "enabled": true
nano schools/noblepath.json     # same for the second school
git add schools
git commit -m "Register schools for deploy health"
git push
```
Then GitHub → **Actions** → *Deploy health* → **Run workflow**. You get one table: each school OK / STALE / UNHEALTHY, version, commit, "own DB reachable".

**D4. A Vercel school later:** Vercel → *Add New Project* → import the same repo → leave build settings (they come from `vercel.json`) → add that school's own `DATABASE_URL`, `SESSION_SECRET`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` (and `GROQ_API_KEY` if used) → deploy → run PART B on its database → add `schools/<slug>.json` with `"provider": "vercel"`. Never run on a real Vercel account yet — treat the first one as a trial.

---
## PART E — Roll back
* **Website:** Netlify → Deploys → previous deploy → **Publish deploy** (instant, per school). Vercel → Deployments → previous → **Promote to Production**.
* **Code:** GitHub → the merged pull request → **Revert**; or reset to the tag `pre-upgrade-baseline`.
* **Database:** nothing to undo — the migrations only add empty tables. Your pre-upgrade copy is the Neon branch `backup-before-upgrade`.

## PART F — Do NOT do yet
* Do not set `SCOPED_READS=on` until you have followed step 4 of `03-SLICE2-REPORT.md` for that school (Netlify → Environment variables → add `SCOPED_READS` = `on` → redeploy; remove it and redeploy to undo).
* Do not change Netlify's publish folder (decision D8) until School 1 has run happily on the upgrade.
* The Firebase lock-down (`legacy/LOCK-DOWN-FIREBASE.md`) is independent — do it any time, today ideally.
