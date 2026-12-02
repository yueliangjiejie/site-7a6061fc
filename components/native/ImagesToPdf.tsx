"use client";

// images-to-pdf: take the photos a visitor already has (a receipt, a form, a
// stack of homework) and lay each one on its own A4 sheet, in the order they
// were chosen, with the sheet orientation and the page margin the visitor
// picks. Everything runs in this tab: no file leaves the device.

import { useRef, useState } from "react";

import { composePdf, type PdfPageInput } from "@/lib/pdf-compose";
import { uiStringsFor } from "@/lib/ui-strings";

type Phase = "idle" | "working" | "success" | "error";

const MARGIN_MM: Record<string, number> = { none: 0, small: 10, medium: 20, large: 30 };

function download(bytes: Uint8Array, name: string) {
  const blob = new Blob([bytes as unknown as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// Read one photo into JPEG bytes with its pixel size, so the PDF carries a
// picture a printer can handle rather than the phone's full 12 megapixels.
async function toPage(file: File): Promise<PdfPageInput> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("unreadable-image"));
      image.src = url;
    });
    const longSide = Math.max(img.naturalWidth, img.naturalHeight);
    const scale = longSide > 2200 ? 2200 / longSide : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no-canvas");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const bytes = await new Promise<Uint8Array>((resolve, reject) => {
      canvas.toBlob(
        async (blob) => {
          if (!blob) {
            reject(new Error("encode-failed"));
            return;
          }
          resolve(new Uint8Array(await blob.arrayBuffer()));
        },
        "image/jpeg",
        0.9
      );
    });
    return { jpeg: bytes, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ImagesToPdf({ language }: { language: string }) {
  const t = uiStringsFor(language);
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [orientation, setOrientation] = useState<"auto" | "portrait" | "landscape">("portrait");
  const [margin, setMargin] = useState("medium");
  const [phase, setPhase] = useState<Phase>("idle");
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const working = phase === "working";
  const ready = files.length > 0 && !working;
  const orientWord =
    orientation === "landscape" ? t.oriLandscape : orientation === "auto" ? t.oriAuto : t.oriPortrait;
  const marginWord =
    margin === "none"
      ? t.marginWordNone
      : margin === "small"
        ? t.marginWordSmall
        : margin === "large"
          ? t.marginWordLarge
          : t.marginWordMedium;

  const take = (list: FileList | null) => {
    if (!list) return;
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/"));
    if (picked.length === 0) {
      setError(t.mergeError);
      setPhase("error");
      return;
    }
    setFiles(picked);
    setResult(null);
    setError(null);
    setPhase("idle");
  };

  const run = async () => {
    if (working) return;
    if (files.length === 0) {
      inputRef.current?.focus();
      return;
    }
    setPhase("working");
    setError(null);
    setResult(null);
    setDone(0);
    setTotal(files.length);
    try {
      const pages: PdfPageInput[] = [];
      for (let i = 0; i < files.length; i += 1) {
        pages.push(await toPage(files[i]));
        setDone(i + 1);
      }
      const bytes = composePdf(pages, {
        marginMm: MARGIN_MM[margin] ?? 20,
        orientation,
      });
      download(bytes, `scan-${pages.length}-pages.pdf`);
      setResult(t.mergeResult(pages.length, orientWord, marginWord));
      setPhase("success");
    } catch {
      setError(t.mergeError);
      setPhase("error");
    }
  };

  return (
    <div className="tool tool-merge" data-capability="images-to-pdf" data-operation="tool-spec" data-state={phase}>
      <label
        className={`dropzone dropzone-slim${dragOver ? " is-over" : ""}${files.length ? " has-file" : ""}`}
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
        <svg className="dropzone-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <path d="M7 4h12l6 6v18H7z" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M19 4v6h6" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M11 17h10M11 22h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span className="dropzone-title">{files.length ? t.mergeFileNote(files.length) : t.dropTitle}</span>
        <span className="choose-file btn btn-secondary btn-sm">{files.length ? t.rechoose : t.chooseFiles}</span>
        <input
          ref={inputRef}
          className="file-input"
          type="file"
          accept="image/*"
          multiple
          data-tool-input="merge-file"
          onChange={(e) => take(e.target.files)}
        />
      </label>

      <div className="settings-row">
        <label className="field-wrap no-arrow">
          <span className="field-label">{t.orientation}</span>
          <select
            className="field"
            data-tool-input="merge-orient"
            value={orientation}
            onChange={(e) => setOrientation(e.target.value as typeof orientation)}
          >
            <option value="portrait">{t.oriPortrait}</option>
            <option value="landscape">{t.oriLandscape}</option>
            <option value="auto">{t.oriAuto}</option>
          </select>
        </label>
        <label className="field-wrap no-arrow">
          <span className="field-label">{t.margins}</span>
          <select
            className="field"
            data-tool-input="merge-margin"
            value={margin}
            onChange={(e) => setMargin(e.target.value)}
          >
            <option value="none">{t.marginWordNone}</option>
            <option value="small">{t.marginWordSmall}</option>
            <option value="medium">{t.marginWordMedium}</option>
            <option value="large">{t.marginWordLarge}</option>
          </select>
        </label>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-lg tool-primary"
        data-jtbd-action
        aria-disabled={!ready}
        onClick={run}
      >
        {working ? t.mergeWorking : files.length ? t.mergeRun : t.mergeNotReady}
      </button>

      {working ? (
        <div className="tool-progress">
          <div
            className="progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
          >
            <span style={{ width: `${total ? (done / total) * 100 : 4}%` }} />
          </div>
          <p className="tool-hint">{t.mergePageWorking(Math.min(done + 1, total || 1), total || 1)}</p>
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
    </div>
  );
}
