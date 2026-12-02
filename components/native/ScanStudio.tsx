"use client";

// scan-enhance-export: the free scanner. Photos of paper go in; each one is
// cropped to its four detected edges, straightened, brightened, and comes back
// as a page in the tray. The visitor exports the pages as one PDF or as JPGs.
// Everything runs in this tab: no file leaves the device.

import { useRef, useState } from "react";

import { composePdf, type PdfPageInput } from "@/lib/pdf-compose";
import { renderPage } from "@/lib/imaging";
import { uiStringsFor } from "@/lib/ui-strings";

type Phase = "idle" | "working" | "success" | "error";

type Page = {
  key: string;
  name: string;
  width: number;
  height: number;
  jpeg: Uint8Array;
  thumb: string;
};

function downloadBlob(bytes: Uint8Array | Blob, name: string, type: string) {
  const blob = bytes instanceof Blob ? bytes : new Blob([bytes as unknown as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// Black-and-white: flatten the page to paper white and ink black, so a form
// with a grey background scans like a photocopy.
async function binarize(page: { width: number; height: number; blobUrl: string }) {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("unreadable-image"));
    image.src = page.blobUrl;
  });
  const canvas = document.createElement("canvas");
  canvas.width = page.width;
  canvas.height = page.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no-canvas");
  ctx.drawImage(img, 0, 0, page.width, page.height);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  let sum = 0;
  for (let i = 0; i < px.length; i += 4) {
    sum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
  }
  const threshold = Math.min(220, Math.max(120, (sum / (px.length / 4)) * 0.92));
  for (let i = 0; i < px.length; i += 4) {
    const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    const value = lum >= threshold ? 255 : 0;
    px[i] = value;
    px[i + 1] = value;
    px[i + 2] = value;
  }
  ctx.putImageData(data, 0, 0);
  const jpeg = await new Promise<Uint8Array>((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error("encode-failed"));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      "image/jpeg",
      0.92
    );
  });
  return { jpeg, thumb: canvas.toDataURL("image/jpeg", 0.6) };
}

export default function ScanStudio({ language, heading }: { language: string; heading?: React.ReactNode }) {
  const t = uiStringsFor(language);
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [mode, setMode] = useState("auto");
  const [phase, setPhase] = useState<Phase>("idle");
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [exporting, setExporting] = useState(false);

  const modeWord = mode === "bw" ? t.scanModeBw : mode === "color" ? t.scanModeColor : t.scanModeAuto;
  const working = phase === "working" || exporting;
  const ready = files.length > 0 && !working;

  const take = (list: FileList | null) => {
    if (!list) return;
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/"));
    if (picked.length === 0) {
      setError(t.scanError);
      setPhase("error");
      return;
    }
    setFiles(picked);
    setPages([]);
    setResult(null);
    setError(null);
    setDone(0);
    setTotal(picked.length);
    setPhase("idle");
  };

  const scan = async () => {
    if (working) return;
    if (files.length === 0) {
      inputRef.current?.focus();
      return;
    }
    setPhase("working");
    setError(null);
    setResult(null);
    setPages([]);
    setDone(0);
    setTotal(files.length);
    const out: Page[] = [];
    try {
      for (let i = 0; i < files.length; i += 1) {
        const rendered = await renderPage(files[i]);
        if (mode === "bw") {
          const bw = await binarize(rendered);
          out.push({
            key: `${i}-${files[i].name}`,
            name: files[i].name,
            width: rendered.width,
            height: rendered.height,
            jpeg: bw.jpeg,
            thumb: bw.thumb,
          });
        } else {
          out.push({
            key: `${i}-${files[i].name}`,
            name: files[i].name,
            width: rendered.width,
            height: rendered.height,
            jpeg: rendered.jpeg,
            thumb: rendered.thumbUrl,
          });
        }
        setDone(i + 1);
        setPages([...out]);
      }
      setResult(t.scanResult(out.length, modeWord));
      setPhase("success");
    } catch {
      setError(t.scanError);
      setPhase("error");
    }
  };

  const exportPdf = async () => {
    if (pages.length === 0 || exporting) return;
    setExporting(true);
    try {
      const items: PdfPageInput[] = pages.map((p) => ({ jpeg: p.jpeg, width: p.width, height: p.height }));
      const bytes = composePdf(items, { marginMm: 0, orientation: "auto" });
      downloadBlob(bytes, `扫描件-${pages.length}-页.pdf`, "application/pdf");
    } catch {
      setError(t.scanError);
      setPhase("error");
    } finally {
      setExporting(false);
    }
  };

  const exportJpg = () => {
    pages.forEach((page, i) => {
      downloadBlob(page.jpeg, `扫描件-第${i + 1}页.jpg`, "image/jpeg");
    });
  };

  return (
    <section
      id="scan-tool"
      className="tool-card scan-card"
      data-capability="scan-enhance-export"
      data-operation="tool-spec"
      data-state={phase}
      aria-labelledby="scan-title"
    >
      {heading ? (
        <h2 id="scan-title" className="tool-heading">
          {heading}
        </h2>
      ) : (
        <h2 id="scan-title" className="sr-only">
          {t.brandName}
        </h2>
      )}

      <label
        className={`dropzone${dragOver ? " is-over" : ""}${files.length ? " has-file" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          take(e.dataTransfer.files);
        }}
      >
        <span className="drop-corner tl" aria-hidden="true" />
        <span className="drop-corner tr" aria-hidden="true" />
        <span className="drop-corner bl" aria-hidden="true" />
        <span className="drop-corner br" aria-hidden="true" />
        <svg className="dropzone-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <path d="M4 11V6a2 2 0 0 1 2-2h5M21 4h5a2 2 0 0 1 2 2v5M28 21v5a2 2 0 0 1-2 2h-5M11 28H6a2 2 0 0 1-2-2v-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M10 13h12M10 18h12M10 23h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span className="dropzone-title">{files.length ? t.filesChosen(files.length) : t.dropTitle}</span>
        <span className="dropzone-hint">{t.dropHint}</span>
        <span className="choose-file btn btn-secondary btn-sm">{files.length ? t.rechoose : t.chooseFiles}</span>
        <input
          ref={inputRef}
          className="file-input"
          type="file"
          accept="image/*"
          multiple
          data-tool-input="scan-file"
          onChange={(e) => take(e.target.files)}
        />
      </label>

      <div className="settings-row">
        <label className="field-wrap no-arrow">
          <span className="field-label">{t.scanModeLabel}</span>
          <select
            className="field"
            data-tool-input="scan-mode"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              setResult(null);
              setPhase(pages.length ? "idle" : phase === "error" ? "idle" : phase);
            }}
          >
            <option value="auto">{t.scanModeAuto}</option>
            <option value="bw">{t.scanModeBw}</option>
            <option value="color">{t.scanModeColor}</option>
          </select>
        </label>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-lg tool-primary"
        data-jtbd-action
        aria-disabled={!ready}
        onClick={scan}
      >
        {phase === "working" ? t.scanWorking : files.length ? t.scanRun : t.scanNotReady}
      </button>

      {phase === "working" ? (
        <div className="tool-progress">
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
            <span style={{ width: `${total ? (done / total) * 100 : 4}%` }} />
          </div>
          <p className="tool-hint">{t.scanPageWorking(Math.min(done + 1, total || 1), total || 1)}</p>
        </div>
      ) : null}

      {error ? (
        <p className="tool-error" role="alert">
          {error}
        </p>
      ) : null}

      {result ? (
        <p className="tool-result" data-tool-output data-state="success">
          {result}
        </p>
      ) : null}

      {pages.length > 0 ? (
        <div className="scan-pages">
          <ul className="thumb-grid">
            {pages.map((page, i) => (
              <li className="thumb" key={page.key}>
                <img src={page.thumb} alt={`第 ${i + 1} 页`} />
                <span className="thumb-label">第 {i + 1} 页</span>
              </li>
            ))}
          </ul>
          <div className="tool-actions">
            <button type="button" className="btn btn-secondary" onClick={exportPdf} aria-disabled={exporting}>
              {exporting ? t.composeWorking : t.scanExportPdf}
            </button>
            <button type="button" className="btn btn-secondary" onClick={exportJpg}>
              {t.scanExportJpg}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
