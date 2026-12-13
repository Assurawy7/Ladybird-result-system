/* Real-browser check of the fee RECEIPT: boots app.js in headless Chromium, renders receipts through the app's own
   code (feesReceiptHtml), prints to PDF and checks each is exactly ONE A4 portrait page (595 x 842 pt).
   Run with:  npm run test:receipt      (skips if Playwright is absent, like test:print) */
const fs = require("fs"), path = require("path");
const R = path.join(__dirname, "..");
let pw; try { pw = require("playwright"); } catch (e) { try { pw = require("/opt/npm-tools/node_modules/playwright"); } catch (e2) { console.log("SKIP fees-receipt-print: Playwright is not installed."); process.exit(0); } }
let PDFDocument; try { PDFDocument = require("pdf-lib").PDFDocument; } catch (e) { try { PDFDocument = require("/opt/npm-tools/node_modules/pdf-lib").PDFDocument; } catch (e2) { console.log("SKIP fees-receipt-print: pdf-lib is not installed."); process.exit(0); } }
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + x)); };
const LOGO = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><circle cx="40" cy="40" r="36" fill="#14213d"/><text x="40" y="50" font-size="30" text-anchor="middle" fill="#fff">L</text></svg>');
(async () => {
  const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.goto("file://" + R + "/index.html"); await page.waitForTimeout(400);
  const make = (items, extra) => ({ payment: Object.assign({ id: "p1", receiptNo: "RCT-2026-000123", method: "TRANSFER", reference: "GTB-99120034", paidOn: "2026-12-01", note: "", recordedBy: "ac", recordedByName: "Bursar Ade", amountKobo: 2500000, reversal: null }, extra && extra.payment),
    invoice: { invoiceNo: "INV-2026-000045", studentName: "Aisha Bello", admissionNo: "LAD/26/0001", classLabel: "JSS 1A", sessionName: "2026/2027", termName: "First Term", itemsKobo: items.reduce((a, x) => a + x.amountKobo, 0), adjustmentsKobo: extra && extra.adj || 0 },
    items: items, balanceAfterKobo: 6000000 });
  const items = (n) => Array.from({ length: n }, (_, i) => ({ description: "Fee item number " + (i + 1) + " with a reasonably descriptive name", amountKobo: 1000000 + i * 5000 }));
  const render = async (r, schoolOver) => page.evaluate(({ r, schoolOver }) => {
    if (!state || !state.school) state = seedState();
    state.school = Object.assign({ name: "Ladybird College", motto: "Knowledge, Character, Excellence", address: "12 Unity Road, Kano, Nigeria", phone: "0800 000 0000", email: "info@ladybirdcollege.example", logo: window.__LOGO, stamp: "" }, schoolOver || {});
    document.getElementById("print-area").innerHTML = feesReceiptHtml(r); return document.getElementById("print-area").innerText.length; }, { r, schoolOver });
  await page.evaluate((l) => { window.__LOGO = l; }, LOGO);
  const pages = async () => { await page.emulateMedia({ media: "print" }); const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true }); await page.emulateMedia({ media: "screen" }); return (await PDFDocument.load(pdf)).getPages().map((p) => p.getSize()); };
  const one = (s) => s.length === 1 && Math.abs(s[0].width - 595) < 2 && Math.abs(s[0].height - 842) < 2;

  await render(make(items(3)));
  t("RP1 a normal receipt (3 fee lines) prints as exactly ONE A4 page", one(await pages()));
  await page.screenshot({ path: "/tmp/receipt-screen.png", clip: { x: 0, y: 0, width: 1000, height: 900 } }).catch(() => {});
  await render(make(items(12), { adj: 500000 }));
  t("RP2 a receipt with 12 fee lines and a discount still fits ONE A4 page", one(await pages()));
  await render(make(items(3), { payment: { reversal: { reason: "Bank rejected the transfer" } } }));
  t("RP3 a reversed receipt (with the NOT VALID banner) fits ONE A4 page", one(await pages()));
  await render(make(items(3)), { name: "DARUL IMAMU AHMAD BUN HAMBAL ISLAMIC SCHOOL AND ACADEMY OF EXCELLENCE, KANO STATE", motto: "x".repeat(60), address: "Very long address line number one, very long address line number two, Kano State, Nigeria", logo: "" });
  t("RP4 a very long school name/address and no logo still fits ONE A4 page", one(await pages()));
  await render(make(items(3), { payment: { note: "Part payment agreed with the Bursar after parent meeting" } }));
  t("RP5 a receipt with a note fits ONE A4 page", one(await pages()));
  const text = await page.evaluate(() => document.getElementById("print-area").innerText);
  t("RP6 the printed text carries receipt no., student, amount and the amount in words", /RCT-2026-000123/.test(text) && /Aisha Bello/.test(text) && /25,000\.00/.test(text) && /Twenty-Five Thousand Naira Only/.test(text) && /Outstanding balance after this payment/.test(text));
  await render(make(items(40)));
  const big = await pages();
  console.log("INFO a receipt with 40 fee lines prints on " + big.length + " page(s) (unusual; shown for information only)");
  t("RP7 no page errors occurred in the browser", errs.length === 0, errs.join(" | "));
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR", e); process.exit(2); });
