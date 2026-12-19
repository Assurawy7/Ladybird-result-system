# Outbound staff notifications (SMS / email / WhatsApp)

Status: implemented and tested with fakes only. **Not verified against the live providers.**

## What it does
School leadership (Super Admin, Admin, Principal, Academic Supervisor) can tick SMS, Email and/or WhatsApp when sending a staff message.
The in-app message is always delivered first, exactly as before; the external deliveries are recorded in `staff_message_deliveries`
(already created by migration 0010, **no new migration**), one row per recipient and channel.

* A channel is offered only if its credentials exist in the host's environment (see `.env.example`). A school with none behaves exactly as before.
* Teachers and other roles cannot use external channels (403). Leadership only, because they cost money and leave the school.
* A recipient with no usable phone or email is recorded as a visible permanent failure, never skipped silently.
* Statuses: `QUEUED` -> `SENT` (accepted by the provider) or `FAILED`. Failure reasons start `RETRYABLE:` (network, timeout, HTTP 429/5xx) or `PERMANENT:` (bad number, rejected by provider).
  `DELIVERED` (handset receipt) is **not** produced: it needs a provider webhook, which is not built.
* "Send pending / retry failed" re-queues only `RETRYABLE` failures and sends anything still waiting. Permanent failures are never retried.
* Two simultaneous runs cannot send the same row (compare-and-set claim on `updated_at`). If a function dies between claim and result the row stays `QUEUED`
  and is sent later, so delivery is at-least-once in that rare case, never silently lost.
* Sends run in small parallel batches inside a 5 s budget with a 4 s per-call timeout; whatever does not fit stays `QUEUED` for "Send pending".
* Delivery history (names, channel, status, reason) is visible to the sender and to leadership. It never contains phone numbers or email addresses.
* API keys are scrubbed from every error text before it is stored or shown.

## Staff contact details
Admins add a phone and/or email with the new **Contact** button (teacher list and whole-school users list). They are stored on the user record,
are never sent to other staff (scoped state exposes only id, name, role, photo, signature of colleagues), and are not editable by the staff member
themselves (self-service is limited to name, password, photo and signature). Phone formats accepted: `08012345678`, `8012345678`, `+2348012345678`, `2348012345678`, or `+` followed by an international number.

## Providers
SMS and WhatsApp: Termii `POST {TERMII_BASE_URL}/api/sms/send` (`channel` `generic` or `whatsapp`). Email: Resend `POST https://api.resend.com/emails`.
These request shapes follow the providers' public documentation as understood when this was written. **Before relying on them, send one real test message per channel**
(a Neon branch or staging school is ideal) and check the delivery history. WhatsApp through Termii needs an approved sender; leave `TERMII_WHATSAPP_ENABLED` unset until it is.

## Not built
Guardian/parent SMS (fee reminders, absence alerts, result alerts), provider delivery-receipt webhooks, scheduled sending, per-message cost reporting.
`guardianPhone` already exists on students, so parent messaging can reuse this provider layer in a later slice.

## Tests
`tests/notify-providers.test.js` (28), `tests/staff-messages-delivery.test.js` (31, fake database + fake provider), `tests/staff-messages-ui.test.js` (13), `tests/staff-contact-ui.test.js` (16).
No live provider or PostgreSQL was contacted.
