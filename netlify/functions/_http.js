/* ==========================================================================
   _http.js - JSON responses that are gzip-compressed when the browser accepts it.

   WHY: Netlify does NOT compress serverless-function responses on its own (it
   passes them through untouched). The school record is ~1.2 MB of JSON for a
   300-student school; compressed it is ~65 KB. Without this, every phone
   downloaded the full size on every sync.
   ========================================================================== */
"use strict";
const zlib = require("zlib");

function acceptsGzip(event) {
  const h = (event && event.headers) || {};
  const v = h["accept-encoding"] || h["Accept-Encoding"] || "";
  return /\bgzip\b/i.test(String(v));
}

/* respond(event, 200, { ok: true, ... })  ->  a Netlify function response */
function respond(event, statusCode, obj, extraHeaders) {
  const body = JSON.stringify(obj);
  const headers = Object.assign({ "Content-Type": "application/json" }, extraHeaders || {});
  if (body.length >= 1024 && acceptsGzip(event)) {
    return {
      statusCode,
      headers: Object.assign(headers, { "Content-Encoding": "gzip", Vary: "Accept-Encoding" }),
      body: zlib.gzipSync(Buffer.from(body), { level: 6 }).toString("base64"),
      isBase64Encoded: true,
    };
  }
  return { statusCode, headers, body };
}

module.exports = { respond, acceptsGzip };
