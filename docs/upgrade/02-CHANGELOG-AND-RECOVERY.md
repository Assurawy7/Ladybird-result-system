# Upgrade change log and recovery guide

Branch: `feature/ladybird-whole-school-upgrade` · Baseline: tag `baseline-original` (commit `cc19367`) · Pristine copy: `ladybird-ORIGINAL-BACKUP/`

## Changes so far (slices S0–S1)

| Commit | File(s) | Type | Reason |
|---|---|---|---|
| audit | `docs/upgrade/00-*.md`, `01-*.md`, `tests/audit/phase0-probes.js` | new | Phase 0 audit and Phase 1 design; probes document original behaviour |
| security | `netlify/functions/_state.js` | **modified** (+ `protectSuperAdmins`, 2 call lines) | Close ADMIN→SUPER_ADMIN escalation (F2). All existing behaviour for every other role/operation unchanged |
| security | `tests/security-foundation.test.js` | new | 13 tests: exploit closed on full, stale and delta paths; legitimate admin actions still work |
| platform | `platform/vercel-adapter.js`, `api/*.js` (10), `vercel.json`, `scripts/stage-public.js`, `netlify/functions/health.js`, `tests/platform.test.js` | new | Vercel support with **no duplicated business logic**; health endpoint |
| migrations | `db/migrations/0001_foundation.sql`, `scripts/migrate.js`, `tests/migrate.test.js` | new | Versioned, non-destructive migrations; append-only audit table; idempotency ledger |
| config | `package.json` | modified (additive: 3 npm scripts, 3 tests appended to `test`; `engines` indentation) ; `.gitignore` (+`public/`, `backups/`) | wiring |

**Preserved byte-for-byte (verified by diff against the baseline):** `app.js`, `service-worker.js`,
`service-worker.template.js`, `index.html`, `styles.css`, `manifest.json`, `netlify.toml`, `db/schema.sql`, every file in `source/`,
every other function in `netlify/functions/`, all existing tests, all existing scripts.
**No client code changed**, so no user-visible behaviour changed. **No database was touched**; migration 0001 has not been
run against any database (no database reachable here).

## Recovery guide (if an upgrade ever misbehaves)

1. **Code:** every upgrade step is a Git commit. To return to the exact original: `git checkout baseline-original`
   (or `git revert <commit>` for one step). On Netlify/Vercel use *Deploys → previous deploy → Publish/Promote* per school.
   Without Git: restore `ladybird-ORIGINAL-BACKUP/` (the untouched extracted ZIP) or re-upload the original ZIP.
2. **Database:** all migrations are additive (new tables only), so rolling code back never requires a database rollback.
   `scripts/migrate.js` writes `backups/pre-migration-<time>.json` (the full `school_state` row) before applying anything.
   To restore the school record from it, in a SQL console for **that school only**:
   `UPDATE school_state SET state = '<state from file>'::jsonb, revision = revision + 1 WHERE id = 1;`
   (Do this only after exporting the current row. Never run against another school’s database.)
3. **Independent of this upgrade:** take a Neon branch/snapshot and download *Settings → Backup & Data → Export Backup*
   from each school before the first production migration.
4. **Never** run `db:migrate:versioned` against production without first running `--dry-run` and confirming a backup.
