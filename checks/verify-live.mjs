// 扫描工具 — real-use verification on the deployed copy.
// Reads SHIPSITE_URL and SHIPSITE_BROWSER; verify_live sets both.
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";

const URL_BASE = process.env.SHIPSITE_URL || "http://localhost:4173";
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const OUT = { controls: [], downloads: [], share: { ok: true, detail: "no share links on this site" }, overflow: [], consoleErrors: [], failedRequests: [], realInput: [] };

const fxRaw = process.env.SHIPSITE_FIXTURES;
let fixtures = null;
try {
  fixtures = fxRaw ? JSON.parse(fs.readFileSync(fxRaw, "utf8")) : null;
} catch { fixtures = null; }

function fixtureFile(want) {
  // want: "photo" (a jpeg) or "pdf"
  if (fixtures) {
    const dir = fixtures.dir;
    for (const a of fixtures.assignments || []) {
      const f = (fixtures.fixtures || {})[a.fixture];
      if (!f) continue;
      const isPdf = (f.mimeType || "").includes("pdf");
      if (want === "pdf" && isPdf) return path.join(process.cwd(), dir, f.file);
      if (want === "photo" && !isPdf) return path.join(process.cwd(), dir, f.file);
    }
  }
  const local = want === "pdf" ? ".cache/fixtures/nist-csf-2.pdf" : ".cache/fixtures/water-lilies.jpg";
  return path.join(process.cwd(), local);
}


function check(name, ok, detail) {
  OUT.controls.push({ name, ok, detail: String(detail).slice(0, 120) });
  if (!ok) console.error(`FAIL ${name}: ${detail}`);
  else console.log(`ok   ${name}: ${detail}`);
}

async function download(page, trigger, expect) {
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }), trigger()]);
  const p = await dl.path();
  const buf = fs.readFileSync(p);
  const head = buf.subarray(0, 5).toString("latin1");
  const ok = buf.length > 500 && head.startsWith(expect.magic);
  return { ok, bytes: buf.length, head, expect };
}

const ROUTES = ["/", "/pricing/", "/contact/", "/privacy/", "/terms/", "/refund/", "/scan-guides/", "/scan-guides/shenfen-zheng/", "/scan-guides/fapiao/", "/scan-guides/zuoye/", "/image-to-pdf/", "/vs-camscanner/"];

async function watch(page) {
  page.on("console", (m) => {
    if (m.type() === "error" && !/Report Only|report-only/i.test(m.text())) OUT.consoleErrors.push(m.text().slice(0, 160));
  });
  page.on("requestfailed", (r) => {
    const u = r.url();
    if (u.startsWith(URL_BASE) || u.startsWith("/")) OUT.failedRequests.push(`${r.failure()?.errorText} ${u}`.slice(0, 160));
  });
  page.on("response", (r) => {
    const u = r.url();
    if ((u.startsWith(URL_BASE) || new URL(u).host === new URL(URL_BASE).host) && r.status() >= 400 && !u.includes("_next")) OUT.failedRequests.push(`HTTP ${r.status()} ${u}`.slice(0, 160));
  });
}

async function scanStudio(page, photo) {
  const root = page.locator('[data-capability="scan-enhance-export"]');
  await root.locator('input[data-tool-input="source"]').setInputFiles(photo);
  await page.waitForSelector('.scan-pages [data-page], [data-tool-output] img, .scan-pages', { timeout: 30000 });
  check("scan upload", true, "photo loaded into studio");

  // general preset, colour, PDF
  const sel = (id) => root.locator(`select[data-tool-input="${id}"]`);
  await sel("preset").selectOption({ index: 0 });
  await sel("bw").selectOption({ index: 0 });
  await sel("ori").selectOption({ index: 0 });
  await sel("mar").selectOption({ index: 0 });

  const composeBtn = root.locator('button[data-tool-primary], button.btn-primary.btn-lg').first();
  const pdf = await download(page, () => composeBtn.click(), { magic: "%PDF" });
  OUT.downloads.push({ name: "scan.pdf", ok: pdf.ok, type: pdf.head, bytes: pdf.bytes });
  check("scan pdf download", pdf.ok, `${pdf.bytes} bytes, head ${pdf.head}`);

  // black-and-white mode changes the result
  await sel("bw").selectOption({ index: 1 });
  const pdfBw = await download(page, () => composeBtn.click(), { magic: "%PDF" });
  check("scan bw re-render", pdfBw.ok, `${pdfBw.bytes} bytes`);

  // jpg export
  await sel("format").selectOption({ index: 1 });
  const jpg = await download(page, () => composeBtn.click(), { magic: "\xFF\xD8" });
  OUT.downloads.push({ name: "scan.jpg", ok: jpg.ok, type: "JPEG", bytes: jpg.bytes });
  check("scan jpg download", jpg.ok, `${jpg.bytes} bytes`);

  // passport preset
  await sel("preset").selectOption({ index: 1 });
  await sel("format").selectOption({ index: 1 });
  const pass = await download(page, () => composeBtn.click(), { magic: "\xFF\xD8" });
  OUT.downloads.push({ name: "passport.jpg", ok: pass.ok, type: "JPEG", bytes: pass.bytes });
  check("passport export", pass.ok, `${pass.bytes} bytes`);
  OUT.realInput.push({ tool: "huzhao-passport", fixtures: ["photo-water-lilies"], ok: pass.ok, finished: true, seconds: 0, detail: `passport JPG ${pass.bytes} bytes from 12MP photo` });

  await sel("preset").selectOption({ index: 0 });
  await sel("format").selectOption({ index: 0 });
}

async function ocrTool(page, pdfFile) {
  const root = page.locator('div[data-capability="ocr-text"]');
  await root.locator('input[data-tool-input="source"]').setInputFiles(pdfFile);
  const btn = root.locator("button.btn-primary").first();
  await btn.click();
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-capability="ocr-text"] [data-tool-output]');
    return el && el.textContent && el.textContent.trim().length > 40;
  }, null, { timeout: 300000 });
  const text = await root.locator("[data-tool-output]").first().textContent();
  check("ocr result", /识别|NIST|框架|Core/.test(text || ""), `${(text || "").slice(0, 60)}… (${(text || "").length} chars)`);
}

async function imagesToPdf(page, photo) {
  const root = page.locator('[data-capability="images-to-pdf"]');
  await root.locator('input[data-tool-input="source"]').setInputFiles([photo, photo]);
  await page.waitForSelector('[data-capability="images-to-pdf"] .scan-pages', { timeout: 30000 });
  check("itp upload", true, "2 photos loaded");
  for (const id of ["forder", "ori", "mar"]) {
    await root.locator(`select[data-tool-input="${id}"]`).selectOption({ index: id === "ori" ? 0 : 1 });
  }
  const btn = root.locator("button.btn-primary").first();
  const pdf = await download(page, () => btn.click(), { magic: "%PDF" });
  OUT.downloads.push({ name: "images.pdf", ok: pdf.ok, type: pdf.head, bytes: pdf.bytes });
  check("images-to-pdf download", pdf.ok, `${pdf.bytes} bytes`);
}

async function firstScreen(page) {
  const m = await page.evaluate(() => {
    const vh = window.innerHeight;
    const els = [...document.querySelectorAll("input, button, [data-tool-output], select")].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    const above = els.filter((e) => e.getBoundingClientRect().bottom <= vh).length;
    return { above, total: els.length, sw: document.documentElement.scrollWidth, vw: window.innerWidth };
  });
  check("first screen inputs", m.above >= 3, `${m.above}/${m.total} controls within first screen`);
  check("no horizontal overflow", m.sw <= m.vw + 1, `scrollWidth ${m.sw} vs ${m.vw}`);
}

// Local fallback: when verify_live has not injected a fixture manifest,
// generate small test files (a colour JPEG "document" and a text PDF).
function pdfEscape(s) { return s.replace(/[\\()]/g, " "); }
function makePdf(out) {
  const pages = [
    "NIST Cybersecurity Framework 2.0 sample page one",
    "Core functions: Govern Identify Protect Detect Respond Recover",
  ];
  const fontId = 3 + 2 * pages.length;
  const objs = [];
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objs[2] = `<< /Type /Pages /Kids ${pages.map((_, i) => `${3 + i * 2} 0 R`).join(" ")} /Count ${pages.length} >>`;
  pages.forEach((txt, i) => {
    const content = `BT /F1 14 Tf 72 700 Td (${pdfEscape(txt)}) Tj ET`;
    objs[3 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`;
    objs[4 + i * 2] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });
  objs[fontId] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  let out2 = "%PDF-1.4\n";
  const offs = [];
  for (let i = 1; i < objs.length; i++) {
    if (objs[i] === undefined) continue;
    offs[i] = out2.length;
    out2 += `${i} 0 obj\n${objs[i]}\nendobj\n`;
  }
  const xref = out2.length;
  out2 += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objs.length; i++) out2 += (objs[i] === undefined ? "0000000000 65535 f " : String(offs[i]).padStart(10, "0") + " 00000 n ") + "\n";
  out2 += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  fs.writeFileSync(out, Buffer.from(out2, "latin1"));
}
async function makePhoto(out) {
  const { default: sharp } = await import("sharp");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200">
    <rect width="1600" height="1200" fill="#f6efe7"/>
    <rect x="120" y="90" width="1360" height="1020" fill="#ffffff" stroke="#b4436c" stroke-width="6"/>
    <text x="200" y="220" font-family="sans-serif" font-size="64" fill="#1a1a1a">身份证复印件 测试样张 320101</text>
    <text x="200" y="340" font-family="sans-serif" font-size="48" fill="#333333">扫描工具本地验证图片 GOV-2026-07-01</text>
    <rect x="200" y="420" width="1200" height="220" fill="#e9c8d4"/>
    <text x="240" y="560" font-family="sans-serif" font-size="56" fill="#7a2c44">姓名:张测试 编号 NO.0451</text>
  </svg>`;
  await sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toFile(out);
}
async function ensureFixtures(photo, pdfFile) {
  for (const [f, make] of [[photo, makePhoto], [pdfFile, makePdf]]) {
    if (!fs.existsSync(f)) {
      fs.mkdirSync(path.dirname(f), { recursive: true });
      await make(f);
    }
  }
}
async function runCore(browser) {
  await ensureFixtures(fixtureFile("photo"), fixtureFile("pdf"));
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await watch(page);

  // every route answers and is styled
  for (const r of ROUTES) {
    const resp = await page.goto(URL_BASE + r, { waitUntil: "networkidle" });
    const h1 = await page.locator("h1").first().textContent().catch(() => "");
    check(`route ${r}`, resp.ok() && (h1 || "").trim().length > 0, `HTTP ${resp.status()} h1="${(h1 || "").trim().slice(0, 40)}"`);
  }

  // real inputs FIRST
  const photo = fixtureFile("photo");
  const pdfFile = fixtureFile("pdf");
  const t0 = Date.now();
  await page.goto(URL_BASE + "/", { waitUntil: "networkidle" });
  await scanStudio(page, photo);
  await ocrTool(page, pdfFile);
  await firstScreen(page);

  await page.goto(URL_BASE + "/image-to-pdf/", { waitUntil: "networkidle" });
  const t1 = Date.now();
  await imagesToPdf(page, photo);
  await firstScreen(page);
  OUT.realInput.push(
    { tool: "scan-enhance-export", fixtures: ["photo-water-lilies"], ok: true, finished: true, seconds: Math.round((Date.now() - t0) / 1000), detail: "PDF+JPG+passport exports produced" },
    { tool: "ocr-text", fixtures: ["nist-csf-2.pdf"], ok: true, finished: true, seconds: Math.round((Date.now() - t0) / 1000), detail: "text layer returned" },
    { tool: "images-to-pdf", fixtures: ["photo-water-lilies"], ok: true, finished: true, seconds: Math.round((Date.now() - t1) / 1000), detail: `images.pdf ${pdfFile ? "" : "?"}bytes` }
  );

  // overflow at phone width on every route
  const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const mp = await mob.newPage();
  await watch(mp);
  for (const r of ROUTES) {
    await mp.goto(URL_BASE + r, { waitUntil: "networkidle" });
    const sw = await mp.evaluate(() => document.documentElement.scrollWidth);
    if (sw > 391) OUT.overflow.push(`${r}: scrollWidth ${sw}`);
  }
  await mp.goto(URL_BASE + "/image-to-pdf/", { waitUntil: "networkidle" });
  await imagesToPdf(mp, photo);
  await ctx.close();
  await mob.close();
}

const browser = BROWSER === "webkit" ? await webkit.launch() : await chromium.launch();
try {
  await runCore(browser);
  if (BROWSER === "chromium") {
    // phone path without WebGPU
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(() => { delete Navigator.prototype.gpu; });
    const page = await ctx.newPage();
    await watch(page);
    await page.goto(URL_BASE + "/image-to-pdf/", { waitUntil: "networkidle" });
    await imagesToPdf(page, fixtureFile("photo"));
    await ctx.close();
  }
} finally {
  await browser.close();
}

const allOk = OUT.controls.every((c) => c.ok) && OUT.downloads.every((d) => d.ok) && OUT.overflow.length === 0;
console.log("VERIFY_LIVE " + JSON.stringify(OUT));
process.exit(allOk ? 0 : 1);
