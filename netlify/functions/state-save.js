/* ==========================================================================
   POST /.netlify/functions/state-save
   body: { state: {...}, baseRevision: <number the client last saw> }

   Replaces the Firestore runTransaction() in the old persistNow()
   (source/02-state.js). Does the same job, on Neon:
     1. authenticate the caller (unless this is the very first, unseeded save)
     2. reconcile the save against the freshest server state, keeping only
        the changes this role is actually authorized to make
        (buildAuthorizedState() — see _state.js)
     3. hash any plaintext password fields before they ever touch disk
     4. increment revision, write, return the (possibly merged) state
   ========================================================================== */
"use strict";

const crypto = require("crypto");
const { withTransaction, query: poolQuery } = require("./_db");
const { getAuthedUser } = require("./_auth");
const { stateForClient } = require("./_scope");   // UPGRADE D1
const { findAdmissionConflicts } = require("./_admission");   // UPGRADE D7
const { protectStudentsWithFees, noticeFor } = require("./_fees-guard");   // UPGRADE slice 3
const { notifyPublished } = require("./_publish-notify");   // UPGRADE slice 4
const { sanitizeStateForClient, hashIncomingPasswords, preserveExistingPasswordHashes, buildAuthorizedState } = require("./_state");
const { applyPatch } = require("./_patch");
const { respond } = require("./_http");
const stateCache = require("./_cache");
const { archiveReady, trimAuditLog } = require("./_audit-archive");   // migration 0021
const { readFullState, copyReady, writeCopyInTransaction } = require("./_state-store");
const { idempotencyLedgerReady } = require("./_sync-schema");   // guards against code shipping before migration 0008
const { enabled: incrementalSyncEnabled, changeFeedReady, changedRootKeys } = require("./_change-feed-schema");

function keyBelongsToArchivedTerm(key, value, sessionId, termId) {
  const text = String(key || "");
  const segments = text.split("::");
  if (segments.indexOf(String(sessionId)) > -1 && segments.indexOf(String(termId)) > -1) return true;
  if (text.endsWith("_" + String(sessionId) + "_" + String(termId))) return true;
  return !!(value && typeof value === "object" &&
    value.termId === termId && value.sessionId === sessionId);
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ ok: false, error: "Method not allowed" }) };
  }

  let body;
  try { body = JSON.parse(event.body || "{}"); }
  catch (e) { return { statusCode: 400, body: JSON.stringify({ ok: false, error: "Invalid JSON" }) }; }

  /* Two kinds of save:
       body.patch - the normal one: ONLY what this person changed (see
                    source/02b-delta.js). It is applied on top of the freshest
                    data below, so it can never overwrite someone else's work.
       body.state - the whole record: only for the very first setup of an empty
                    database, and for older cached copies of the app. */
  const patch = body.patch && typeof body.patch === "object" ? body.patch : null;
  const payload = patch ? null : body.state;
  if (!patch && (!payload || typeof payload !== "object")) {
    return { statusCode: 400, body: JSON.stringify({ ok: false, error: "Missing state." }) };
  }
  const opId = body.opId == null ? null : String(body.opId);
  if (opId && (!/^[A-Za-z0-9._:-]{8,128}$/.test(opId))) {
    return { statusCode: 400, body: JSON.stringify({ ok: false, error: "Invalid operation identifier." }) };
  }
  const requestHash = opId ? crypto.createHash("sha256").update(JSON.stringify({ patch: patch || null, state: patch ? null : payload, baseRevision: body.baseRevision == null ? null : body.baseRevision })).digest("hex") : null;

  if (payload) {
    // Device-local fields never belong in the shared document (see
    // applyIncomingCoreDoc() in the old code, which kept these out too).
    delete payload.currentUser;
    delete payload.view;
    delete payload.viewParams;
    // Never trust a client-supplied revision/writer/password hash directly.
    delete payload._rev;
    delete payload._lastWriter;
    (payload.users || []).forEach((u) => { delete u.passwordHash; });
  }

  const gzCopyReady = await copyReady({ query: poolQuery });   // probe OUTSIDE the transaction
  const auditArchiveReady = await archiveReady({ query: poolQuery });
  try {
    const result = await withTransaction(async (client) => {
      // Lock the row and read only its revision first (a few bytes). The full record
      // (~1.2 MB for 300 students) is read from Neon only if this instance does not
      // already hold that exact revision - see _cache.js.
      const lockRes = await client.query("SELECT revision, updated_at FROM school_state WHERE id = 1 FOR UPDATE");
      const row = lockRes.rows[0];
      if (!row) {
        const err = new Error("school_state row is missing — run db/schema.sql.");
        err.status = 500;
        throw err;
      }
      const serverRevision = Number(row.revision);
      const got = await readFullState({ query: (sql, p) => client.query(sql, p) }, serverRevision, row.updated_at, "state-save", { refreshCopy: false, stateOnly: true });
      let serverState = (got && got.state) || {};
      const isUnseeded = !serverState || Object.keys(serverState).length === 0;

      let auth = null;
      let finalState;
      let ledgerReady = false;   // true only when migration 0008's columns exist
      let changeFeedReadyForSave = false;

      if (isUnseeded && patch) {
        const err = new Error("This school has not been set up yet.");
        err.status = 409;
        throw err;
      }
      if (isUnseeded) {
        // PHASE 0: first-time setup is locked unless you deliberately open it.
        // Without this, anyone who reached a brand-new (empty) deployment
        // before you did could create the school and its administrators.
        // To set up a new school: set ALLOW_SEED=true in Netlify, redeploy,
        // open the site once, then delete ALLOW_SEED again.
        if (process.env.ALLOW_SEED !== "true") {
          const err = new Error("First-time setup is locked. In Netlify set the environment variable ALLOW_SEED to true, redeploy, open the site once to create the school, then delete ALLOW_SEED.");
          err.status = 403;
          throw err;
        }
        if (!payload.users || !payload.users.length || !payload.school) {
          const err = new Error("Initial seed payload looks incomplete.");
          err.status = 400;
          throw err;
        }
        // First-ever save: no one can be logged in yet, so this one save is
        // allowed unauthenticated — same trust boundary as the old
        // Firestore code, which seeded on first snapshot with no auth
        // check beyond "signed in anonymously".
        finalState = payload;
      } else {
        auth = await getAuthedUser(event, serverState);
        if (!auth) {
          const err = new Error("Not signed in.");
          err.status = 401;
          throw err;
        }
        // An operation ID is checked while the school row is locked. The
        // same request can therefore be replayed after a lost response without
        // applying the patch or incrementing the revision a second time.
        if (opId) ledgerReady = await idempotencyLedgerReady({ query: poolQuery });
        if (incrementalSyncEnabled()) changeFeedReadyForSave = await changeFeedReady({ query: poolQuery });
        if (opId && ledgerReady) {
          const prior = await client.query("SELECT user_id, request_hash, response FROM sync_ops_applied WHERE op_id = $1", [opId]);
          if (prior.rows.length) {
            const saved = prior.rows[0];
            if (saved.user_id !== auth.userId || saved.request_hash !== requestHash) {
              const err = new Error("This operation identifier was already used for a different request.");
              err.status = 409;
              throw err;
            }
            return { replayedResponse: saved.response };
          }
        }
        const baseRevision = Number(body.baseRevision);
        const wasStale = Number.isFinite(baseRevision) && baseRevision < serverRevision;
        // Always reconciles against the freshest server state and keeps
        // only what this role may actually change — see the big comment
        // on buildAuthorizedState() in _state.js for why this runs on
        // every save rather than only when "stale".
        if (patch) {
          // The fresh server copy with ONLY this person's changes laid on top.
          // Nothing the sender did not touch can differ from the database, so
          // other people's concurrent work is never reverted.
          finalState = buildAuthorizedState(auth, serverState, applyPatch(serverState, patch), false);
        } else {
          finalState = buildAuthorizedState(auth, serverState, payload, wasStale);
        }
      }

      // A device may still hold an old cached copy when an administrator
      // archives a term. Never allow that stale client to re-introduce rows
      // into the active document after the immutable archive has been made.
      if (!isUnseeded) {
        let archivedTerms = [];
        // Since migration 0018 the archive screen writes ONLY term_archive_snapshots(_restores).
        // Reading just the old tables would treat a restored term as still archived and delete its rows.
        // to_regclass never raises, so it cannot abort this transaction.
        let snapshotTables = false;
        try {
          const reg = await client.query("SELECT to_regclass('public.term_archive_snapshots') IS NOT NULL AND to_regclass('public.term_archive_snapshot_restores') IS NOT NULL AS ready");
          snapshotTables = !!(reg.rows[0] && reg.rows[0].ready);
        } catch (_) { snapshotTables = false; }
        if (snapshotTables) {
          const ar = await client.query("SELECT a.session_id, a.term_id, a.id FROM term_archive_snapshots a WHERE a.status='COMPLETE' AND NOT EXISTS (SELECT 1 FROM term_archive_snapshot_restores r WHERE r.snapshot_id=a.id)");
          archivedTerms = ar.rows;
        } else {
          try {
            const ar = await client.query("SELECT session_id, term_id, id FROM term_archives WHERE status='COMPLETE'");
            archivedTerms = ar.rows;
            try {
              const restored = await client.query("SELECT archive_id FROM term_archive_restores");
              const restoredIds = new Set(restored.rows.map((x) => x.archive_id));
              archivedTerms = archivedTerms.filter((x) => !restoredIds.has(x.id));
            } catch (restoreLookupError) {
              if (restoreLookupError.code !== "42P01") throw restoreLookupError;
            }
          } catch (archiveLookupError) {
            if (archiveLookupError.code !== "42P01") throw archiveLookupError;
          }
        }
        if (archivedTerms.length) {
          archivedTerms.forEach((arch) => {
            ["scores", "teacherAssignments"].forEach((key) => {
              finalState[key] = (finalState[key] || []).filter((row) =>
                !(row && row.termId === arch.term_id && (!row.sessionId || row.sessionId === arch.session_id)));
            });
            ["subjectProgress", "classSubjectStatus", "classApproval", "studentComments", "domainScores", "attendance"].forEach((key) => {
              const map = finalState[key] && typeof finalState[key] === "object" ? finalState[key] : {};
              Object.keys(map).forEach((k) => { if (keyBelongsToArchivedTerm(k, map[k], arch.session_id, arch.term_id)) delete map[k]; });
              finalState[key] = map;
            });
          });
        }
      }

      // A save that came from a browser which only ever had the sanitized
      // (hash-stripped) state must never be allowed to erase real password
      // hashes already in the database - see preserveExistingPasswordHashes().
      if (!isUnseeded) preserveExistingPasswordHashes(serverState, finalState);

      // UPGRADE D7: a new student (or a changed number) may not reuse another student's admission number.
      // Answered with 422, which the app shows as a clear message and does NOT retry forever.
      if (!isUnseeded) {
        const dupes = findAdmissionConflicts(serverState, finalState);
        if (dupes.length) {
          const d = dupes[0];
          const err = new Error("Admission number " + d.admissionNo + " is already used" + (d.otherName ? " by " + d.otherName : "") + ". Please change the number for " + d.name + (dupes.length > 1 ? " (and " + (dupes.length - 1) + " more)" : "") + ".");
          err.status = 422;
          throw err;
        }
      }

      // UPGRADE slice 3: students with fee records can never be deleted (they are put back, with a message).
      let restoredStudents = [];
      if (!isUnseeded) restoredStudents = await protectStudentsWithFees(client, serverState, finalState);
      if (!isUnseeded) await notifyPublished(client, serverState, finalState);   // parents are alerted when a class is published

      await hashIncomingPasswords(finalState);

      // Newest first; entries beyond 500 move to audit_log_archive in this same transaction.
      if (!isUnseeded) await trimAuditLog(client, finalState, auditArchiveReady);

      const nextRevision = serverRevision + 1;
      const changedKeys = !isUnseeded ? changedRootKeys(serverState, finalState) : [];
      const updatedBy = auth ? auth.user.username : "seed";
      const stateJson = JSON.stringify(finalState);
      const upd = await client.query(
        "UPDATE school_state SET state = $1, revision = $2, updated_at = NOW(), updated_by = $3 WHERE id = 1 RETURNING updated_at",
        [stateJson, nextRevision, updatedBy]
      );
      const newUpdatedAt = upd && upd.rows && upd.rows[0] ? upd.rows[0].updated_at : null;
      if (gzCopyReady && newUpdatedAt && !isUnseeded) await writeCopyInTransaction(client, nextRevision, newUpdatedAt, stateJson);
      // Feed metadata commits atomically with the state revision. The feature is
      // opt-in and schema-guarded; an un-migrated school keeps legacy saves.
      if (auth && changeFeedReadyForSave) {
        await client.query(
          "INSERT INTO school_state_changes (revision, changed_keys) VALUES ($1, $2::jsonb)",
          [nextRevision, JSON.stringify(changedKeys)]
        );
      }

      const baseRevision = Number(body.baseRevision);
      // a restored student means the browser's copy is wrong, so it must be handed the corrected record
      const merged = !isUnseeded && ((Number.isFinite(baseRevision) && baseRevision < serverRevision) || restoredStudents.length > 0);
      const responseBody = {
        ok: true,
        revision: nextRevision,
        merged,
        notice: restoredStudents.length ? noticeFor(restoredStudents) : undefined,
        state: merged ? (auth ? stateForClient(finalState, auth.user) : sanitizeStateForClient(finalState)) : undefined,
      };
      // Store the exact response in the same transaction as the school-state
      // write. A crash before COMMIT rolls both back; a lost HTTP response can
      // safely be replayed with the same operation ID.
      if (opId && auth && ledgerReady) {
        await client.query(
          "INSERT INTO sync_ops_applied (op_id, user_id, request_hash, response) VALUES ($1, $2, $3, $4::jsonb)",
          [opId, auth.userId, requestHash, JSON.stringify(responseBody)]
        );
      }
      return { revision: nextRevision, merged, state: finalState, stateJson, updatedAt: newUpdatedAt, actor: auth ? auth.user : null, notice: responseBody.notice, responseBody };
    });

    // A replay returns the original committed response and does not touch the cache.
    if (result.replayedResponse) return respond(event, 200, Object.assign({}, result.replayedResponse, { replayed: true }));

    // Committed: remember this revision so the next poll/save needs no read from Neon.
    if (result.updatedAt) stateCache.setState(result.revision, result.updatedAt, result.stateJson);   // (no timestamp back = do not cache)

    return respond(event, 200, result.responseBody || {
      ok: true, revision: result.revision, merged: result.merged, notice: result.notice,
      state: result.merged ? (result.actor ? stateForClient(result.state, result.actor) : sanitizeStateForClient(result.state)) : undefined,
    });
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) console.error("state-save error", err);
    return { statusCode: status, body: JSON.stringify({ ok: false, error: err.message || "Save failed." }) };
  }
};

exports._internals = { keyBelongsToArchivedTerm };
