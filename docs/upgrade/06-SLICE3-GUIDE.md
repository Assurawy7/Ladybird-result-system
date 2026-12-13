# Slice 3 — School Fees: what you get, and exactly how to apply it

Golden rules (same as before): **one school first · backup before every migration · never commit secrets.**
Commands are for the Codespace terminal. On a phone, paste **one block at a time**.

---
## PART M — Merge slices 1–2 into `main` first (only if you have not already)

Do this ONLY when (a) Part C of the earlier guide passed on the branch deploy, and (b) **every school's database has had migrations 0001 and 0002** applied (the code also works without them, but migrate first). Merging rebuilds **every** school connected to the repo.

```bash
git checkout feature/ladybird-whole-school-upgrade
git status                      # must say: nothing to commit, working tree clean
git push
gh pr create --base main --head feature/ladybird-whole-school-upgrade --title "Ladybird upgrade slices 1-2" --body "Verified on branch deploy."
gh pr merge --merge
git checkout main && git pull
git log --oneline | head -3     # the top line is the merge
```
Afterwards open each school's real address and check `https://YOUR-SCHOOL/.netlify/functions/health?deep=1` shows `"ok":true,"db":true`.

---
## PART A — Put slice 3 on its own branch (production untouched)

```bash
git checkout main && git pull
git status                      # must be clean
git tag pre-slice3-baseline && git push origin pre-slice3-baseline
git checkout -b feature/slice3-fees
```
Drag `ladybird-upgrade-slice3.zip` into the Codespace file list, then:
```bash
mv ladybird-upgrade-slice3.zip /tmp/
rm -rf /tmp/up && mkdir /tmp/up && unzip -q /tmp/ladybird-upgrade-slice3.zip -d /tmp/up
rm -rf /tmp/up/ladybird/.git /tmp/up/ladybird/node_modules
cp -R /tmp/up/ladybird/. ./
```
**Safety check — only these 14 existing files may show as modified.** Paste the whole block:
```bash
printf '%s
' .gitignore app.js docs/upgrade/01-PHASE1-DESIGN.md netlify/functions/_scope.js netlify/functions/state-save.js package.json service-worker.js source/02-state.js source/05-shell.js styles.css tests/concurrency-browser.test.js tests/roles.test.js tests/scope-ui-smoke.test.js tests/scope.test.js | sort > /tmp/expected.txt
echo "--- modified files NOT on the expected list (must print nothing):"
git status --short | grep '^ M' | awk '{print $2}' | sort | comm -13 /tmp/expected.txt -
echo "--- deleted files (must print nothing):"
git status --short | grep '^ D'
echo "--- check finished"
```
**If anything prints between the dashes, STOP** and send me the output.

Install, build, test (about 4 minutes):
```bash
npm install
node scripts/build.js
npm test 2>&1 | tail -40
```
Every `... passed, N failed` line must say **0 failed**. (The fees line says `2 not executed (database-only)` — that is expected here; Part B runs them.)
```bash
git add -A
git commit -m "Slice 3: school fees"
git push -u origin feature/slice3-fees
```

---
## PART B — THE REAL TEST: run the fee rules on real PostgreSQL (strongly recommended before any school uses fees)

I could only test against an in-memory model. This step runs the **identical 56 tests** against a real Neon database, including the database-level protections (payments can't be edited or deleted; bad rows are rejected). It uses a **disposable copy** of your database, never the live one.

**B1. Make a throw-away copy (browser).** Neon Console → School 1's project → **Branches** → *Create branch* → name `fees-test`, parent = your production branch. Then **Connect** → choose branch `fees-test` → copy its connection string.

**B2. Give the Codespace that address** (use the Explorer: create a file `.env.test`, one line `DATABASE_URL=` followed by the pasted string; save). It is git-ignored. Confirm the host:
```bash
grep -o '@[^/]*' .env.test
```
**B3. Install the fees tables on the COPY only, then run the tests**
```bash
node --env-file=.env.test scripts/migrate.js --dry-run
node --env-file=.env.test scripts/migrate.js
export TEST_DATABASE_URL="$(grep '^DATABASE_URL=' .env.test | cut -d= -f2-)"
export FEES_TEST_CONFIRM=yes-this-is-a-test-branch
npm run test:db
```
**Expected last line:** `[REAL PostgreSQL @ <host>] 56 passed, 0 failed`.
* It refuses to run if the database already holds fees, or equals `DATABASE_URL`, or you did not set the confirm variable. Those refusals are protection, not errors.
* **If any line says FAIL, STOP.** Copy every FAIL line to me. Do not continue to Part C. (This is exactly what this step is for: SQL I could not run myself.)
* When finished: Neon → delete the `fees-test` branch (it holds a copy of school data), and `rm .env.test`.
```bash
unset TEST_DATABASE_URL FEES_TEST_CONFIRM
rm -f .env.test backups/pre-migration-*.json
```

---
## PART C — Install the fees tables on School 1's real database

1. Neon: create branch `backup-before-fees` from production (as before) and use the app's *Export Backup*.
2. Create `.env.local` with School 1's production `DATABASE_URL`; confirm the host with `grep -o '@[^/]*' .env.local`.
```bash
node --env-file=.env.local scripts/migrate.js --dry-run     # expect: WOULD APPLY 0003_fees.sql  (only)
node --env-file=.env.local scripts/migrate.js
node --env-file=.env.local scripts/migrate.js --status      # 0001, 0002, 0003 all "applied"
rm -f backups/pre-migration-*.json
```
Migration 0003 only creates new empty tables, sequences and a view; it touches no existing data.

---
## PART D — Check it on the branch deploy, then go live

Netlify → School 1 → Branch deploys → add `feature/slice3-fees`. On that address (the branch site uses the real database, so use clearly named test records and delete nothing real):

1. Sign in as **Super Admin or Accountant** → **Fees** appears in the menu. (Create an Accountant account first if you have none: Settings → Users → role *Accountant / Bursar*.)
2. **Fee Setup** → *Add category* **School Fees** → *Add fee* **Tuition**, amount `85000`, applies to *All students*, session = current.
3. **Invoices** → *Generate invoices* → every active student now has an invoice of ₦85,000.00.
4. Open one invoice → **Record payment** ₦25,000, *Bank transfer*, reference `TEST-001` → the receipt appears → **Print / Save as PDF** → one clean A4 page.
5. Try the same reference `TEST-001` again on another student → refused ("already used").
6. Try paying more than the balance → refused.
7. **Reverse** the test payment with a reason → balance goes back up; the receipt now says *NOT VALID*.
8. **Reports** → Collections, Outstanding balances, Student debtors, Class summary all show real numbers; *Download CSV* opens in Excel.
9. Sign in as a **Teacher** → there is no Fees menu. As **Principal** → no Fees menu. As **Proprietor** → Fees shows Overview and Reports only.
10. Try to delete a student who has an invoice → the student reappears with a message *"has fee records, so they were not deleted"*.
Anything different from the above → do **not** merge; tell me the step.

**Go live:** do PART C for every other school's database, then:
```bash
gh pr create --base main --head feature/slice3-fees --title "Slice 3: school fees" --body "Real-DB tests passed; verified on branch deploy; all schools migrated."
gh pr merge --merge
```

**Rollback:** Netlify → Deploys → previous deploy → *Publish deploy*. The new tables are harmless if unused. Recorded payments are never deleted by any rollback.

---
## How the accountant uses it (30-second version)
Fee Setup (once per session): categories → fees (price, who pays, which term, deadline) → **Invoices → Generate** → record each payment as it arrives (cash / transfer / POS; transfers and POS need the bank reference) → hand over the printed receipt → watch **Overview** and **Reports**. Mistakes are **reversed**, never deleted. Discounts, scholarships and waivers are requested by the Accountant and approved by an Administrator (the Super Admin's own requests apply instantly) — all recorded with who and when.

## Rules the system enforces on its own
* Money is stored as whole **kobo**; no decimals or rounding errors anywhere.
* A payment can never exceed the outstanding balance — even if two people save at the same second.
* A bank/POS reference can never be used twice (also not after a reversal).
* Pressing **Save** twice, or retrying after a bad connection, records the payment **once**.
* Payments, reversals, fee history and invoice lines cannot be edited or deleted at the database level; invoices and adjustments cannot be deleted.
* Changing a fee's price never changes invoices already issued.
* Only Accountant/Super Admin record or reverse payments; Administrator approves adjustments; Super Admin voids invoices; Proprietor sees reports only; Teachers/Principal see nothing of fees.
* Every financial action is written to the append-only audit table with who did it.
* **There are no online payments** (decision D5): no gateway, no card numbers, no bank credentials anywhere.

## Not in this slice (by design — coming later)
* Offline payment entry with automatic sync (slice 5). For now recording a payment needs a connection (the screen tells you it is safe to retry).
* Parents seeing invoices/receipts (slice 4) and fee reminders by SMS/email/WhatsApp (slice 6).
* Receipt/invoice **designer** and fees on report cards (slice 7). The existing "next term fees" box on the report card is untouched.
* "Download PDF" is the browser's *Save as PDF* in the print dialog (one A4 page, tested in Chromium).

## Test results (all executed in my sandbox)
| Suite | Result |
|---|---|
| 12 original Node suites + 8 slice 1–2 suites | **PASSED** — 484 checks |
| Slice 3 Node: fee rules (memory) 54 · SQL shape 17 · HTTP endpoint 24 · screens end-to-end 40 · delete guard 11 | **PASSED** — 146 checks |
| Chromium (real browser): sync 9 · data 11 · print 13 · ai 81 · **receipt print 7** | **PASSED** — 121 checks |
| Fee rules on **real PostgreSQL** (56 tests incl. 2 database-protection tests) | **NOT EXECUTED here — Part B is yours to run** |
| Migrations 0001–0003 against a real database | **NOT EXECUTED here** (dry-run/lint only) |
| Real phones / real Netlify / real Vercel / SMS | **NOT EXECUTED** |

I also deliberately broke the service in 7 ways to prove the tests notice: 6 were caught; the 7th (removing an early duplicate-reference check) is behaviour-neutral because the database index enforces the same rule, and a separate test covers that backstop.

## Two corrections to earlier work (disclosed)
1. **Slice 2 scoped-reads bug (fixed in this slice).** The scoped-read projection dropped `currentSessionId`, `currentTermId`, `__app` and `__version` for Teacher/Accountant/Proprietor, which would have broken screens such as score entry on a school with `SCOPED_READS=on`. Whole-school roles were never affected and the flag was off by default and not recommended yet. Fixed, with a test that now fails whenever the app gains any unclassified top-level field.
2. **The slice 2 report implied a settings screen for the admission-number prefix.** There is none; the prefix is derived from the school name (e.g. `LAD`). A settings field can be added later.
