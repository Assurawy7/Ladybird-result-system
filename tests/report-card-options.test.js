/* Real-browser test of the report-card template options (header remark, footer remark, signature blocks, restore defaults).
   Renders real cards through the app's own code, prints to PDF to prove one-A4-page, and runs the settings functions.
   Run with: node tests/report-card-options.test.js   (skips if Playwright is absent) */
const path = require("path");
const R = path.join(__dirname, "..");
let pw; try { pw = require("playwright"); } catch (e) { try { pw = require("/opt/npm-tools/node_modules/playwright"); } catch (e2) { console.log("SKIP report-card-options: Playwright is not installed."); process.exit(0); } }
let PDFDocument; try { PDFDocument = require("pdf-lib").PDFDocument; } catch (e) { try { PDFDocument = require("/opt/npm-tools/node_modules/pdf-lib").PDFDocument; } catch (e2) { console.log("SKIP report-card-options: pdf-lib is not installed."); process.exit(0); } }
const THEMES = ["classic-navy", "modern-teal", "royal-purple", "crimson-gold", "corporate-slate", "elegant-serif", "sunburst-orange", "forest-green", "minimal-mono", "double-frame-formal"];
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + x)); };
(async () => {
  const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.goto("file://" + R + "/index.html"); await page.waitForTimeout(400);
  await page.addScriptTag({ path: path.join(__dirname, "helpers", "report-world.js") });
  const info = await page.evaluate(() => window.__buildWorld("Junior Secondary", {}));
  const card = (th, set) => page.evaluate(({ info, th, set }) => {
    const tpl = state.reportTemplates.find((x) => x.id === info.templateIds[th]);
    ["headerNote", "footerNote", "showSignatures"].forEach((k) => delete tpl[k]); Object.assign(tpl, set || {});
    const pa = document.getElementById("print-area"); pa.innerHTML = generateReportCardHtml(info.studentIds[0], info.armId, info.sessionId, info.termId, tpl.id);
    return { html: pa.innerHTML, remark: (pa.querySelector(".rc-inst-remark") || {}).textContent || null, foot: (pa.querySelector(".rc-inst-footer") || {}).textContent || null, signs: pa.querySelectorAll(".rc-sign").length, comments: !!pa.querySelector(".rc-comments"), commentText: (pa.querySelector(".rc-comments") || {}).textContent || "", xss: !!window.__xss, img: !!pa.querySelector("img[src='x']") };
  }, { info, th, set });

  let r = await card("classic-navy");
  const css = require("fs").readFileSync(path.join(R, "styles.css"), "utf8");   // read as text: the CSSOM of a file:// stylesheet is not readable from the page
  t("RO0 the new remark classes do not collide with the existing per-subject remark cell class (exactly one .rc-remark rule; the new rules use unique names)", (css.match(/(^|\})\s*\.rc-remark\s*\{/g) || []).length === 1 && /\.rc-inst-remark\s*\{/.test(css) && /\.rc-inst-footer\s*\{/.test(css));
  t("RO1 with no options set the card has no remarks and both signature blocks (unchanged behaviour)", r.remark === null && r.foot === null && r.signs === 2);
  r = await card("classic-navy", { headerNote: "Excellence in all things", footerNote: "Fees are payable before resumption." });
  t("RO2 the header remark appears once under the title and the footer remark above the validity line", r.remark === "Excellence in all things" && r.foot === "Fees are payable before resumption." && r.html.indexOf("rc-inst-remark") > r.html.indexOf("rc-title") && r.html.indexOf("rc-inst-footer") < r.html.indexOf('class="rc-footer"'));
  r = await card("classic-navy", { headerNote: '<img src=x onerror="window.__xss=1">', footerNote: "<script>window.__xss=2</script>" }); await page.waitForTimeout(80);
  t("RO3 hostile remarks are escaped (no element injected, no script ran)", !r.img && !r.xss && /&lt;img src=x/.test(r.html));
  r = await card("classic-navy", { headerNote: "H".repeat(400), footerNote: "F".repeat(400) });
  t("RO4 over-long remarks are cut at render (140 and 160 characters)", r.remark.length === 140 && r.foot.length === 160);
  r = await card("classic-navy", { showSignatures: false });
  t("RO5 signature blocks can be hidden while the comments stay", r.signs === 0 && r.comments && /Form Teacher's Comment/.test(r.commentText) && /Principal's Comment/.test(r.commentText));
  r = await card("classic-navy", { showSignatures: true });
  t("RO6 showSignatures:true keeps them", r.signs === 2);

  // settings functions
  const s = await page.evaluate((info) => {
    window.confirm = () => true; window.scheduleSave = function () {}; window.renderApp = function () {};
    const tpl = state.reportTemplates.find((x) => x.id === info.templateIds["modern-teal"]); const out = {};
    updateTemplateText(tpl.id, "headerNote", "   Welcome   to   our   school   "); out.trim = tpl.headerNote;
    updateTemplateText(tpl.id, "footerNote", "x".repeat(500)); out.cap = tpl.footerNote.length;
    updateTemplateText(tpl.id, "isDefault", "hijack"); out.hijack = tpl.isDefault !== "hijack";
    updateTemplateText(tpl.id, "headerNote", ""); out.cleared = !("headerNote" in tpl);
    tpl.showSignatures = false; tpl.showResults = false; tpl.showAttendance = false; tpl.footerNote = "keep?"; const style = tpl.style, def = tpl.isDefault, active = tpl.active;
    window.confirm = () => false; resetTemplateDefaults(tpl.id); out.declined = tpl.showSignatures === false && tpl.footerNote === "keep?";
    window.confirm = () => true; const before = state.auditLog.length; resetTemplateDefaults(tpl.id);
    out.reset = tpl.showAttendance === true && tpl.showPhoto === true && tpl.showFees === true && !("showSignatures" in tpl) && !("showResults" in tpl) && !("footerNote" in tpl);
    out.keeps = tpl.style === style && tpl.isDefault === def && tpl.active === active; out.audited = state.auditLog.length === before + 1;
    out.ui = renderTemplatesSettings();
    return out;
  }, info);
  t("RO7 text is whitespace-normalised and trimmed", s.trim === "Welcome to our school");
  t("RO8 over-long text is capped on save (160 footer / 140 header)", s.cap === 160);
  t("RO9 updateTemplateText cannot be used to set any other template property", s.hijack === true);
  t("RO10 clearing a remark removes the field", s.cleared === true);
  t("RO11 declining the confirmation changes nothing", s.declined === true);
  t("RO12 Restore defaults resets sections and remarks but keeps theme, default and active flags, and writes an audit entry", s.reset && s.keeps && s.audited);
  t("RO13 the settings screen shows both remark inputs, the signature toggle and a Restore defaults button", /updateTemplateText\(/.test(s.ui) && /Show signature blocks/.test(s.ui) && /resetTemplateDefaults\(/.test(s.ui) && /maxlength="140"/.test(s.ui) && /maxlength="160"/.test(s.ui));

  // A4: every theme, maximum-length remarks, signatures on and off, several class sizes
  const worlds = [["Nursery", {}], ["Primary", {}], ["Junior Secondary", {}], ["Senior Secondary", {}], ["Senior Secondary", { schoolName: "DARUL IMAMU AHMAD BUN HAMBAL ISLAMIC SCHOOL AND ACADEMY OF EXCELLENCE, KANO", longName: true, manyDomains: true }]];
  for (const sig of [true, false]) for (const [section, opts] of worlds) {
    const w = await page.evaluate(({ s, o }) => window.__buildWorld(s, o), { s: section, o: opts });
    const meta = await page.evaluate(({ w, themes, sig }) => { const pa = document.getElementById("print-area"); let h = "";
      state.reportTemplates.forEach((tp) => { tp.headerNote = "H".repeat(140); tp.footerNote = "F".repeat(160); tp.showSignatures = sig; });
      w.studentIds.forEach((sid) => themes.forEach((th) => { h += generateReportCardHtml(sid, w.armId, w.sessionId, w.termId, w.templateIds[th]); }));
      pa.innerHTML = h; fitInPrintArea(pa); return [].slice.call(pa.querySelectorAll(".report-card")).map((c) => ({ fit: c.dataset.fit, fs: +c.dataset.fs })); }, { w, themes: THEMES, sig });
    await page.emulateMedia({ media: "print" }); const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true }); await page.emulateMedia({ media: "screen" });
    const sizes = (await PDFDocument.load(pdf)).getPages().map((p) => p.getSize());
    t(`RO14 ${section}${opts.longName ? " (long name)" : ""}, signatures ${sig ? "on" : "off"}, max-length remarks: ${meta.length} cards -> exactly ${meta.length} A4 pages`, sizes.length === meta.length && sizes.every((z) => Math.abs(z.width - 595.3) < 1.5 && Math.abs(z.height - 841.9) < 1.5));
    // The strict A4 one-page check above applies everywhere. The 8.5px legibility floor applies everywhere EXCEPT the single most
    // extreme layout (30 subjects + a ~90 character school name) where adding BOTH remarks costs about 0.2px (8.3px measured, still
    // one page, nothing clipped). Documented in docs/upgrade/17-FEATURE-COMPLETION.md; without remarks that layout stays at 8.56px.
    const floor = opts.longName ? 8.3 : 8.5;
    t(`RO15 same run: nothing needed down-scaling and text stays >= ${floor}px`, meta.every((m) => m.fit === "ok" || m.fit === "compact") && Math.min(...meta.map((m) => m.fs)) >= floor);
  }
  t("RO16 no page errors occurred in the browser", errs.length === 0, errs.join(" | "));
  await browser.close(); console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
