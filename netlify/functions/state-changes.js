"use strict";

const { query } = require("./_db");
const { getAuthedUser, getUserIdForToken, parseCookies, SESSION_COOKIE } = require("./_auth");
const { stateForClient } = require("./_scope");
const { respond } = require("./_http");
const stateCache = require("./_cache");
const { enabled, changeFeedReady, requiresSnapshot, buildProjectedPatch } = require("./_change-feed-schema");

exports.handler = async (event) => {
  const json = (status, body) => respond(event, status, body);
  if (event.httpMethod !== "GET") return json(405, { ok: false, error: "Method not allowed" });
  if (!enabled()) return json(404, { ok: false, error: "Incremental sync is not enabled." });

  const rawSince = (event.queryStringParameters || {}).since;
  const since = Number(rawSince);
  if (!Number.isSafeInteger(since) || since < 0) {
    return json(200, { ok: true, mode: "snapshot-required", reason: "invalid-cursor" });
  }

  try {
    const revRes = await query("SELECT revision, updated_at FROM school_state WHERE id=1");
    if (!revRes.rows[0]) return json(500, { ok: false, error: "School state is unavailable." });
    const revision = Number(revRes.rows[0].revision);
    if (since > revision) return json(200, { ok: true, mode: "snapshot-required", reason: "future-cursor", revision });

    // Match state-get's low-transfer unchanged path: authenticate the active
    // session with a narrow JSONB lookup and do not load the large school
    // document merely to answer "nothing changed".
    if (since === revision) {
      const token = parseCookies(event.headers || {})[SESSION_COOKIE];
      const userId = token ? await getUserIdForToken(token) : null;
      if (userId) {
        const active = await query(
          "SELECT 1 FROM school_state, jsonb_array_elements(COALESCE(school_state.state->'users', '[]'::jsonb)) AS u(usr) " +
          "WHERE school_state.id=1 AND u.usr->>'id'=$1 AND (u.usr->>'active')::boolean IS TRUE LIMIT 1",
          [userId]
        );
        if (active.rows.length) return json(200, { ok: true, mode: "unchanged", revision });
      }
      // Invalid/expired sessions fall through to the full auth path so the
      // client receives 401 rather than a misleading unchanged response.
    }

    let state = stateCache.getState(revision, revRes.rows[0].updated_at);
    if (!state) {
      const full = await query("SELECT state, revision, updated_at FROM school_state WHERE id=1");
      if (!full.rows[0]) return json(500, { ok: false, error: "School state is unavailable." });
      state = full.rows[0].state || {};
      stateCache.setState(full.rows[0].revision, full.rows[0].updated_at, state);
    }

    const auth = await getAuthedUser(event, state);
    if (!auth) return json(401, { ok: false, error: "Not signed in." });

    if (since === revision) return json(200, { ok: true, mode: "unchanged", revision });

    const ready = await changeFeedReady({ query });
    if (!ready) return json(200, { ok: true, mode: "snapshot-required", reason: "feed-schema-unavailable", revision });

    const changes = await query(
      "SELECT revision, changed_keys FROM school_state_changes WHERE revision > $1 AND revision <= $2 ORDER BY revision ASC LIMIT 501",
      [since, revision]
    );
    const rows = changes.rows || [];
    if (!rows.length || Number(rows[0].revision) !== since + 1 || Number(rows[rows.length - 1].revision) !== revision || rows.length > 500) {
      return json(200, { ok: true, mode: "snapshot-required", reason: "cursor-gap-or-retention", revision });
    }

    const keys = Array.from(new Set(rows.flatMap(row => Array.isArray(row.changed_keys) ? row.changed_keys : []))).sort();
    if (requiresSnapshot(keys)) {
      return json(200, { ok: true, mode: "snapshot-required", reason: "visibility-or-structure-change", revision });
    }

    const projected = stateForClient(state, auth.user);
    return json(200, {
      ok: true,
      mode: "patch",
      fromRevision: since,
      revision,
      patch: buildProjectedPatch(projected, keys)
    });
  } catch (err) {
    console.error("state-changes error", err);
    return json(500, { ok: false, error: "Could not retrieve incremental changes." });
  }
};
