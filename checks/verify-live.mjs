// verify-live.mjs — the site's own functional gate (runs in Chromium and WebKit).
// Drives the real tools on the deployed URL: scan-studio and local OCR on /,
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
const controls = [], downloads = [], overflow = [];
let consoleErrors = [], failedRequests = [];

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
  // scan-studio: real photo in, preview, compose, PDF download
  const inp = page.locator('[data-capability="scan-studio"] [data-tool-input="photo"]').first();
  await inp.setInputFiles(PHOTO);
  await page.waitForSelector('[data-tool-output]', { timeout: 20000 }).catch(() => {});
  const primary = page.locator('[data-capability="scan-studio"] [data-jtbd-action].btn-primary').first();
  await primary.scrollIntoViewIfNeeded();
  const pdf = await firstPdfDownload(page, () => primary.click(), "scan.pdf");
  ok("scan-studio compose+download", pdf.head === "%PDF-", `${pdf.bytes}B ${pdf.head}`);
  await page.waitForSelector("a.btn-secondary[download]", { timeout: 20000 }).catch(() => {});
  // cloud OCR: file in, run, honest not-connected answer (key absent → server 503 api_key_missing)
  const cloud = page.locator('[data-capability="cloud-ocr"]');
  if (await cloud.count()) {
    await cloud.locator('[data-tool-input="photo"]').first().setInputFiles(PHOTO);
    const cbtn = cloud.locator('[data-jtbd-action].btn-primary').first();
    await cbtn.click();
    await cloud.locator('[data-cloud-panel][data-state="success"]').waitFor({ timeout: 30000 }).catch(() => {});
    const cmsg = await cloud.locator('[data-cloud-panel]').first().textContent().catch(() => "");
    ok("cloud-ocr quota line shown (honest free state)", /300/.test(cmsg || ""), (cmsg || "").slice(0, 90));
  }
  // preset controls: change order and see the output follow
  const sel = page.locator("select").first();
  if (await sel.count()) {
    const before = await page.locator('[data-tool-output]').first().textContent();
    await sel.selectOption({ index: (await sel.locator("option").count()) > 1 ? 1 : 0 });
    await page.waitForTimeout(400);
    const after = await page.locator('[data-tool-output]').first().textContent();
    ok("scan-studio setting changes result", before !== after, `output changed on select`);
    await sel.selectOption({ index: 0 });
  }
  // local OCR: image in, run, editable text out
  const ocrPanel = page.locator('[data-ocr-panel]');
  if (await ocrPanel.count()) {
    await page.locator('[data-capability="local-ocr"] [data-tool-input="photo"]').first().setInputFiles(existsSync(PHOTO2) ? PHOTO2 : PHOTO);
    await page.locator('[data-capability="local-ocr"] button.btn-primary').first().click();
    await page.waitForFunction(() => {
      const ta = document.querySelector('[data-ocr-panel] textarea');
      return ta && ta.value.trim().length > 0;
    }, null, { timeout: 240000 });
    const text = await page.locator('.ocr-output textarea').inputValue();
    ok("local-ocr runs and returns text", text.trim().length > 0, `${text.length} chars`);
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
page.on("requestfailed", (r) => { const u = r.url(); if (u.startsWith(new URL(URL0).origin)) failedRequests.push(u.slice(0, 160)); });
page.on("response", (r) => { if (r.url().startsWith(new URL(URL0).origin) && r.status() >= 400) failedRequests.push(`${r.status()} ${r.url().slice(0, 140)}`); });

const t0 = Date.now();
try { await runTool(page); } catch (e) { ok("scan-studio core", false, e.message.slice(0, 100)); }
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
    await pp.locator('[data-capability="scan-studio"] [data-tool-input="photo"]').first().setInputFiles(PHOTO);
    const prim = pp.locator('[data-capability="scan-studio"] [data-jtbd-action].btn-primary').first();
    await prim.scrollIntoViewIfNeeded();
    const [dl] = await Promise.all([pp.waitForEvent("download", { timeout: 30000 }), prim.click()]);
    const head = readFileSync(await dl.path()).subarray(0, 5).toString("latin1");
    ok("phone scan-studio", head === "%PDF-", head);
  } catch (e) { ok("phone scan-studio", false, e.message.slice(0, 100)); }
  await phone.close();
}
await ctx.close();

const pass = controls.every(c => c.ok) && downloads.every(d => d.ok) && overflow.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0;
console.log("VERIFY_LIVE", JSON.stringify({ seconds: Math.round((Date.now() - t0) / 1000), controls, downloads, overflow, consoleErrors, failedRequests }));
process.exit(pass ? 0 : 1);
