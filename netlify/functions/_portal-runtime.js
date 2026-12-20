/* Shared wiring for the parent-portal and attendance endpoints (UPGRADE slice 4). */
"use strict";
const { FeesError } = require("./_fees-service");
const { createPortalService } = require("./_portal-service");
const { createAttendanceService } = require("./_attendance-service");
const { createPortalPgStore } = require("./_portal-store-pg");

const PORTAL_COOKIE = "ladybird_portal";
const out = (statusCode, obj, headers) => ({ statusCode, headers: Object.assign({ "Content-Type": "application/json", "Cache-Control": "no-store" }, headers || {}), body: JSON.stringify(obj) });

let _store = null, _portal = null, _attendance = null;
const store = () => _store || (_store = createPortalPgStore());
function portal() {
  if (_portal) return _portal;
  const { hashPassword, verifyPassword } = require("./_auth");
  const NP = require("./_notify-providers");
  const rc = require("./_reportcard-vm");
  return (_portal = createPortalService(store(), { hash: hashPassword, compare: verifyPassword, published: rc.published, reportCardHtml: rc.reportCardHtml, smsConfigured: () => NP.configured().SMS, sendSms: (message) => NP.deliver("SMS", message) }));
}
const attendance = () => _attendance || (_attendance = createAttendanceService(store()));

function cookieHeader(token, expiresAt) {
  const secure = process.env.NETLIFY_DEV ? "" : "Secure; ";
  return PORTAL_COOKIE + "=" + encodeURIComponent(token) + "; Path=/; HttpOnly; " + secure + "SameSite=Lax; Expires=" + expiresAt.toUTCString();
}
const clearCookieHeader = () => PORTAL_COOKIE + "=; Path=/; HttpOnly; SameSite=Lax; Expires=Thu, 01 Jan 1970 00:00:00 GMT";
function tokenFrom(event) { const { parseCookies } = require("./_auth"); return parseCookies(event.headers || {})[PORTAL_COOKIE] || null; }

/* a state-changing request must come from this site itself (defence in depth on top of SameSite cookies) */
function crossSite(event) {
  const h = event.headers || {};
  if (!h.origin) return false;
  try { return new URL(h.origin).host !== String(h.host || "").toLowerCase(); } catch (e) { return true; }
}
function parseBody(event) {
  let b; try { b = JSON.parse(event.body || "{}"); } catch (e) { return null; }
  return b && typeof b === "object" && !Array.isArray(b) ? b : null;
}
function mapError(err) {
  if (err instanceof FeesError) return out(err.status, { ok: false, error: err.message, code: err.code });
  if (err && err.code === "42P01") return out(503, { ok: false, error: "This feature is not set up on this school yet (database migration 0004 has not been applied).", code: "NOT_MIGRATED" });
  console.error("portal/attendance error", err);
  return out(500, { ok: false, error: "Could not complete the request." });
}

module.exports = { PORTAL_COOKIE, out, store, portal, attendance, cookieHeader, clearCookieHeader, tokenFrom, crossSite, parseBody, mapError };
