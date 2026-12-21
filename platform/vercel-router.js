"use strict";

// Keep this allowlist explicit. Static imports are intentional: Vercel's
// output-file tracer must be able to see every Netlify handler dependency.
const HANDLERS = Object.freeze({
  "admission-next": require("../netlify/functions/admission-next.js").handler,
  "ai-comments": require("../netlify/functions/ai-comments.js").handler,
  "attendance": require("../netlify/functions/attendance.js").handler,
  "account-registration": require("../netlify/functions/account-registration.js").handler,
  "auth-login": require("../netlify/functions/auth-login.js").handler,
  "auth-reset": require("../netlify/functions/auth-reset.js").handler,
  "auth-logout": require("../netlify/functions/auth-logout.js").handler,
  "auth-session": require("../netlify/functions/auth-session.js").handler,
  "fees": require("../netlify/functions/fees.js").handler,
  "design-studio": require("../netlify/functions/design-studio.js").handler,
  "health": require("../netlify/functions/health.js").handler,
  "media-delete": require("../netlify/functions/media-delete.js").handler,
  "media-get": require("../netlify/functions/media-get.js").handler,
  "media-save": require("../netlify/functions/media-save.js").handler,
  "portal-admin": require("../netlify/functions/portal-admin.js").handler,
  "portal-api": require("../netlify/functions/portal-api.js").handler,
  "portal-auth": require("../netlify/functions/portal-auth.js").handler,
  "state-get": require("../netlify/functions/state-get.js").handler,
  "state-save": require("../netlify/functions/state-save.js").handler,
  "state-changes": require("../netlify/functions/state-changes.js").handler,
  "staff-messages": require("../netlify/functions/staff-messages.js").handler,
  "term-archives": require("../netlify/functions/term-archives.js").handler,
  "timetable": require("../netlify/functions/timetable.js").handler
});

const ROUTES = HANDLERS;

function resolveRoute(url, routeParam) {
  let pathname;
  try { pathname = new URL(url || "/", "http://local").pathname; }
  catch (_) { return null; }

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
  return Object.prototype.hasOwnProperty.call(HANDLERS, name) ? name : null;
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
  return require("./vercel-adapter").wrap(HANDLERS[name])(req, res);
}

module.exports = { handler, resolveRoute, ROUTES };
