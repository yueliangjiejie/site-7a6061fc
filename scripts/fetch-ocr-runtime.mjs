// Stages the local OCR runtime into dist/runtime/ocr/ after `next build`.
// Everything the browser's Tesseract worker needs is served from this site's
// own origin — no CDN request at run time, and no large file in the source.
import { createHash } from "node:crypto";
import { mkdirSync, copyFileSync, writeFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";

const CORE_VERSION = "7.0.0"; // pinned in package.json: tesseract.js-core
const LANG_VERSION = "tessdata_fast @ main (checksum-pinned)";
const LANGS = [
  {
    lang: "chi_sim",
    file: "chi_sim.traineddata",
    sha256: "a5fcb6f0db1e1d6d8522f39db4e848f05984669172e584e8d76b6b3141e1f730",
    bytes: 2469156,
  },
  {
    lang: "eng",
    file: "eng.traineddata",
    sha256: "7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2",
    bytes: 4113088,
  },
];
// OEM 1 (LSTM-only) worker loads one of these depending on the device's SIMD support.
const CORE_FILES = [
  "tesseract-core-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm.js",
  "tesseract-core-relaxedsimd-lstm.wasm.js",
];

const outDir = path.resolve("dist/runtime/ocr");
const langDir = path.join(outDir, "lang");
mkdirSync(langDir, { recursive: true });

// 1. Worker script from the installed (pinned) tesseract.js package.
copyFileSync(
  path.resolve("node_modules/tesseract.js/dist/worker.min.js"),
  path.join(outDir, "worker.min.js"),
);

// 2. Core WASM+JS bundles from the pinned tesseract.js-core package.
for (const file of CORE_FILES) {
  copyFileSync(path.resolve(`node_modules/tesseract.js-core/${file}`), path.join(outDir, file));
}

// 3. Language data staged from a CDN mirror or upstream; every download is
//    verified against the pinned sha256 and byte length before use.
async function fetchLang(lang, file) {
  const sources = [
    `https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@main/${file}`,
    `https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/${file}`,
  ];
  let lastErr = "no source answered";
  for (const url of sources) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
        if (res.ok) return Buffer.from(await res.arrayBuffer());
        lastErr = `${lang}: fetch ${res.status} from ${url}`;
      } catch (e) {
        lastErr = `${lang}: ${url} failed (${String(e?.message || e).slice(0, 120)})`;
      }
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  throw new Error(lastErr);
}
for (const { lang, file, sha256, bytes } of LANGS) {
  const buf = await fetchLang(lang, file);
  const hash = createHash("sha256").update(buf).digest("hex");
  if (hash !== sha256) {
    throw new Error(`${lang}: sha256 mismatch — got ${hash}, pinned ${sha256}`);
  }
  if (buf.length !== bytes) throw new Error(`${lang}: size mismatch (${buf.length} ≠ ${bytes})`);
  const gz = gzipSync(buf);
  writeFileSync(path.join(langDir, `${lang}.traineddata.gz`), gz);
  console.log(`ocr-runtime: ${lang} ${(gz.length / 1048576).toFixed(1)} MB gz (${LANG_VERSION})`);
}

const total = CORE_FILES.reduce(
  (n, f) => n + statSync(path.join(outDir, f)).size,
  0,
) + statSync(path.join(outDir, "worker.min.js")).size;
console.log(`ocr-runtime: staged under dist/runtime/ocr/ (code ${(total / 1048576).toFixed(1)} MB + ${LANGS.length} language packs)`);
