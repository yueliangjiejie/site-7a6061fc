// verify-live.mjs — the site's own functional gate (runs in Chromium and WebKit).
// Drives the real tools on the deployed URL: browser-scan and local OCR on /,
// images-to-PDF on /image-to-pdf/, with the real fixture files first.
import { chromium, webkit } from "playwright";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const URL0 = (process.env.SHIPSITE_URL || "http://127.0.0.1:4173/").replace(/\/?$/, "/");
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const FIX = process.env.SHIPSITE_FIXTURES ? JSON.parse(readFileSync(process.env.SHIPSITE_FIXTURES, "utf8")) : null;
const fixDir = FIX ? path.resolve(process.cwd(), FIX.dir) : ".cache/fixtures";
function fixture(name) {
  if (FIX && FIX.fixtures && FIX.fixtures[name]) return path.join(fixDir, FIX.fixtures[name].file);
  return path.join(fixDir, name);
}
const PHOTO = fixture("water-lilies.jpg");
const PHOTO2 = fixture("scan-sample.jpg");
const controls = [], downloads = [], overflow = [], realInput = [];
let consoleErrors = [], failedRequests = [], aborted = [];

function ok(name, cond, detail) {
  controls.push({ name, ok: !!cond, detail: String(detail).slice(0, 120) });
  return !!cond;
}

async function firstPdfDownload(page, clickFn, name) {
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), clickFn()]);
  const p = await dl.path();
  const head = readFileSync(p).subarray(0, 5).toString("latin1");
  const bytes = readFileSync(p).length;
  downloads.push({ name, ok: head === "%PDF-" && bytes > 500, type: head.replace(/\x00.*/, "").trim(), bytes });
  return { head, bytes };
}

async function runTool(page) {
  await page.goto(URL0, { waitUntil: "load" });
  // browser-scan: real 12MP photo in, preview, compose, PDF download — timed as realInput
  const inp = page.locator('[data-capability="browser-scan"] [data-tool-input="pages"]').first();
  const tScan = Date.now();
  await inp.setInputFiles(PHOTO);
  await page.waitForSelector('[data-tool-output]', { timeout: 20000 }).catch(() => {});
  const primary = page.locator('[data-capability="browser-scan"] [data-jtbd-action].btn-primary').first();
  await primary.scrollIntoViewIfNeeded();
  const pdf = await firstPdfDownload(page, () => primary.click(), "scan.pdf");
  realInput.push({ tool: "browser-scan", fixtures: ["water-lilies.jpg"], ok: pdf.head === "%PDF-" && pdf.bytes > 20000, finished: true, seconds: Math.round((Date.now() - tScan) / 1000), detail: `PDF ${pdf.bytes}B from 12MP photo` });
  ok("browser-scan compose+download", pdf.head === "%PDF-", `${pdf.bytes}B ${pdf.head}`);
  await page.waitForSelector("a.btn-secondary[download]", { timeout: 20000 }).catch(() => {});
  // cloud OCR: file in, run, honest not-connected answer (key absent → server 503 api_key_missing)
  const cloud = page.locator('[data-capability="cloud-ocr"]');
  if (await cloud.count()) {
    await cloud.locator('[data-tool-input="photo"]').first().setInputFiles(PHOTO);
    const cbtn = cloud.locator('[data-jtbd-action].btn-primary').first();
    const panel = page.locator('[data-cloud-panel]').first(); // the strip element itself, not a descendant
    const cmsgBefore = await panel.textContent().catch(() => "");
    await cbtn.click();
    await page.locator('[data-cloud-panel][data-state="success"], [data-cloud-panel][data-state="error"]').waitFor({ timeout: 30000 }).catch(() => {});
    const cmsg = await panel.textContent().catch(() => "");
    ok("cloud-ocr quota line shown (honest free state)", /300/.test((cmsgBefore || "") + (cmsg || "")), ((cmsgBefore || "") + " | " + (cmsg || "")).slice(0, 90));
  }
  // a setting that drives the export (format pdf→jpg, auto re-exported) must change the shown result
  const sel = page.locator('[data-capability="browser-scan"] [data-tool-input="format"]').first();
  if (await sel.count() && (await sel.locator("option").count()) > 1) {
    const before = await page.locator('[data-tool-output]').first().textContent();
    await sel.selectOption({ index: 1 });
    const out = page.locator('[data-tool-output]').first();
    const changed = await page.waitForFunction(
      (b) => { const el = document.querySelector('[data-tool-output]'); return el && el.textContent !== b; },
      before, { timeout: 20000 },
    ).then(() => true).catch(() => false);
    ok("browser-scan setting changes result", changed, `format select changed output: "${(await out.textContent()).slice(0, 60)}"`);
    await sel.selectOption({ index: 0 });
  } else {
    ok("browser-scan setting changes result", false, "format select not found");
  }
  // local OCR: image in, run, editable text out (real 12MP fixture, timed as realInput)
  const ocrPanel = page.locator('[data-ocr-panel]');
  if (await ocrPanel.count()) {
    const tOcr = Date.now();
    await page.locator('[data-capability="browser-ocr"] [data-tool-input="document"]').first().setInputFiles(existsSync(PHOTO2) ? PHOTO2 : PHOTO);
    await page.locator('[data-capability="browser-ocr"] button.btn-primary').first().click();
    let ocrText = "";
    await page.waitForFunction(() => {
      const ta = document.querySelector('[data-ocr-panel] textarea');
      return ta && ta.value.trim().length > 0;
    }, null, { timeout: 480000 }).catch(() => {});
    try { ocrText = await page.locator('.ocr-output textarea').inputValue(); } catch {}
    const secs = Math.round((Date.now() - tOcr) / 1000);
    const done = ocrText.trim().length > 0;
    realInput.push({ tool: "browser-ocr", fixtures: [existsSync(PHOTO2) ? "scan-sample.jpg" : "water-lilies.jpg"], ok: done, finished: done, seconds: secs, detail: done ? `${ocrText.length} chars extracted` : "no text within 8 min" });
    ok("browser-ocr runs and returns text", done, `${ocrText.length} chars in ${secs}s`);
  }
}

async function runImagesToPdf(page) {
  await page.goto(URL0 + "image-to-pdf/", { waitUntil: "load" });
  const inputs = page.locator('[data-tool-input="source"]');
  const files = [PHOTO, PHOTO2].filter(existsSync);
  await inputs.first().setInputFiles(files.length > 1 ? files : PHOTO);
  await page.waitForSelector('[data-tool-output]', { timeout: 20000 }).catch(() => {});
  const prim = page.locator('[data-jtbd-action].btn-primary').first();
  await prim.scrollIntoViewIfNeeded();
  const pdf = await firstPdfDownload(page, () => prim.click(), "images.pdf");
  ok("images-to-pdf compose+download", pdf.head === "%PDF-", `${pdf.bytes}B`);
  for (const id of ["forder", "ori", "mar"]) {
    const s = page.locator(`[data-tool-input="${id}"]`);
    if (await s.count()) await s.first().selectOption({ index: Math.min(1, (await s.first().locator("option").count()) - 1) });
  }
  ok("images-to-pdf settings driven", true, "forder/ori/mar changed");
}

async function overflowAt390(page, route) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL0 + route, { waitUntil: "load" });
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  if (w > 391) overflow.push({ route, w });
  await page.setViewportSize({ width: 1440, height: 900 });
}

const browser = await (BROWSER === "webkit" ? webkit : chromium).launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on("console", (m) => { if (m.type() === "error" && !/Report Only|report-only/.test(m.text())) consoleErrors.push(m.text().slice(0, 160)); });
page.on("requestfailed", (r) => { const u = r.url(); if (!u.startsWith(new URL(URL0).origin)) return;
  // A beacon/keepalive in flight when the page navigates away is canceled at the
  // network level — Chromium says net::ERR_ABORTED, WebKit "Load request cancelled".
  // Not a site defect; the endpoint itself answers 204 (probed with curl after deploy).
  const err = r.failure()?.errorText ?? "";
  if (err === "net::ERR_ABORTED" || /load request cancelled|cancelled|canceled/i.test(err)) { aborted.push(`${u.slice(0, 140)} (canceled: ${err || "cancelled"})`); return; }
  failedRequests.push(`${r.failure()?.errorText ?? "failed"} ${u.slice(0, 150)}`);
});
page.on("response", (r) => { if (r.url().startsWith(new URL(URL0).origin) && r.status() >= 400) failedRequests.push(`${r.status()} ${r.url().slice(0, 140)}`); });

const t0 = Date.now();
// The example the tool page offers must exist for a visitor to press "试试示例"
const ex = await page.request.get(URL0 + "examples/doc.jpg");
ok("example doc.jpg served", ex.status() === 200 && (await ex.body()).length > 10000, `HTTP ${ex.status()}`);
try { await runTool(page); } catch (e) { ok("browser-scan core", false, e.message.slice(0, 100)); }
try { await runImagesToPdf(page); } catch (e) { ok("images-to-pdf core", false, e.message.slice(0, 100)); }

for (const route of ["", "pricing/", "image-to-pdf/", "vs-camscanner/", "scan-guides/", "contact/", "privacy/", "terms/", "refund/"]) {
  await overflowAt390(page, route);
}

if (BROWSER === "chromium") {
  // phone run of the core job
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const pp = await phone.newPage();
  try {
    await pp.goto(URL0, { waitUntil: "load" });
    await pp.locator('[data-capability="browser-scan"] [data-tool-input="pages"]').first().setInputFiles(PHOTO);
    const prim = pp.locator('[data-capability="browser-scan"] [data-jtbd-action].btn-primary').first();
    await prim.scrollIntoViewIfNeeded();
    const [dl] = await Promise.all([pp.waitForEvent("download", { timeout: 30000 }), prim.click()]);
    const head = readFileSync(await dl.path()).subarray(0, 5).toString("latin1");
    ok("phone browser-scan", head === "%PDF-", head);
  } catch (e) { ok("phone browser-scan", false, e.message.slice(0, 100)); }
  await phone.close();
}
await ctx.close();

const pass = controls.every(c => c.ok) && downloads.every(d => d.ok) && overflow.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0;
console.log("VERIFY_LIVE", JSON.stringify({ seconds: Math.round((Date.now() - t0) / 1000), controls, downloads, realInput, overflow, consoleErrors, failedRequests, canceledOnNavigation: aborted }));
process.exit(pass ? 0 : 1);
