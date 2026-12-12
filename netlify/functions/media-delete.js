"use strict";

const { getAuthedUserLight } = require("./_auth");
const { deleteMedia } = require("./_r2");
const { validKey, mediaAllowed } = require("./_media-authz");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ ok: false, error: "Method not allowed" }) };
  }
  let body;
  try { body = JSON.parse(event.body || "{}"); }
  catch (e) { return { statusCode: 400, body: JSON.stringify({ ok: false, error: "Invalid JSON" }) }; }

  const key = String(body.key || "");
  if (!key) return { statusCode: 400, body: JSON.stringify({ ok: false, error: "key is required." }) };
  if (!validKey(key)) return { statusCode: 400, body: JSON.stringify({ ok: false, error: "Invalid media key." }) };

  let auth;
  try {
    auth = await getAuthedUserLight(event);
  } catch (err) {
    console.error("media-delete DB error", err);
    return { statusCode: 500, body: JSON.stringify({ ok: false, error: "Could not reach the database." }) };
  }
  if (!auth) return { statusCode: 401, body: JSON.stringify({ ok: false, error: "Not signed in." }) };

  try {
    if (!(await mediaAllowed(auth.user, key, "write"))) return { statusCode: 403, body: JSON.stringify({ ok: false, error: "You are not allowed to delete this picture." }) };
  } catch (err) {
    console.error("media-delete authz error", err);
    return { statusCode: 500, body: JSON.stringify({ ok: false, error: "Could not reach the database." }) };
  }
  try {
    await deleteMedia(key);
    return { statusCode: 200, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    console.error("media-delete R2 error", err);
    return { statusCode: 500, body: JSON.stringify({ ok: false, error: "Could not delete media." }) };
  }
};
