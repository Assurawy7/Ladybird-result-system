/* Provider layer tests with an injected fake fetch. NO live provider was contacted: these prove request
   shaping, classification and secret hygiene, not that the real APIs accept the requests. */
"use strict";
const P = require("../netlify/functions/_notify-providers.js");
let pass = 0, fail = 0;
const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const ENV = { TERMII_API_KEY: "tk_SECRET_123456", TERMII_SENDER_ID: "Ladybird", RESEND_API_KEY: "re_SECRET_654321", EMAIL_FROM: "School <no-reply@school.example>" };
const resp = (status, body) => async () => ({ ok: status >= 200 && status < 300, status, text: async () => typeof body === "string" ? body : JSON.stringify(body) });
const err = async (p) => { try { await p; return null; } catch (e) { return e; } };

(async () => {
  t("C1 nothing is configured without credentials", JSON.stringify(P.configured({})) === '{"SMS":false,"WHATSAPP":false,"EMAIL":false}');
  t("C2 SMS needs both key and sender; WhatsApp also needs the explicit flag", P.configured({ TERMII_API_KEY: "k" }).SMS === false && P.configured(ENV).SMS === true && P.configured(ENV).WHATSAPP === false && P.configured(Object.assign({ TERMII_WHATSAPP_ENABLED: "1" }, ENV)).WHATSAPP === true);
  t("C3 email needs key and from address", P.configured({ RESEND_API_KEY: "k" }).EMAIL === false && P.configured(ENV).EMAIL === true);

  t("N1 Nigerian local format -> 234...", P.normalizePhone("0801 234 5678") === "2348012345678");
  t("N2 +234 and 234 forms accepted", P.normalizePhone("+234 801 234 5678") === "2348012345678" && P.normalizePhone("2348012345678") === "2348012345678");
  t("N3 bare 10-digit mobile gets the country code", P.normalizePhone("8012345678") === "2348012345678");
  t("N4 international numbers need a +", P.normalizePhone("+447700900123") === "447700900123" && P.normalizePhone("447700900123") === null);
  t("N5 junk, empty and short numbers rejected", [null, "", "abc", "12345", "0800 000"].every((x) => P.normalizePhone(x) === null));
  t("N6 email validation", P.validEmail("a@b.co") && !P.validEmail("a b@c.co") && !P.validEmail("nope") && !P.validEmail("a@b") && !P.validEmail("x@y.z,w@y.z"));

  let seen;
  const okSms = async (url, init) => { seen = { url, init, body: JSON.parse(init.body) }; return resp(200, { message_id: "m-1", message: "Successfully Sent" })(); };
  let r = await P.deliver("SMS", { to: "08012345678", subject: "Notice", text: "Hello" }, { env: ENV, fetch: okSms });
  t("S1 SMS success returns the provider reference", r.providerReference === "m-1");
  t("S2 SMS request: right URL, E.164 number, sender, plain generic channel", seen.url === "https://api.ng.termii.com/api/sms/send" && seen.body.to === "2348012345678" && seen.body.from === "Ladybird" && seen.body.channel === "generic" && seen.body.type === "plain");
  t("S3 long SMS text is shortened to 480 characters, not silently split", (await (async () => { await P.deliver("SMS", { to: "08012345678", text: "x".repeat(2000) }, { env: ENV, fetch: okSms }); return seen.body.sms.length === 480 && seen.body.sms.endsWith("…"); })()));
  await P.deliver("WHATSAPP", { to: "08012345678", text: "Hi" }, { env: Object.assign({ TERMII_WHATSAPP_ENABLED: "1" }, ENV), fetch: okSms });
  t("S4 WhatsApp uses the whatsapp channel", seen.body.channel === "whatsapp");
  let e = await err(P.deliver("WHATSAPP", { to: "08012345678", text: "Hi" }, { env: ENV, fetch: okSms }));
  t("S5 WhatsApp without the flag is refused (permanent)", e && e.retryable === false && /not configured/.test(e.message));

  let em;
  r = await P.deliver("EMAIL", { to: "teacher@school.example", subject: "Staff meeting", text: "Friday 2pm" }, { env: ENV, fetch: async (u, i) => { em = { u, i, b: JSON.parse(i.body) }; return resp(200, { id: "re-9" })(); } });
  t("E1 email success returns the provider id", r.providerReference === "re-9");
  t("E2 email request: Resend URL, bearer header, to array, from, subject", em.u === "https://api.resend.com/emails" && em.i.headers.Authorization === "Bearer re_SECRET_654321" && Array.isArray(em.b.to) && em.b.to[0] === "teacher@school.example" && em.b.subject === "Staff meeting");

  e = await err(P.deliver("SMS", { to: "0801", text: "x" }, { env: ENV, fetch: okSms }));
  t("F1 an invalid phone is a permanent failure and nothing is sent", e && e.retryable === false && /phone/.test(e.message));
  e = await err(P.deliver("EMAIL", { to: "nope", text: "x" }, { env: ENV, fetch: okSms }));
  t("F2 an invalid email is a permanent failure", e && e.retryable === false);
  e = await err(P.deliver("SMS", { to: "08012345678", text: "x" }, { env: ENV, fetch: resp(503, "down") }));
  t("F3 HTTP 5xx is retryable", e && e.retryable === true && e.status === 503);
  e = await err(P.deliver("SMS", { to: "08012345678", text: "x" }, { env: ENV, fetch: resp(429, "slow") }));
  t("F4 HTTP 429 is retryable", e && e.retryable === true);
  e = await err(P.deliver("SMS", { to: "08012345678", text: "x" }, { env: ENV, fetch: async () => { throw new Error("getaddrinfo ENOTFOUND"); } }));
  t("F5 a network error is retryable", e && e.retryable === true);
  e = await err(P.deliver("SMS", { to: "08012345678", text: "x" }, { env: ENV, fetch: async () => { const x = new Error("aborted"); x.name = "AbortError"; throw x; } }));
  t("F6 a timeout is retryable", e && e.retryable === true && /timed out/.test(e.message));
  e = await err(P.deliver("SMS", { to: "08012345678", text: "x" }, { env: ENV, fetch: resp(400, { message: "Invalid sender id" }) }));
  t("F7 HTTP 400 is permanent and carries the provider's reason", e && e.retryable === false && /Invalid sender id/.test(e.message));
  e = await err(P.deliver("SMS", { to: "08012345678", text: "x" }, { env: ENV, fetch: resp(200, { message: "ok but no id" }) }));
  t("F8 a 200 without a message reference is NOT counted as sent", e && /not counted as sent/.test(e.message));
  e = await err(P.deliver("SMS", { to: "08012345678", text: "x" }, { env: ENV, fetch: resp(200, "<html>captive portal</html>") }));
  t("F9 a non-JSON 200 is NOT counted as sent", !!e);

  e = await err(P.deliver("SMS", { to: "08012345678", text: "x" }, { env: ENV, fetch: resp(401, { message: "bad key tk_SECRET_123456 rejected" }) }));
  t("X1 the API key is scrubbed from provider error text", e && !/tk_SECRET_123456/.test(e.message) && /redacted/.test(e.message));
  e = await err(P.deliver("EMAIL", { to: "a@b.co", text: "x" }, { env: ENV, fetch: async () => { throw new Error("socket hang up re_SECRET_654321"); } }));
  t("X2 secrets are scrubbed from network errors too", e && !/re_SECRET_654321/.test(e.message));
  t("X3 failure text is capped at 200 chars", P.scrub("y".repeat(900), {}).length === 200);
  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((x) => { console.error(x); process.exit(1); });
