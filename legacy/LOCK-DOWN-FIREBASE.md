# Lock down the old Firebase database (do this now - about 5 minutes)

**Why:** the original `firestore.rules` allow *any signed-in user, including anonymous visitors*, to read and write
the old school record, and `legacy/firebase-config.js` (the key anyone needs to start) is downloadable from the live
site. If that Firebase project still holds real student data, it can be read by anyone who finds it.
Your school now runs on Neon, so the old database is no longer needed for daily use.

## Steps (Firebase console, project `ladybird-school`)
1. **Export first (optional safety copy):** Firestore Database -> *Import/Export* (or Console "Export"), keep it somewhere private.
2. **Block access:** Firestore Database -> **Rules** -> replace everything with the contents of `legacy/firestore.deny-all.rules` -> **Publish**.
3. **Stop anonymous sign-in:** Authentication -> **Sign-in method** -> **Anonymous** -> **Disable**.
4. **After you have confirmed Neon has everything** (compare student/score counts in the app), delete the Firestore data
   (Firestore -> *Delete all data*) or the whole project.
5. Check: open the old app/config in a private window - reads and writes must now fail with "permission denied".

Nothing in the current application uses Firebase, so locking it down cannot affect the live system.
