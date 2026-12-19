# Feature completion round (after the Slice 5-8 integration)

Online payment was excluded by decision. Everything below was implemented and tested in this round; what was not built is listed at the end.

## Added
| Feature | Where | Tests |
|---|---|---|
| Outbound staff notifications (SMS / Email / WhatsApp), delivery history, retry | `_notify-providers.js`, `_staff-messages-service.js`, `35-staff-messages.js`, doc 16 | `notify-providers` 28, `staff-messages-delivery` 31, `staff-messages-ui` 13, `staff-contact-ui` 16 |
| Staff contact details (phone, email), admin-maintained | `22-settings-users-backup.js`, `09-teachers.js` | `staff-contact-ui` |
| **Printable invoice** (there was none; only receipts and reports) using the same school branding and Design Studio fee-document settings as receipts | `30-fees.js` `feesInvoiceHtml`, **Print invoice** button in the invoice dialog | `fees-invoice-print` 15, real Chromium (A4 page count, content, escaping, design settings) |
| Report-card template options: **header remark**, **footer remark**, **signature blocks on/off**, **Restore defaults** (per template, backwards compatible: unset = previous behaviour) | `13-reports.js`, `20-settings-domains-templates.js`, `styles.css` | `report-card-options` 35, real Chromium (content, escaping, caps, A4 across all 10 themes and 5 class layouts) |

## Found and fixed while doing it
* **State-save readiness probe could abort a save** (it ran inside the save transaction). Now probes on a pooled connection, tolerates errors, never caches a failure. Found because the Chromium suite, which I could finally run, failed `concurrency-browser` on the previously pushed code.
* A new CSS class I introduced (`.rc-remark`) **collided with the existing per-subject remark cell** and would have restyled every report card. Renamed (`rc-inst-remark`, `rc-inst-footer`) and guarded by a test.

## Known trade-offs
* Report-card remarks: in the single most extreme layout (30 subjects **and** a school name of about 90 characters), setting **both** remarks lowers the fitted text from 8.56px to about 8.3px. It still prints on exactly one A4 page with nothing clipped. Every other layout stays at or above the project's 8.5px floor. Remove a remark to restore 8.56px.
* Invoice and receipt share one design (accent colour, compact density, motto, contact). There is no separate invoice-only styling.
* External delivery: `SENT` means accepted by the provider, not read. See doc 16 for everything that is not verified against live providers.

## Not built
| Item | Why |
|---|---|
| Online payment verification | excluded by decision (also needs a DB constraint change on `payments.method`) |
| Custom CSS | optional in the spec and a security risk; the theme-token approach already covers colours, density and visibility safely |
| Drag-and-drop timetable editor | large interactive UI; needs real browser interaction testing beyond what was done here |
| Guardian/parent SMS (fee reminders, absence, results) | reuses the provider layer; needs the same live-provider confirmation first |
| Deployment dashboard with history | the Deploy health Action already writes a per-school status table; persistent history needs storage |
| Report-card typography/font controls | could push cards below the 8.5px legibility floor; themes already differ in typeface |

## Verification
Browser suites were run for real in headless Chromium this round: `print-a4` 13, `ai-comments-browser` 81, `concurrency-browser` 9, `mobile-data-browser` 11, `fees-receipt-print` 7, `portal-browser` 26, `offline-sync-browser` 13, plus the two new ones. PostgreSQL suites and live provider/deploy checks were not run.
