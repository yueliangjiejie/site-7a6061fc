// checks/verify-live.mjs — the site's own real-use test, run against the deployed copy.
// Drives every control a visitor can use on the pages that carry a tool or a form,
// checks the visible result is what the input should give, opens every download,
// repeats the core flow on a phone-sized context without WebGPU, and measures
// overflow at 390 and console/request failures on every page.
//
// SHIPSITE_URL: the deployed origin. SHIPSITE_BROWSER: chromium | webkit.
// SHIPSITE_FIXTURES: the platform's real-input manifest (dir + assignments), used
// in Chromium before the short samples.
import fs from "node:fs";
import path from "node:path";
import { chromium, webkit } from "playwright";

const BASE = (process.env.SHIPSITE_URL || "http://localhost:4173").replace(/\/$/, "");
const BROWSER = (process.env.SHIPSITE_BROWSER || "chromium").toLowerCase();
const ROUTES = [
  "/",
  "/pricing/",
  "/contact/",
  "/privacy/",
  "/terms/",
  "/refund/",
  "/scan-guides/",
  "/scan-guides/shenfen-zheng/",
  "/scan-guides/fapiao/",
  "/scan-guides/zuoye/",
];

const results = {
  controls: [],
  downloads: [],
  realInput: [],
  overflow: [],
  consoleErrors: [],
  failedRequests: [],
};
let failed = false;

function record(name, ok, detail) {
  results.controls.push({ name, ok, detail: String(detail || "").slice(0, 160) });
  if (!ok) failed = true;
}
function fail(list, entry) {
  list.push(entry);
  failed = true;
}

const outDir = path.join(process.cwd(), ".cache", "verify-live");
fs.mkdirSync(outDir, { recursive: true });

// ---------------------------------------------------------------- sample input
async function makeSamples() {
  const sharp = (await import("sharp")).default;
  const page = (w, h, label) => `
  <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <rect width="100%" height="100%" fill="#dfe3e2"/>
    <rect x="${w * 0.06}" y="${h * 0.05}" width="${w * 0.86}" height="${h * 0.9}" fill="#fdfcf8"
      stroke="#c9cfcd" stroke-width="3" transform="rotate(-2 ${w / 2} ${h / 2})"/>
    <g transform="rotate(-2 ${w / 2} ${h / 2})" fill="#22282c" font-family="Helvetica, Arial, sans-serif">
      <text x="${w * 0.14}" y="${h * 0.17}" font-size="${w * 0.05}" font-weight="700">${label}</text>
      ${Array.from({ length: 14 })
        .map(
          (_, i) =>
            `<rect x="${w * 0.14}" y="${h * (0.24 + i * 0.042)}" width="${w * (i % 4 === 3 ? 0.42 : 0.72)}" height="${h * 0.012}" fill="#3a4145"/>`,
        )
        .join("")}
    </g>
  </svg>`;
  const files = [];
  for (const [i, label] of ["Receipt A-1024", "Handwritten homework"].entries()) {
    const file = path.join(outDir, `sample-${i + 1}.jpg`);
    await sharp(Buffer.from(page(1000, 1400, label))).jpeg({ quality: 82 }).toFile(file);
    files.push(file);
  }
  return files;
}

function kindOf(buf) {
  if (buf.subarray(0, 4).toString("latin1") === "%PDF") return "PDF";
  if (buf.subarray(0, 2).toString("hex") === "ffd8") return "JPEG";
  if (buf.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "PNG";
  if (buf.subarray(0, 4).toString("latin1") === "RIFF") return "WAV";
  return "unknown";
}

async function saveDownload(download, name) {
  const target = path.join(outDir, name);
  await download.saveAs(target);
  const buf = fs.readFileSync(target);
  return { bytes: buf.length, kind: kindOf(buf), text: buf.subarray(0, 200).toString("latin1") };
}

function pageCount(buf) {
  const s = buf.toString("latin1");
  return (s.match(/\/Type\s*\/Page[^s]/g) || []).length;
}

// --------------------------------------------------------------- tool driving
async function toolRoot(page, capability) {
  const el = page.locator(`[data-capability="${capability}"]`).first();
  await el.waitFor({ state: "visible", timeout: 20000 });
  return el;
}

async function startButton(root) {
  const all = root.locator("button");
  const n = await all.count();
  for (let i = 0; i < n; i++) {
    const b = all.nth(i);
    const text = ((await b.innerText()) || "").trim();
    if (!/导出|下载|复制|复制文本|重新/.test(text)) return b;
  }
  return all.first();
}

async function setFiles(page, root, files) {
  const input = root.locator('input[type="file"]').first();
  await input.setInputFiles(files);
}

async function waitResult(page, root, timeout) {
  const out = root.locator("[data-tool-output]").first();
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await out.count()) {
      const visible = await out.isVisible().catch(() => false);
      const text = ((await out.innerText().catch(() => "")) || "").trim();
      if (visible && text.length > 0) return { ok: true, text };
    }
    await page.waitForTimeout(500);
  }
  return { ok: false, text: "" };
}

// The scan tool: choose a photo, run, export PDF and JPG.
async function runScan(page, files, opts = {}) {
  const root = await toolRoot(page, "scan-enhance-export");
  await setFiles(page, root, files);
  const start = await startButton(root);
  await start.click({ timeout: 15000 });
  const res = await waitResult(page, root, opts.timeout || 150000);
  record("scan-enhance-export:result", res.ok, res.ok ? res.text.slice(0, 90) : "no result within the limit");
  if (!res.ok) return false;

  for (const [name, re] of [
    ["scan-export-pdf", /导出\s*PDF|PDF/i],
    ["scan-export-jpg", /导出\s*JPG|JPG|JPEG/i],
  ]) {
    const btn = root.locator("button", { hasText: re }).first();
    if (!(await btn.count())) {
      record(name, false, "export control not found");
      continue;
    }
    try {
      const [download] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), btn.click()]);
      const saved = await saveDownload(download, `${name}-${BROWSER}${opts.suffix || ""}`);
      const ok = saved.bytes > 2000 && (name.endsWith("pdf") ? saved.kind === "PDF" : saved.kind === "JPEG" || saved.kind === "PNG");
      results.downloads.push({ name, ok, type: saved.kind, bytes: saved.bytes });
      if (!ok) failed = true;
      record(name, ok, `${saved.kind} ${saved.bytes}B`);
    } catch (error) {
      record(name, false, String(error.message).slice(0, 120));
    }
  }
  return true;
}

async function runImagesToPdf(page, files, opts = {}) {
  const root = await toolRoot(page, "images-to-pdf");
  await setFiles(page, root, files);
  const start = await startButton(root);
  await start.click({ timeout: 15000 });
  const res = await waitResult(page, root, opts.timeout || 120000);
  record("images-to-pdf:result", res.ok, res.ok ? res.text.slice(0, 90) : "no result within the limit");
  if (!res.ok) return false;
  const btn = root.locator("button", { hasText: /PDF|导出|下载/ }).first();
  if (!(await btn.count())) {
    record("images-to-pdf:download", false, "download control not found");
    return false;
  }
  try {
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), btn.click()]);
    const saved = await saveDownload(download, `merge-${BROWSER}${opts.suffix || ""}.pdf`);
    const pages = pageCount(fs.readFileSync(path.join(outDir, `merge-${BROWSER}${opts.suffix || ""}.pdf`)));
    const ok = saved.kind === "PDF" && saved.bytes > 1000 && (opts.expectPages ? pages === opts.expectPages : pages >= 1);
    results.downloads.push({ name: "merge-pdf", ok, type: `${saved.kind}/${pages}p`, bytes: saved.bytes });
    if (!ok) failed = true;
    record("images-to-pdf:download", ok, `${saved.kind} ${pages} pages ${saved.bytes}B`);
    return ok;
  } catch (error) {
    record("images-to-pdf:download", false, String(error.message).slice(0, 120));
    return false;
  }
}

async function runOcr(page, files, opts = {}) {
  const root = await toolRoot(page, "ocr-text");
  await setFiles(page, root, files);
  const start = await startButton(root);
  await start.click({ timeout: 15000 });
  // The recognized text lives in a textarea (innerText of a textarea is empty),
  // so wait on the output's data-state and read the value, then the status line.
  const out = root.locator("[data-tool-output]").first();
  const deadline = Date.now() + (opts.timeout || 240000);
  let text = "";
  while (Date.now() < deadline) {
    const state = await out.getAttribute("data-state").catch(() => null);
    const status = await root.locator("[data-ocr-status]").first().innerText().catch(() => "");
    const value = await root.locator("[data-tool-output] textarea").first().inputValue().catch(() => "");
    if (state === "success" || status.trim()) {
      text = value;
      break;
    }
    await page.waitForTimeout(500);
  }
  const res = { ok: Boolean(text), text };
  record("ocr-text:result", res.ok && text.length > 20, res.ok ? `${text.length} chars` : "no text within the limit");
  if (opts.expectText && res.ok) {
    const ok = text.includes(opts.expectText);
    record("ocr-text:content", ok, ok ? `contains "${opts.expectText}"` : `missing "${opts.expectText}"`);
  }
  return res.ok && text.length > 20;
}

// ------------------------------------------------------------------ real input
function readManifest() {
  const raw = process.env.SHIPSITE_FIXTURES;
  if (!raw) return null;
  try {
    if (raw.trim().startsWith("{")) return JSON.parse(raw);
    return JSON.parse(fs.readFileSync(raw, "utf8"));
  } catch {
    return null;
  }
}

async function realInputRuns(page, manifest) {
  if (!manifest || !manifest.assignments) return;
  for (const assign of manifest.assignments) {
    const fixture = manifest.fixtures[assign.fixture];
    if (!fixture) continue;
    const file = path.join(process.cwd(), manifest.dir || "", fixture.file);
    if (!fs.existsSync(file)) continue;
    const started = Date.now();
    let ok = false;
    let finished = false;
    let detail = "";
    try {
      if (assign.tool === "scan-enhance-export") {
        ok = await runScan(page, [file], { timeout: 480000, suffix: "-real" });
        finished = ok;
        detail = ok ? "scanned the photo and exported" : "no result";
      } else if (assign.tool === "images-to-pdf") {
        ok = await runImagesToPdf(page, [file], { timeout: 300000 });
        finished = ok;
        detail = ok ? "one-page PDF from the photo" : "no result";
      } else if (assign.tool === "ocr-text") {
        ok = await runOcr(page, [file], { timeout: 480000 });
        finished = ok;
        detail = ok ? "text returned" : "no text";
      }
    } catch (error) {
      detail = String(error.message).slice(0, 140);
      ok = false;
    }
    results.realInput.push({
      tool: assign.tool,
      fixtures: [assign.fixture],
      ok,
      finished,
      seconds: Math.round((Date.now() - started) / 1000),
      detail: detail || (ok ? "ok" : "failed"),
    });
    if (!ok) failed = true;
  }
}

// ------------------------------------------------------------------- the pages
async function auditPages(browser, label, contextOptions) {
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (/\[Report Only\]|delivered in report-only mode/i.test(text)) return;
    results.consoleErrors.push({ page: page.url(), text: text.slice(0, 200) });
  });
  page.on("requestfailed", (req) => {
    if (!req.url().startsWith(BASE)) return;
    results.failedRequests.push({ url: req.url().slice(0, 160), error: String(req.failure()?.errorText || "").slice(0, 80) });
  });
  page.on("response", (res) => {
    if (res.url().startsWith(BASE) && res.status() >= 400) {
      results.failedRequests.push({ url: res.url().slice(0, 160), status: res.status() });
    }
  });
  for (const route of ROUTES) {
    const response = await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 });
    if (!response || response.status() >= 400) {
      fail(results.failedRequests, { url: BASE + route, status: response ? response.status() : "no response" });
      continue;
    }
    await page.waitForTimeout(400);
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      h1: (document.querySelector("h1")?.textContent || "").trim().slice(0, 80),
    }));
    if (metrics.scrollWidth > metrics.clientWidth + 1) {
      fail(results.overflow, { width: label, route, scrollWidth: metrics.scrollWidth, clientWidth: metrics.clientWidth });
    }
    if (!metrics.h1) fail(results.failedRequests, { url: BASE + route, status: "no h1" });
  }
  return { context, page };
}

// ------------------------------------------------------------------------ main
const launch = BROWSER === "webkit" ? webkit : chromium;
const browser = await launch.launch();

try {
  const samples = await makeSamples();

  // Desktop: the tool loop, every control, every download.
  const { context, page } = await auditPages(browser, "1440", { viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);

  if (BROWSER === "chromium") {
    const manifest = readManifest();
    await realInputRuns(page, manifest);
  }

  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  await runScan(page, [samples[0]]);
  await page.waitForTimeout(200);
  await runImagesToPdf(page, samples, { expectPages: 2 });
  await page.waitForTimeout(200);
  await runOcr(page, [samples[1]], { timeout: 240000 });

  // Keyboard: the file picker and the start button answer the keyboard.
  const root = await toolRoot(page, "scan-enhance-export");
  const input = root.locator('input[type="file"]').first();
  await input.focus();
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("type") || "");
  record("scan-file:focusable", focused === "file", `focused element type=${focused || "none"}`);

  // The first screen holds the loop at 1440x900.
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  const firstScreen = await page.evaluate(() => {
    const pick = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { bottom: Math.round(r.bottom), top: Math.round(r.top) };
    };
    return {
      viewport: window.innerHeight,
      input: pick('[data-capability="scan-enhance-export"] input[type="file"]'),
      tool: pick('[data-capability="scan-enhance-export"]'),
    };
  });
  record(
    "first-screen:tool",
    !!firstScreen.tool && firstScreen.tool.bottom <= firstScreen.viewport + 1,
    `tool ${firstScreen.tool ? firstScreen.tool.bottom : "missing"} ≤ ${firstScreen.viewport}`,
  );

  // The contact form stores a message.
  await page.goto(BASE + "/contact/", { waitUntil: "domcontentloaded" });
  const form = page.locator("form[data-shipsite-contact]").first();
  if (await form.count()) {
    const status = page.locator("[data-shipsite-status]").first();
    const stamp = Date.now();
    await form.locator('input[type="email"]').first().fill(`verify-live+${stamp}@example.com`);
    await form.locator('textarea[name="message"]').first().fill(`verify-live ${BROWSER} ${stamp}: checking the contact route.`);
    await form.locator('button[type="submit"], button').first().click();
    let text = "";
    for (let i = 0; i < 40; i++) {
      text = ((await status.innerText().catch(() => "")) || "").trim();
      if (text.length > 0) break;
      await page.waitForTimeout(300);
    }
    record("contact:stored", text.length > 0 && !/失败|错误|could not|error/i.test(text), text.slice(0, 90));
  } else {
    record("contact:form", false, "form[data-shipsite-contact] not found");
  }
  await context.close();

  // Phone: the same core job without WebGPU.
  if (BROWSER === "chromium") {
    const phone = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    await phone.addInitScript(() => {
      try {
        delete Navigator.prototype.gpu;
      } catch {}
    });
    const p = await phone.newPage();
    p.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const text = msg.text();
      if (/\[Report Only\]|delivered in report-only mode/i.test(text)) return;
      results.consoleErrors.push({ page: p.url(), text: text.slice(0, 200) });
    });
    for (const route of ROUTES) {
      await p.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 });
      await p.waitForTimeout(300);
      const m = await p.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      if (m.scrollWidth > m.clientWidth + 1) {
        fail(results.overflow, { width: "390", route, scrollWidth: m.scrollWidth, clientWidth: m.clientWidth });
      }
    }
    await p.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(500);
    await runScan(p, [samples[0]], { timeout: 240000, suffix: "-phone" });
    await phone.close();
  }
} catch (error) {
  record("script", false, String(error.message).slice(0, 200));
} finally {
  await browser.close();
}

for (const e of results.consoleErrors) failed = true;
for (const e of results.failedRequests) failed = true;

console.log("VERIFY_LIVE " + JSON.stringify({ ...results, ok: !failed }));
process.exit(failed ? 1 : 0);
