// postbuild: writes the OCR runtime into dist/runtime/, so the deployed site
// serves its own engine files (same origin, no CDN, no CORS surprises on a
// workers.dev Referer):
//   dist/runtime/ocr/worker.min.js        tesseract.js worker script
//   dist/runtime/ocr/tesseract-core-*.wasm[.js]  LSTM wasm cores (simd + plain)
//   dist/runtime/ocr/lang/{eng,chi_sim}.traineddata[.gz]  tessdata_fast models
//   dist/runtime/pdf/pdf.worker.min.mjs   pdf.js worker (PDF input for OCR)
// The traineddata files are downloaded from tesseract-ocr/tessdata_fast at a
// pinned commit and checked against pinned sha256 hashes, so every build gets
// the same bytes. Everything here is written after `next build`, so none of
// it lands in the source tree.
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { copyFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const OUT = join(ROOT, "dist", "runtime");
const OCR = join(OUT, "ocr");
const LANG = join(OCR, "lang");
mkdirSync(LANG, { recursive: true });
mkdirSync(join(OUT, "pdf"), { recursive: true });

const copy = (from, to) => {
  if (!existsSync(from)) {
    console.warn(`emit-ocr-runtime: missing ${from} — skipping`);
    return false;
  }
  copyFileSync(from, to);
  return true;
};

// 1. tesseract.js browser worker + the three LSTM cores a modern browser can
//    pick (relaxed SIMD on recent Chromium, SIMD, plain as the last fallback):
//    tesseract.js chooses by feature detection, so all three are served.
copy(join(ROOT, "node_modules/tesseract.js/dist/worker.min.js"), join(OCR, "worker.min.js"));
for (const core of [
  "tesseract-core-relaxedsimd-lstm.wasm.js",
  "tesseract-core-relaxedsimd-lstm.wasm",
  "tesseract-core-simd-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm",
  "tesseract-core-lstm.wasm.js",
  "tesseract-core-lstm.wasm",
]) {
  copy(join(ROOT, "node_modules/tesseract.js-core", core), join(OCR, core));
}

// 2. Language models: tessdata_fast (eng 4.1 MB, chi_sim 2.5 MB) at commit
//    87416418657359cb625c412a48b6e1d6d41c29bd (main, 2024-08-01).
const TESSDATA_FAST_COMMIT = "87416418657359cb625c412a48b6e1d6d41c29bd";
const LANGS = {
  eng: {
    url: `https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/${TESSDATA_FAST_COMMIT}/eng.traineddata`,
    sha256: "7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2",
  },
  chi_sim: {
    url: `https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/${TESSDATA_FAST_COMMIT}/chi_sim.traineddata`,
    sha256: "a5fcb6f0db1e1d6d8522f39db4e848f05984669172e584e8d76b6b3141e1f730",
  },
};

for (const [lang, meta] of Object.entries(LANGS)) {
  const response = await fetch(meta.url);
  if (!response.ok) throw new Error(`emit-ocr-runtime: ${lang} download failed (${response.status})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");
  if (hash !== meta.sha256) {
    throw new Error(`emit-ocr-runtime: ${lang} sha256 mismatch (got ${hash}, want ${meta.sha256})`);
  }
  writeFileSync(join(LANG, `${lang}.traineddata`), bytes);
  writeFileSync(join(LANG, `${lang}.traineddata.gz`), gzipSync(bytes));
}

// 3. pdf.js worker for PDF input.
copy(join(ROOT, "node_modules/pdfjs-dist/build/pdf.worker.min.mjs"), join(OUT, "pdf", "pdf.worker.min.mjs"));

console.log("emit-ocr-runtime: wrote dist/runtime/ocr + dist/runtime/pdf");
