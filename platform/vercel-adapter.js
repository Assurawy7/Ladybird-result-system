/* ==========================================================================
   platform/vercel-adapter.js
   Wraps a Netlify-style handler  (event) => { statusCode, headers, body, isBase64Encoded }
   as a Vercel Node serverless function  (req, res).

   WHY AN ADAPTER AND NOT A COPY: every business rule (login, sessions, role
   checks, delta saves) lives once, in netlify/functions/*.js. Provider code
   stays in this folder so it can never leak into shared logic, and a future
   host (Cloudflare, Render, ...) needs only one more small file like this.
   ========================================================================== */
"use strict";

const MAX_BODY_BYTES = 12 * 1024 * 1024;   // > the 8 MB image ceiling in media-save.js, plus JSON overhead

function readRawBody(req) {
  // Vercel may have parsed the body already (object / string / Buffer) or may not have.
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "string") return Promise.resolve(req.body);
    if (Buffer.isBuffer(req.body)) return Promise.resolve(req.body.toString("utf8"));
    return Promise.resolve(JSON.stringify(req.body));
  }
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on("data", (c) => { size += c.length; if (size > MAX_BODY_BYTES) { reject(Object.assign(new Error("Body too large"), { status: 413 })); req.destroy && req.destroy(); return; } chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

/* Vercel req -> the Netlify `event` shape the existing handlers already use. */
function toEvent(req, body) {
  const url = new URL(req.url || "/", "http://local");
  const qs = {};
  url.searchParams.forEach((v, k) => { qs[k] = v; });
  const headers = {};
  Object.keys(req.headers || {}).forEach((k) => { headers[k.toLowerCase()] = String(req.headers[k]); });
  // Same client-IP meaning the throttle code expects on Netlify.
  if (!headers["x-nf-client-connection-ip"]) {
    const fwd = headers["x-vercel-forwarded-for"] || headers["x-real-ip"] || headers["x-forwarded-for"];
    if (fwd) headers["x-nf-client-connection-ip"] = String(fwd).split(",")[0].trim();
  }
  return { httpMethod: (req.method || "GET").toUpperCase(), headers, queryStringParameters: qs, body: body || "", isBase64Encoded: false, path: url.pathname };
}

function wrap(handler) {
  return async function vercelHandler(req, res) {
    try {
      const raw = (req.method === "GET" || req.method === "HEAD") ? "" : await readRawBody(req);
      const out = await handler(toEvent(req, raw), {});
      const status = (out && out.statusCode) || 200;
      res.statusCode = status;
      const headers = (out && out.headers) || {};
      Object.keys(headers).forEach((k) => { res.setHeader(k, headers[k]); });
      if (!headers["Cache-Control"] && !headers["cache-control"]) res.setHeader("Cache-Control", "no-store");
      const payload = out && out.body != null ? out.body : "";
      res.end(out && out.isBase64Encoded ? Buffer.from(payload, "base64") : payload);
    } catch (err) {
      const status = (err && err.status) || 500;
      if (status === 500) console.error("function error", err);
      res.statusCode = status;
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      res.end(JSON.stringify({ ok: false, error: status === 413 ? "Request too large." : "Server error." }));
    }
  };
}

module.exports = { wrap, toEvent, readRawBody };
