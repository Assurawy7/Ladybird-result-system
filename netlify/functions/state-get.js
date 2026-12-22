/* ==========================================================================
   GET /.netlify/functions/state-get?since=123
   Live-sync poll. TRANSFER-SAVING VERSION: the browser asks this every few
   seconds. The old version read the WHOLE school_state row (the entire
   school's data) from Neon on every single poll just to compare a revision
   number - so every open phone pulled the full database out of Neon
   ~12 times a minute even when nothing had changed. That is what burned
   through Neon's monthly data-transfer allowance.

   Now: step 1 reads ONLY the revision number (a few bytes). If it matches
   what the browser already has and the session is valid, we answer
   "unchanged" without ever reading the big state document. The full state
   is read only when something really changed (or on first load/login).

   { changed:false, revision:123 }                    - nothing new
   { changed:true,  revision:124, state:{...} }        - new state, sanitized
   ========================================================================== */
"use strict";

const { query } = require("./_db");
const { getAuthedUser, getUserIdForToken, parseCookies, SESSION_COOKIE } = require("./_auth");
const { sanitizeStateForClient } = require("./_state");
const { stateForClient } = require("./_scope");   // UPGRADE D1: role-scoped reads (off unless SCOPED_READS=on)
const { respond } = require("./_http");
const { readFullState } = require("./_state-store");   // memory copy -> gzip copy (migration 0020) -> full JSONB

exports.handler = async (event) => {
  // gzip-compressed when the browser accepts it (see _http.js: ~17x smaller)
  const json = (statusCode, obj) => respond(event, statusCode, obj);
  if (event.httpMethod !== "GET") return json(405, { ok: false, error: "Method not allowed" });

  const since = Number((event.queryStringParameters || {}).since || -1);

  try {
    // ---- Step 1: tiny query - revision only ----
    const revRes = await query("SELECT revision, updated_at FROM school_state WHERE id = 1");
    if (!revRes.rows[0]) return json(500, { ok: false, error: "school_state row is missing - run db/schema.sql." });
    const revision = Number(revRes.rows[0].revision);
    const updatedAt = revRes.rows[0].updated_at;

    // ---- Fast path: nothing changed AND the caller is a valid, active user ----
    if (since === revision) {
      const token = parseCookies(event.headers || {})[SESSION_COOKIE];
      const userId = token ? await getUserIdForToken(token) : null;
      if (userId) {
        // Fetch only THIS user's record out of the JSONB, not the whole state.
        const u = await query(
          "SELECT 1 FROM school_state, jsonb_array_elements(COALESCE(school_state.state->'users', '[]'::jsonb)) AS u(usr) " +
          "WHERE school_state.id = 1 AND u.usr->>'id' = $1 AND (u.usr->>'active')::boolean IS TRUE LIMIT 1",
          [userId]
        );
        if (u.rows.length) return json(200, { ok: true, changed: false, revision });
      }
      // Not signed in / unknown user: fall through to the normal full path,
      // which keeps the exact old behaviour (401, or public branding subset).
    }

    // ---- Signed-out first load (login screen): needs only school name/motto/demo flag ----
    // Answered with one tiny query instead of reading the whole record out of Neon.
    if (since === -1) {
      const token = parseCookies(event.headers || {})[SESSION_COOKIE];
      const userId = token ? await getUserIdForToken(token) : null;
      if (!userId) {
        try {
          const pub = await query(
            "SELECT (state = '{}'::jsonb) AS empty, state->'school'->>'name' AS name, state->'school'->>'motto' AS motto, " +
            "EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(state->'users', '[]'::jsonb)) u(x) WHERE (u.x->>'active')::boolean IS TRUE AND (u.x->>'isDemo')::boolean IS TRUE) AS demo " +
            "FROM school_state WHERE id = 1"
          );
          const p = pub.rows[0];
          if (p && p.empty === false) {
            return json(200, {
              ok: true, changed: true, authenticated: false, revision,
              state: { school: { name: p.name || "", motto: p.motto || "" }, publicInfo: { demo: !!p.demo } },
            });
          }
        } catch (_) { /* fall through to the normal path below */ }
      }
    }

    // ---- Full path: something changed, first load, or login check ----
    // Order: this instance's memory -> gzip copy in Neon (~17x smaller) -> full JSONB read.
    const got = await readFullState({ query }, revision, updatedAt, "state-get");
    const row = got ? { state: got.state, revision: got.revision } : null;
    if (!row) return json(500, { ok: false, error: "school_state row is missing - run db/schema.sql." });
    const state = row.state || {};
    const isUnseeded = !state || Object.keys(state).length === 0;

    let auth = null;
    if (!isUnseeded) {
      auth = await getAuthedUser(event, state);
      if (!auth) {
        // First load of the page while signed out (since = -1): the login
        // screen needs the school's name and motto, so send ONLY those two
        // public fields. Nothing else leaves the database for a signed-out
        // visitor. A later poll (since >= 0) with no valid session still
        // gets 401 so the app knows the session ended.
        if (since === -1) {
          const sch = state.school || {};
          return json(200, {
            ok: true,
            changed: true,
            authenticated: false,
            revision: Number(row.revision),
            state: {
              school: { name: sch.name || "", motto: sch.motto || "" },
              // Lets the login screen show the demo-account helper ONLY while
              // active demo accounts still exist in this school.
              publicInfo: { demo: (state.users || []).some((u) => u && u.active && u.isDemo) },
            },
          });
        }
        return json(401, { ok: false, error: "Not signed in." });
      }
    }

    if (since === Number(row.revision)) {
      return json(200, { ok: true, changed: false, revision: Number(row.revision) });
    }
    return json(200, {
      ok: true,
      changed: true,
      revision: Number(row.revision),
      state: auth ? stateForClient(state, auth.user) : sanitizeStateForClient(state),
    });
  } catch (err) {
    console.error("state-get DB error", err);
    return json(500, { ok: false, error: "Could not reach the database." });
  }
};
