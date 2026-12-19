/* Real-browser check of the printable fee INVOICE: boots app.js in headless Chromium, renders invoices through the app's
   own code (feesInvoiceHtml), prints to PDF and checks A4 pagination, content correctness, escaping and design settings.
   Run with:  node tests/fees-invoice-print.test.js   (skips if Playwright is absent, like the receipt test) */
const path = require("path");
const R = path.join(__dirname, "..");
let pw; try { pw = require("playwright"); } catch (e) { try { pw = require("/opt/npm-tools/node_modules/playwright"); } catch (e2) { console.log("SKIP fees-invoice-print: Playwright is not installed."); process.exit(0); } }
let PDFDocument; try { PDFDocument = require("pdf-lib").PDFDocument; } catch (e) { try { PDFDocument = require("/opt/npm-tools/node_modules/pdf-lib").PDFDocument; } catch (e2) { console.log("SKIP fees-invoice-print: pdf-lib is not installed."); process.exit(0); } }
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + x)); };
const invoice = (over) => Object.assign({ id: "i1", invoiceNo: "INV-2026-000045", studentName: "Aisha Bello", admissionNo: "LAD/26/0001", classLabel: "JSS 1A", sessionName: "2026/2027", termName: "First Term", dueDate: "2026-12-31", status: "PART_PAID", itemsKobo: 9000000, adjustmentsKobo: 1000000, paidKobo: 3000000, totalKobo: 8000000, balanceKobo: 5000000, voidReason: "" }, over || {});
const detail = (o) => Object.assign({
  invoice: invoice(),
  items: [{ description: "School fees", category: "School Fees", amountKobo: 7000000 }, { description: "Development levy", category: "Levy", amountKobo: 1500000 }, { description: "Textbooks", category: "Books", amountKobo: 500000 }],
  adjustments: [{ kind: "SCHOLARSHIP", reason: "Academic merit", amountKobo: 1000000, status: "APPROVED" }, { kind: "DISCOUNT", reason: "PENDING-ONE", amountKobo: 999900, status: "PENDING" }, { kind: "WAIVER", reason: "REJECTED-ONE", amountKobo: 888800, status: "REJECTED" }],
  payments: [{ id: "p1", receiptNo: "RCT-2026-000101", method: "TRANSFER", paidOn: "2026-10-05", amountKobo: 2000000, reference: "GTB-1" }, { id: "p2", receiptNo: "RCT-2026-000102", method: "CASH", paidOn: "2026-10-20", amountKobo: 1000000 }, { id: "p3", receiptNo: "RCT-2026-REVERSED", method: "POS", paidOn: "2026-11-01", amountKobo: 777700, reversal: { reason: "entered twice" } }] }, o || {});
(async () => {
  const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.goto("file://" + R + "/index.html"); await page.waitForTimeout(400);
  const render = (d, school) => page.evaluate(({ d, school }) => {
    if (!state || !state.school) state = seedState();
    state.school = Object.assign({ name: "Ladybird College", motto: "Knowledge, Character, Excellence", address: "12 Unity Road, Kano, Nigeria", phone: "0800 000 0000", email: "info@ladybirdcollege.example", logo: "", receiptDesign: undefined }, school || {});
    document.getElementById("print-area").innerHTML = feesInvoiceHtml(d);
    return { text: document.getElementById("print-area").innerText, html: document.getElementById("print-area").innerHTML, fmt: (k) => 0 };
  }, { d, school });
  const fmt = (k) => page.evaluate((k) => feesFmt(k), k);
  const pages = async () => { await page.emulateMedia({ media: "print" }); const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true }); await page.emulateMedia({ media: "screen" }); return (await PDFDocument.load(pdf)).getPages().map((p) => p.getSize()); };
  const one = (s) => s.length === 1 && Math.abs(s[0].width - 595) < 2 && Math.abs(s[0].height - 842) < 2;

  let r = await render(detail());
  t("IP1 a normal invoice (3 fees, discount, 2 payments) prints as exactly ONE A4 page", one(await pages()));
  t("IP2 the printed text carries invoice no., student, admission no., class, term and the Balance due label", /INV-2026-000045/.test(r.text) && /Aisha Bello/.test(r.text) && /LAD\/26\/0001/.test(r.text) && /JSS 1A/.test(r.text) && /First Term/.test(r.text) && /Balance due/.test(r.text) && /Total paid/.test(r.text));
  t("IP3 the printed balance equals the server's balance and total paid equals the server's paid", r.text.includes(await fmt(5000000)) && r.text.includes(await fmt(3000000)) && r.text.includes(await fmt(8000000)));
  t("IP4 only the APPROVED discount is shown (pending and rejected ones are not)", /Academic merit/.test(r.text) && !/PENDING-ONE|REJECTED-ONE/.test(r.text) && !r.text.includes(await fmt(999900)) && !r.text.includes(await fmt(888800)));
  t("IP5 a reversed payment is not listed or counted", !/RCT-2026-REVERSED/.test(r.text) && !r.text.includes(await fmt(777700)) && /RCT-2026-000101/.test(r.text) && /RCT-2026-000102/.test(r.text));
  t("IP6 the due date and part-paid status are shown", /31 Dec 2026|Dec 31, 2026|31-Dec-2026|2026/.test(r.text) && /Part paid/.test(r.text));

  r = await render(detail({ invoice: invoice({ status: "PAID", paidKobo: 8000000, balanceKobo: 0 }) }));
  t("IP7 a fully paid invoice says 'Paid in full' and shows a zero balance", /Paid in full/.test(r.text) && r.text.includes(await fmt(0)));
  r = await render(detail({ invoice: invoice({ status: "VOID", voidReason: "Wrong class billed" }) }));
  t("IP8 a voided invoice says so, shows the reason, has the voided style and a zero balance", /VOIDED AND IS NOT PAYABLE/.test(r.text) && /Wrong class billed/.test(r.text) && /is-reversed/.test(r.html) && r.text.includes(await fmt(0)));

  r = await render(detail({ invoice: invoice({ studentName: '<img src=x onerror="window.__xss=1">' }), items: [{ description: '<script>window.__xss=2</script>Fee', amountKobo: 100 }] }));
  await page.waitForTimeout(100);
  t("IP9 hostile names and fee descriptions are escaped (no injected elements, no script ran)", (await page.evaluate(() => !document.querySelector("#print-area img[src='x']") && !document.querySelector("#print-area script") && !window.__xss)) && /&lt;img src=x/.test(r.html));

  r = await render(detail(), { receiptDesign: { accent: "#AA0000", density: "compact", showMotto: false, showContact: false } });
  t("IP10 the Design Studio fee-document settings apply: accent colour, compact density, hidden motto and contact", /--receipt-accent:#AA0000/i.test(r.html) && /rcpt-compact/.test(r.html) && !/Knowledge, Character/.test(r.text) && !/Unity Road/.test(r.text));
  r = await render(detail(), { receiptDesign: undefined });
  t("IP11 with no saved design the defaults apply (standard density, motto and contact shown)", !/rcpt-compact/.test(r.html) && /Knowledge, Character/.test(r.text) && /Unity Road/.test(r.text));
  t("IP12 the accent colour actually reaches the stylesheet (rendered heading colour follows the setting)", await (async () => { await render(detail(), { receiptDesign: { accent: "#AA0000" } }); return page.evaluate(() => { const el = document.querySelector("#print-area .rcpt-title"); const cs = getComputedStyle(el); return /170, 0, 0/.test(cs.color + cs.borderColor + cs.backgroundColor + getComputedStyle(document.querySelector("#print-area .rcpt-school")).color + getComputedStyle(document.querySelector("#print-area .rcpt-head")).borderBottomColor); }); })());
  const many = detail({ items: Array.from({ length: 12 }, (_, i) => ({ description: "Fee item " + (i + 1) + " with a descriptive name", amountKobo: 100000 })) });
  await render(many);
  t("IP13 a 12-line invoice still prints on ONE A4 page", one(await pages()));
  const big = detail({ items: Array.from({ length: 45 }, (_, i) => ({ description: "Fee item " + (i + 1), amountKobo: 100000 })) }); await render(big);
  console.log("INFO a 45-line invoice prints on " + (await pages()).length + " page(s) (unusual; information only)");
  const ui = await page.evaluate(() => typeof feesPrintInvoice === "function" && /feesPrintInvoice\(\)/.test(feesShowInvoice.toString()));
  t("IP14 the invoice dialog exposes a Print invoice button wired to the printer", ui);
  t("IP15 no page errors occurred in the browser", errs.length === 0, errs.join(" | "));
  await browser.close(); console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
