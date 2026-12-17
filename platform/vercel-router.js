"use strict";

// One Vercel Function dispatches the existing Netlify handlers. Keep this
// allowlist explicit: URL input must never become a filesystem path.
const ROUTES = Object.freeze({
  "admission-next": "../netlify/functions/admission-next.js",
  "ai-comments": "../netlify/functions/ai-comments.js",
  "attendance": "../netlify/functions/attendance.js",
  "auth-login": "../netlify/functions/auth-login.js",
  "auth-logout": "../netlify/functions/auth-logout.js",
  "auth-session": "../netlify/functions/auth-session.js",
  "fees": "../netlify/functions/fees.js",
  "health": "../netlify/functions/health.js",
  "media-delete": "../netlify/functions/media-delete.js",
  "media-get": "../netlify/functions/media-get.js",
  "media-save": "../netlify/functions/media-save.js",
  "portal-admin": "../netlify/functions/portal-admin.js",
  "portal-api": "../netlify/functions/portal-api.js",
  "portal-auth": "../netlify/functions/portal-auth.js",
  "state-get": "../netlify/functions/state-get.js",
  "state-save": "../netlify/functions/state-save.js"
});

function resolveRoute(url, routeParam) {
  let pathname;
  try { pathname = new URL(url || "/", "http://local").pathname; }
  catch (_) { return null; }

  // Support Vercel's catch-all route shape and the existing public Netlify URL.
  // Only a single segment under a known prefix (or a captured single segment)
  // can select an endpoint.
  const match = pathname.match(/^(?:\/api|\/.netlify\/functions)\/([^/]+)$/) ||
    pathname.match(/^\/([^/]+)$/);
  let raw = match ? match[1] : null;
  if (raw === null && routeParam !== undefined) {
    raw = Array.isArray(routeParam) ? (routeParam.length === 1 ? routeParam[0] : null) : routeParam;
  }
  if (typeof raw !== "string" || !raw || raw.includes("/")) return null;

  let name;
  try { name = decodeURIComponent(raw); }
  catch (_) { return null; }
  return Object.prototype.hasOwnProperty.call(ROUTES, name) ? name : null;
}

async function handler(req, res) {
  const name = resolveRoute(req.url, req.query && req.query.path);
  if (!name) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify({ ok: false, error: "Not found." }));
    return;
  }
  // Resolve only an allowlisted static module path.
  const netlifyHandler = require(ROUTES[name]).handler;
  return require("./vercel-adapter").wrap(netlifyHandler)(req, res);
}

module.exports = { handler, resolveRoute, ROUTES };
