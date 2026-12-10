# Concurrent saves and photo loading

## Why "someone else's update erased mine" happened
Every save used to send the *whole* school record. The server could not tell what
a person had really changed, so any record where their screen was even slightly
out of date (live-sync pauses while typing, a background tab, a sleeping phone)
overwrote what somebody else had just saved.

## How it works now (delta saves)
* The browser remembers the last version it received from the server
  (`_serverBase`, in `source/02-state.js`).
* On every save, `source/02b-delta.js` sends **only the difference** - field by
  field. Brand-new records are also described field by field.
* `netlify/functions/_patch.js` applies those changes on top of the **freshest**
  data in the database, then the normal `buildAuthorizedState()` role checks run
  on the result. Nothing the sender did not touch can be reverted.
* Consequences: two people editing different fields of the same record (e.g. the
  Form Teacher's and the Principal's comment on one student) both keep their text;
  two teachers saving from the same old screen both keep their scores; an admin's
  deletion no longer brings the student back.
* If two people change the **very same field** at the same moment, the later save
  wins (unavoidable). A save that changes nothing is not sent at all.
* The server only sends the whole record back when it merged other people's changes
  in, which also cuts data transfer. Older cached copies of the app that still send
  the whole record keep working (they just keep the old behaviour until refreshed).

## Photo loading
Photos load in the background. Each one is now swapped into its place on screen
(`patchMediaInDom`, using the `data-pk` tag on every photo/logo spot) instead of
redrawing the whole page every 25 photos.

## Tests
`npm test` (includes `tests/delta-save.test.js`: random round-trips, the exact
lost-update scenarios, permissions) and `npm run test:sync` (two real browsers
against the real save/read code; set `OLD_ROOT=<old project>` to reproduce the old
bugs side by side).
