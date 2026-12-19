/* ==========================================================================
   Outbound notification providers (SMS / EMAIL / WHATSAPP).

   - Provider-neutral surface: configured(env), normalizePhone(), validEmail(), deliver().
   - Every channel is OFF unless its credentials exist in the host's environment variables
     (never in source, never in the browser). A school with no credentials behaves exactly as before.
   - SMS and WhatsApp go through Termii (Nigeria); EMAIL goes through Resend. Adding another provider
     means adding one request builder here; nothing else changes.
   - Errors are classified: retryable (network, timeout, HTTP 429/5xx) or permanent (other 4xx, bad
     response). Secrets are scrubbed from every message that can reach logs or the database.
   - NOT verified against the live provider APIs in the sandbox where this was written (no network or
     credentials). The request/response shapes follow the providers' public documentation; confirm with
     one real test message per channel before relying on it (see docs/upgrade/16-OUTBOUND-NOTIFICATIONS.md).
   ========================================================================== */
"use strict";

const CHANNELS = ["SMS", "EMAIL", "WHATSAPP"];
const SMS_MAX = 480;      // three SMS segments; longer messages are shortened, never split silently
const TIMEOUT_MS = 8000;

class ProviderError extends Error {
  constructor(message, retryable, status) { super(message); this.name = "ProviderError"; this.retryable = !!retryable; this.status = status || 0; }
}

function configured(env) {
  env = env || process.env;
  const termii = !!(env.TERMII_API_KEY && env.TERMII_SENDER_ID);
  return {
    SMS: termii,
    WHATSAPP: termii && env.TERMII_WHATSAPP_ENABLED === "1",
    EMAIL: !!(env.RESEND_API_KEY && env.EMAIL_FROM)
  };
}

/* Nigerian numbers: 08012345678, +2348012345678, 2348012345678, 8012345678. Other countries: 10-15 digits with a leading + or country code. */
function normalizePhone(raw) {
  let s = String(raw == null ? "" : raw).trim();
  if (!s) return null;
  const plus = s.charAt(0) === "+";
  s = s.replace(/[^\d]/g, "");
  if (!s) return null;
  if (!plus && /^0\d{10}$/.test(s)) return "234" + s.slice(1);
  if (!plus && /^[789]\d{9}$/.test(s)) return "234" + s;
  if (/^234\d{10}$/.test(s)) return s;
  if (plus && /^\d{10,15}$/.test(s)) return s;
  return null;
}
function validEmail(raw) {
  const s = String(raw == null ? "" : raw).trim();
  return s.length <= 254 && /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/.test(s) ? s : null;
}

function scrub(text, env) {
  let t = String(text == null ? "" : text);
  [env.TERMII_API_KEY, env.RESEND_API_KEY].forEach((k) => { if (k && k.length > 5) t = t.split(k).join("[redacted]"); });
  return t.replace(/\s+/g, " ").trim().slice(0, 200);
}
function shorten(text, max) { const t = String(text); return t.length <= max ? t : t.slice(0, max - 1).trimEnd() + "…"; }

function buildRequest(channel, msg, env) {
  if (channel === "SMS" || channel === "WHATSAPP") {
    const base = String(env.TERMII_BASE_URL || "https://api.ng.termii.com").replace(/\/+$/, "");
    const text = shorten(msg.subject ? msg.subject + ": " + msg.text : msg.text, SMS_MAX);
    return { url: base + "/api/sms/send", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to: msg.to, from: env.TERMII_SENDER_ID, sms: text, type: "plain", channel: channel === "WHATSAPP" ? "whatsapp" : "generic", api_key: env.TERMII_API_KEY }) };
  }
  if (channel === "EMAIL") {
    return { url: "https://api.resend.com/emails", headers: { "Content-Type": "application/json", Authorization: "Bearer " + env.RESEND_API_KEY },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [msg.to], subject: msg.subject || "School message", text: msg.text }) };
  }
  throw new ProviderError("Unsupported channel.", false);
}

/* Sends one message. Resolves { providerReference } on provider acceptance; throws ProviderError otherwise.
   "Accepted by the provider" is SENT, not DELIVERED: delivery receipts need a provider webhook (not built). */
async function deliver(channel, msg, opts) {
  const env = (opts && opts.env) || process.env;
  const doFetch = (opts && opts.fetch) || (typeof fetch === "function" ? fetch : null);
  if (!configured(env)[channel]) throw new ProviderError(channel + " is not configured for this school.", false);
  if (!doFetch) throw new ProviderError("No HTTP client available.", true);
  const to = channel === "EMAIL" ? validEmail(msg.to) : normalizePhone(msg.to);
  if (!to) throw new ProviderError(channel === "EMAIL" ? "The email address is not valid." : "The phone number is not valid.", false);
  const req = buildRequest(channel, Object.assign({}, msg, { to }), env);
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), (opts && opts.timeoutMs) || TIMEOUT_MS) : null;
  let res, text;
  try {
    res = await doFetch(req.url, { method: "POST", headers: req.headers, body: req.body, signal: ctl ? ctl.signal : undefined });
    text = await res.text();
  } catch (e) {
    throw new ProviderError("Provider unreachable: " + scrub(e && (e.name === "AbortError" ? "timed out" : e.message), env), true);
  } finally { if (timer) clearTimeout(timer); }
  let json = null; try { json = JSON.parse(text); } catch (_) {}
  if (res.status === 429 || res.status >= 500) throw new ProviderError("Provider busy or unavailable (HTTP " + res.status + ").", true, res.status);
  if (!res.ok) throw new ProviderError("Provider rejected the message (HTTP " + res.status + "): " + scrub((json && (json.message || json.error || (json.errors && json.errors[0] && json.errors[0].message))) || text, env), false, res.status);
  const ref = channel === "EMAIL" ? (json && json.id) : (json && (json.message_id || json.message_id_str));
  if (!ref) throw new ProviderError("Provider answered without a message reference; not counted as sent.", false, res.status);
  return { providerReference: String(ref).slice(0, 120) };
}

module.exports = { CHANNELS, ProviderError, configured, normalizePhone, validEmail, deliver, scrub, buildRequest };
