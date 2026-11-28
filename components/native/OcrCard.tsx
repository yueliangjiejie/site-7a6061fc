"use client";

// 文字识别 (ocr-text): local OCR with tesseract.js (chi_sim + eng), PDF input
// rendered page-by-page with pdf.js. Pages process one at a time so a long
// document never piles up canvases. Nothing is uploaded; the cloud lane in the
// backend contract is a pro feature and carries its not-connected line here.

import { useRef, useState } from "react";
import { uiStringsFor } from "@/lib/ui-strings";
import { track } from "@/lib/analytics";

type Phase = "idle" | "working" | "success" | "error";
type TesseractWorker = Awaited<ReturnType<(typeof import("tesseract.js"))["createWorker"]>>;

let workerPromise: Promise<TesseractWorker> | null = null;

function getWorker(): Promise<TesseractWorker> {
  if (!workerPromise) {
    workerPromise = import("tesseract.js").then(({ createWorker }) =>
      createWorker("chi_sim+eng", 1, {
        workerPath: "/runtime/ocr/worker.min.js",
        corePath: "/runtime/ocr",
        langPath: "/runtime/ocr/lang",
        logger: () => {},
      })
    );
  }
  return workerPromise;
}

async function ocrCanvas(canvas: HTMLCanvasElement): Promise<string> {
  const worker = await getWorker();
  const { data } = await worker.recognize(canvas);
  return (data.text || "").trim();
}

async function imageCanvas(file: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("decode-failed"));
      img.src = url;
    });
    const scale = Math.min(1, 1500 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function OcrCard({ language }: { language: string }) {
  const t = uiStringsFor(language);
  const [phase, setPhase] = useState<Phase>("idle");
  const [chosen, setChosen] = useState<{ name: string; size: number; isPdf: boolean } | null>(null);
  const [text, setText] = useState("");
  const [page, setPage] = useState<{ i: number; n: number } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<File | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const working = phase === "working";

  const pick = (file: File | undefined | null) => {
    if (!file) return;
    const ok = /image\/(jpeg|png|webp)/.test(file.type) || file.type === "application/pdf";
    if (!ok || file.size > 60 * 1024 * 1024) {
      setError(t.ocrErrUnsupported);
      setPhase("error");
      return;
    }
    setError(null);
    setText("");
    setPhase("idle");
    fileRef.current = file;
    setChosen({ name: file.name, size: file.size, isPdf: file.type === "application/pdf" });
  };

  const run = async () => {
    const file = fileRef.current;
    if (!file || working) {
      if (!file) inputRef.current?.focus();
      return;
    }
    setError(null);
    setPhase("working");
    setNote(t.ocrLoadingEngine);
    track("task_start", { tool: "ocr-text", kind: file.type === "application/pdf" ? "pdf" : "image" });
    try {
      await getWorker();
      setNote(null);
      const out: string[] = [];
      if (file.type === "application/pdf") {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/runtime/pdf/pdf.worker.min.mjs";
        const doc = await pdfjs.getDocument({
          data: await file.arrayBuffer(),
          cMapUrl: "/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdfjs/standard_fonts/",
        }).promise;
        for (let n = 1; n <= doc.numPages; n++) {
          setPage({ i: n, n: doc.numPages });
          const pdfPage = await doc.getPage(n);
          const base = pdfPage.getViewport({ scale: 1 });
          const viewport = pdfPage.getViewport({ scale: Math.min(2.2, 1500 / base.width) });
          const c = document.createElement("canvas");
          c.width = Math.round(viewport.width);
          c.height = Math.round(viewport.height);
          const ctx = c.getContext("2d")!;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, c.width, c.height);
          await pdfPage.render({ canvas: c, canvasContext: ctx, viewport }).promise;
          out.push(await ocrCanvas(c));
          c.width = 0;
          c.height = 0;
          pdfPage.cleanup();
        }
      } else {
        setPage({ i: 1, n: 1 });
        out.push(await ocrCanvas(await imageCanvas(file)));
      }
      setText(out.filter(Boolean).join("\n\n"));
      setPhase("success");
      track("task_complete", { tool: "ocr-text", pages: out.length });
    } catch {
      setError(t.ocrErrEngine);
      setPhase("error");
    } finally {
      setPage(null);
    }
  };

  const clear = () => {
    fileRef.current = null;
    setChosen(null);
    setText("");
    setPhase("idle");
    setError(null);
    setNote(null);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  const downloadTxt = () => {
    track("export", { tool: "ocr-text", format: "txt" });
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ocr.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const pct = page ? Math.round((page.i / page.n) * 100) : 0;

  return (
    <section
      className="tool-card ocr-card"
      data-capability="ocr-text"
      data-operation="tool-spec"
      data-state={phase}
    >
      <h2 className="ocr-heading">{t.ocrTitle}</h2>
      <div className="ocr-input-col">
        <label
          className={`dropzone dropzone-slim${dragOver ? " is-over" : ""}${chosen ? " has-file" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            pick(e.dataTransfer.files?.[0]);
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            data-tool-input="image"
            className="file-input"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              // keep the selection: the file list stays readable afterwards and a re-pick of the same file fires again
            }}
          />
          <svg className="dropzone-icon" width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
            <path
              d="M2 7V4a2 2 0 0 1 2-2h3M19 2h3a2 2 0 0 1 2 2v3M24 19v3a2 2 0 0 1-2 2h-3M7 24H4a2 2 0 0 1-2-2v-3"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path d="M8.5 9h9M8.5 13h9M8.5 17h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
          </svg>
          <span className="dropzone-title">{chosen ? chosen.name : t.ocrDropTitle}</span>
          <span className="dropzone-hint">{t.ocrDropHint}</span>
          <span className="choose-file btn btn-secondary btn-sm">{chosen ? t.rechoose : t.ocrChoose}</span>
        </label>
        {chosen ? (
          <p className="chosen-line">
            {chosen.name} · {Math.max(1, Math.round(chosen.size / 1024))} KB
            <button type="button" className="quiet-link" onClick={clear}>
              {t.ocrRemoveFile}
            </button>
          </p>
        ) : null}
        <button
          type="button"
          className="btn btn-primary btn-lg"
          data-jtbd-action=""
          aria-disabled={!chosen || working}
          onClick={run}
        >
          {working ? t.ocrRecognizing : chosen ? t.ocrStartReady : t.ocrStartIdle}
        </button>
        {working ? (
          <div className="tool-progress">
            <div
              className="progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={page?.n || 1}
              aria-valuenow={page?.i || 0}
              aria-label={t.ocrRecognizing}
            >
              <i style={{ width: `${pct}%` }} />
            </div>
            <span>{page ? t.ocrPageOf(page.i, page.n) : t.ocrRecognizing}</span>
            {page && page.n > 1 ? (
              <span className="page-chips">
                {Array.from({ length: page.n }, (_, k) => (
                  <i key={k} className={k < page.i ? "chip done" : "chip"} aria-hidden="true" />
                ))}
              </span>
            ) : null}
          </div>
        ) : null}
        {note ? <p className="tool-hint">{note}</p> : null}
        {error ? (
          <p className="tool-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <div className="ocr-output-col">
        <div className="ocr-output" data-tool-output="">
          <textarea
            className="field textarea-field"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t.ocrHint}
            aria-label={t.ocrHint}
            rows={10}
            spellCheck={false}
          />
          {text ? (
            <div className="ocr-actions">
              <button type="button" className="btn btn-secondary btn-sm" onClick={copy}>
                {copied ? t.ocrCopied : t.ocrCopy}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={downloadTxt}>
                {t.ocrDownloadTxt}
              </button>
              {phase === "success" ? <span className="ocr-count">{t.ocrDone(text.length)}</span> : null}
            </div>
          ) : null}
        </div>
        <p className="small-note">{t.ocrCloudNote}</p>
      </div>
    </section>
  );
}
