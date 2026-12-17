/* ==========================================================================
   /.netlify/functions/portal-auth        (parents & guardians sign-in; UPGRADE slice 4)
   POST {action:"login", identifier, password} | {action:"logout"} | {action:"change-password", currentPassword, newPassword}
        | {action:"reset", identifier, code, newPassword}        GET -> who am I
   Wrong guesses are slowed down per account+connection and per connection (same protection as the staff login).
   ========================================================================== */
"use strict";
const R = require("./_portal-runtime");
const throttle = require("./_throttle");
const { getClientIp } = require("./_auth");
const USER_LIMIT = 8, IP_LIMIT = 40;

exports.handler = async (event) => {
  try {
    const token = R.tokenFrom(event);
    if (event.httpMethod === "GET") {
      if ((event.queryStringParameters || {}).action === "public") return R.out(200, Object.assign({ ok: true }, await R.portal().publicInfo()));
      const auth = await R.portal().authenticate(token);
      if (!auth) return R.out(401, { ok: false, error: "Please sign in." });
      return R.out(200, { ok: true, account: auth.account });
    }
    if (event.httpMethod !== "POST") return R.out(405, { ok: false, error: "Method not allowed" });
    if (R.crossSite(event)) return R.out(403, { ok: false, error: "Cross-site request refused." });
    const b = R.parseBody(event); if (!b) return R.out(400, { ok: false, error: "Invalid request." });
    const ip = getClientIp(event);

    if (b.action === "login" || b.action === "reset") {
      const ident = String(b.identifier || "").trim().toLowerCase();
      const userKey = "pu:" + ident + "|" + ip, ipKey = "pip:" + ip;
      try {
        await throttle.ensureTable();
        const wait = Math.max(await throttle.lockedSeconds(userKey, USER_LIMIT), await throttle.lockedSeconds(ipKey, IP_LIMIT));
        if (wait > 0) { const m = Math.ceil(wait / 60); return R.out(429, { ok: false, error: "Too many attempts. Please wait about " + m + " minute" + (m === 1 ? "" : "s") + " and try again." }, { "Retry-After": String(wait) }); }
      } catch (e) { console.error("portal throttle check failed (continuing)", e); }
      try {
        if (b.action === "login") {
          const r = await R.portal().login({ identifier: b.identifier, password: b.password, userAgent: (event.headers || {})["user-agent"] });
          try { await throttle.clearKey(userKey); } catch (e) { /* ignore */ }
          return R.out(200, { ok: true, account: r.account }, { "Set-Cookie": R.cookieHeader(r.token, r.expiresAt) });
        }
        await R.portal().resetWithCode({ identifier: b.identifier, code: b.code, newPassword: b.newPassword });
        try { await throttle.clearKey(userKey); } catch (e) { /* ignore */ }
        return R.out(200, { ok: true });
      } catch (err) {
        if (err && (err.status === 401 || err.code === "BAD_CODE")) { try { await throttle.recordFailure(userKey); await throttle.recordFailure(ipKey); } catch (e) { /* ignore */ } }
        throw err;
      }
    }
    if (b.action === "logout") { await R.portal().logout(token); return R.out(200, { ok: true }, { "Set-Cookie": R.clearCookieHeader() }); }
    if (b.action === "change-password") {
      const auth = await R.portal().authenticate(token); if (!auth) return R.out(401, { ok: false, error: "Please sign in." });
      await R.portal().changePassword(auth, b, token); return R.out(200, { ok: true });
    }
    return R.out(400, { ok: false, error: "Unknown action." });
  } catch (err) { return R.mapError(err); }
};
