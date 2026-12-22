# Mobile data and Neon transfer: where it went and what was changed

## What was using the data (measured, 300-student school)
| Cause | Cost |
|---|---|
| The school record is ~1.2 MB of JSON (mostly scores) and Netlify does **not** compress function replies | every phone downloaded all of it, uncompressed, after every change by anyone |
| Neon was read for the whole record on **every save** and on **every phone's poll** that found a change | ~1.2 MB out of Neon each time |
| Photos were kept only in memory; function replies are `no-store` | every app open re-downloaded every student's photo (~12 MB for 300 photos) |
| Every phone loaded every student's photo, even a teacher who only needs one class | ~10x more than needed |
| Every open tab polled every 5 s all day, even when forgotten | constant requests and a database that never sleeps |
| (earlier) every save uploaded the whole record from the phone | ~1.2 MB up per save |

## What changed
* `netlify/functions/_http.js` - replies over 1 KB are gzip-compressed (record: 1,137 KB -> 65 KB).
* `netlify/functions/_cache.js` - the instance remembers the record by revision + timestamp; the big Neon
  read is skipped when it already holds that exact version. Saves read only the revision first.
  A restored database (same revision number, new timestamp) is never mistaken for the cached copy.
* Photos are stored on the device (IndexedDB), downloaded once, re-checked at most daily with a version
  tag (a ~60-byte "not modified" reply), scoped to the classes a teacher actually has, wiped on logout.
* Polling slows to 15 s after 1 minute idle and 45 s after 5 minutes; any touch returns it to 5 s.
* (previous round) delta saves upload only what changed.

## Measured result (tests/traffic.test.js, real handlers, in-memory database)
10 teachers saving + 1 admin polling every 5 s for 10 minutes, 300 students:
Neon data read 1,999 MB -> 1.1 MB; data sent to phones 1,866 MB -> 107 MB (170 MB -> 9.8 MB per phone).
Photos (tests/mobile-data-browser.test.js): first open downloads once; later opens 0 bytes; the daily re-check of
40 photos costs ~2 KB in total.

## What is still the biggest cost
When ANY change is saved, every other phone that is online still downloads the (compressed, ~65 KB) record once.
Heavy simultaneous score entry therefore still costs the most. The next step would be to send only the
change to each phone (a small change-log table in Neon) - see the project notes.

## Notes
* The cache lives in each function instance's memory; a cold instance simply reads Neon once.
* Tests: `npm test` (includes traffic.test.js) and `npm run test:data` (real browsers).

## Round 3: per-function caches and the gzip copy (Dec 2026)
**Cause (from code; confirm with logs):** `state-get`, `state-save` and `state-changes` are separate Netlify functions with separate
in-memory caches, so every save makes each function/instance re-read the whole ~1 MB record from Neon. Signed-out page loads did too.
* `_state-store.js` - single full-record reader: memory -> gzip copy (`school_state_gz`, ~65 KB) -> full JSONB. The copy is used only
  when its revision AND updated_at equal `school_state`; a failed copy write never fails a save (savepoint). `STATE_GZ_COPY=off` disables it.
* `state-get` answers the signed-out login screen with one tiny query.
* Save debounce 500 ms -> 1500 ms (hiding the tab still saves at once).
* Every full read logs `[neon-read] <endpoint> source=memory|gz|full bytes=N` (filter Netlify function logs on `[neon-read]`).
* Migration `0020_state_compressed_copy.sql` (additive, NOT applied; needs verified backup + explicit approval). Without it the gzip step is skipped.
