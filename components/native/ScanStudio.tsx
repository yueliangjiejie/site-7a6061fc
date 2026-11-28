"use client";

// The scan instrument: one shared image upload, two capability roots inside it.
// - scan-enhance-export: per-page thumbnails after auto crop / deskew /
//   enhance, plus "下载全部 JPG".
// - images-to-pdf: the page-order / orientation / margin selects, the primary
//   "合成 PDF" action and its result line.
// Files never leave the device: crop, skew and enhance run on canvas
// (lib/imaging.ts) and the PDF is composed byte-by-byte (lib/pdf-compose.ts).

import { useCallback, useEffect, useRef, useState } from "react";
import { renderPage, type RenderedPage } from "@/lib/imaging";
import { composePdf } from "@/lib/pdf-compose";
import { uiStringsFor } from "@/lib/ui-strings";
import { track } from "@/lib/analytics";

type Phase = "idle" | "working" | "success" | "error";
type Orientation = "auto" | "portrait" | "landscape";

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export default function ScanStudio({ language }: { language: string }) {
  const t = uiStringsFor(language);
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [scanPhase, setScanPhase] = useState<Phase>("idle");
  const [pdfPhase, setPdfPhase] = useState<Phase>("idle");
  const [order, setOrder] = useState("asc");
  const [orientation, setOrientation] = useState("portrait");
  const [margin, setMargin] = useState("10");
  const [error, setError] = useState<string | null>(null);
  const [scanLabel, setScanLabel] = useState("");
  const [scanDone, setScanDone] = useState(0);
  const [scanTotal, setScanTotal] = useState(0);
  const [pdfInfo, setPdfInfo] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [openMore, setOpenMore] = useState(false);
  // 输出设置在放入页面后自动展开：它们从这一刻起才影响结果；放入前首屏保持收拢。
  useEffect(() => {
    if (pages.length > 0) setOpenMore(true);
  }, [pages.length]);
  const inputRef = useRef<HTMLInputElement>(null);
  const composing = pdfPhase === "working";

  // 已处理文件的指纹：同一张照片只生成一页，重复的 change/拖放事件不再追加第二遍。
  const seenRef = useRef(new Set<string>());
  const addFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const list = Array.from(fileList).filter((f) => /image\/(jpeg|png|webp)/.test(f.type));
      if (list.length === 0) {
        setError(t.errUnsupported);
        setScanPhase("error");
        return;
      }
      if (list.some((f) => f.size > 30 * 1024 * 1024)) {
        setError(t.errTooLarge);
        setScanPhase("error");
        return;
      }
      const fresh = list.filter((f) => {
        const key = `${f.name}:${f.size}:${f.lastModified}`;
        if (seenRef.current.has(key)) return false;
        seenRef.current.add(key);
        return true;
      });
      if (fresh.length === 0) return;
      setError(null);
      setPdfInfo(null);
      setPdfPhase("idle");
      // The settings change the output; show them as soon as the visitor has pages.
      setOpenMore(true);
      setScanPhase("working");
      track("task_start", { tool: "scan-enhance-export", pages: fresh.length });
      setScanTotal(fresh.length);
      setScanDone(0);
      for (let i = 0; i < fresh.length; i++) {
        setScanLabel(`${t.detecting} ${t.pageOf(i + 1, fresh.length)}`);
        try {
          const page = await renderPage(fresh[i]);
          setPages((prev) => [...prev, page]);
        } catch {
          setError(t.errUnsupported);
          setScanPhase("error");
          setScanTotal(0);
          return;
        }
        setScanDone(i + 1);
      }
      setScanPhase("success");
      setScanTotal(0);
      track("task_complete", { tool: "scan-enhance-export", pages: fresh.length });
    },
    [t]
  );

  const removePage = (index: number) => {
    setPages((prev) => {
      const gone = prev[index];
      if (gone) {
        URL.revokeObjectURL(gone.blobUrl);
        seenRef.current.delete(`${gone.name}:${gone.size}:${gone.lastModified}`);
      }
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) {
        setScanPhase("idle");
        setPdfPhase("idle");
        setPdfInfo(null);
      }
      return next;
    });
  };

  const compose = async () => {
    if (pages.length === 0 || composing) {
      if (pages.length === 0) inputRef.current?.focus();
      return;
    }
    setError(null);
    setPdfPhase("working");
    await new Promise((r) => window.setTimeout(r, 30));
    try {
      const ordered = order === "desc" ? [...pages].reverse() : pages;
      const bytes = composePdf(
        ordered.map((p) => ({ jpeg: p.jpeg, width: p.width, height: p.height })),
        { marginMm: Number(margin), orientation: orientation as Orientation }
      );
      const blob = new Blob([bytes.slice()], { type: "application/pdf" });
      downloadBlob(blob, "scan.pdf");
      track("export", { tool: "scan-enhance-export", format: "pdf", pages: ordered.length });
      const kb = Math.max(1, Math.round(blob.size / 1024));
      const ori =
        orientation === "landscape" ? t.oriLandscape : orientation === "portrait" ? t.oriPortrait : t.oriAuto;
      setPdfInfo(
        `${t.pagesReady(ordered.length)} · A4 ${ori} · ${t.margin} ${margin}mm · ${t.sizeNote(kb)}`
      );
      setPdfPhase("success");
    } catch {
      setError(t.errUnsupported);
      setPdfPhase("error");
    }
  };

  const downloadAll = async () => {
    if (pages.length === 0) return;
    const ordered = order === "desc" ? [...pages].reverse() : pages;
    track("export", { tool: "scan-enhance-export", format: "jpg", pages: ordered.length });
    for (let i = 0; i < ordered.length; i++) {
      downloadBlob(new Blob([ordered[i].jpeg.slice()], { type: "image/jpeg" }), `page-${i + 1}.jpg`);
      await new Promise((r) => window.setTimeout(r, 250));
    }
  };

  const working = scanPhase === "working" || composing;
  const state: Phase = working
    ? "working"
    : pdfPhase === "success"
      ? "success"
      : scanPhase === "success"
        ? "success"
        : scanPhase === "error" || pdfPhase === "error"
          ? "error"
          : "idle";
  const primaryLabel = composing ? t.composeWorking : pages.length === 0 ? t.composeIdle : t.composeReady;
  const progressPct = scanTotal > 0 ? Math.round((scanDone / scanTotal) * 100) : 0;

  return (
    <form
      className="tool-card vf"
      data-instrument=""
      data-state={state}
      onSubmit={(e) => e.preventDefault()}
    >
      <label
        className={`dropzone${dragOver ? " is-over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          data-tool-input="pages"
          className="file-input"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            // keep the selection: the file list stays readable afterwards and a re-pick of the same files fires again
          }}
        />
        <svg className="dropzone-icon" width="30" height="30" viewBox="0 0 26 26" fill="none" aria-hidden="true">
          <path
            d="M2 7V4a2 2 0 0 1 2-2h3M19 2h3a2 2 0 0 1 2 2v3M24 19v3a2 2 0 0 1-2 2h-3M7 24H4a2 2 0 0 1-2-2v-3"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path d="M13 7v9m0 0-3.5-3.5M13 16l3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="dropzone-title">{pages.length > 0 ? t.filesChosen(pages.length) : t.dropTitle}</span>
        <span className="dropzone-hint">{t.dropHint}</span>
        <span className="choose-file btn btn-secondary btn-sm">
          {pages.length > 0 ? t.rechoose : t.chooseFiles}
        </span>
      </label>

      {error ? (
        <p className="tool-error" role="alert">
          {error}
        </p>
      ) : null}

      <div data-capability="scan-enhance-export" data-operation="tool-spec" data-state={scanPhase} className="scan-result">
        {pages.length > 0 ? (
          <ul className="thumb-grid" data-tool-output="">
            {pages.map((p, i) => (
              <li className="thumb" key={`${p.name}-${i}`}>
                <img
                  src={p.thumbUrl}
                  alt={t.pageOf(i + 1, pages.length)}
                  width={320}
                  height={Math.max(1, Math.round((320 / p.width) * p.height))}
                />
                <span className="thumb-label">{t.pageOf(i + 1, pages.length)}</span>
                <button
                  type="button"
                  className="thumb-remove"
                  aria-label={t.ariaRemove(p.name)}
                  onClick={() => removePage(i)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="result-wait">{t.resultWait}</p>
        )}
        {scanPhase === "working" ? (
          <div className="tool-progress">
            <div
              className="progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={scanTotal || 1}
              aria-valuenow={scanDone}
              aria-label={t.detecting}
            >
              <i style={{ width: `${progressPct}%` }} />
            </div>
            <span>{scanLabel}</span>
          </div>
        ) : null}
        {pages.length > 0 ? (
          <div className="tool-actions">
            <button type="button" className="btn btn-secondary" onClick={downloadAll}>
              {t.downloadAll}
            </button>
          </div>
        ) : null}
      </div>

      <div data-capability="images-to-pdf" data-operation="tool-spec" data-state={pdfPhase} className="pdf-settings">
        <details
          className="more-options"
          open={openMore}
          onToggle={(e) => setOpenMore((e.target as HTMLDetailsElement).open)}
        >
          <summary>
            {t.moreOptions} · {t.settingsTitle}
          </summary>
          <div className="settings-row">
            <label>
              {t.order}
              <select data-tool-input="forder" title={`${t.order} (forder)`} value={order} onChange={(e) => setOrder(e.target.value)}>
                <option value="asc">{t.orderAsc}</option>
                <option value="desc">{t.orderDesc}</option>
              </select>
            </label>
            <label>
              {t.orientation}
              <select data-tool-input="fori" title={`${t.orientation} (fori)`} value={orientation} onChange={(e) => setOrientation(e.target.value)}>
                <option value="auto">{t.oriAuto}</option>
                <option value="portrait">{t.oriPortrait}</option>
                <option value="landscape">{t.oriLandscape}</option>
              </select>
            </label>
            <label>
              {t.margin}
              <select data-tool-input="fmar" title={`${t.margin} (fmar)`} value={margin} onChange={(e) => setMargin(e.target.value)}>
                <option value="0">{t.marginNone}</option>
                <option value="10">{t.marginS}</option>
                <option value="20">{t.marginM}</option>
              </select>
            </label>
          </div>
        </details>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          data-jtbd-action=""
          aria-disabled={pages.length === 0 || composing}
          onClick={compose}
        >
          {primaryLabel}
        </button>
        {composing ? (
          <div className="tool-progress">
            <div
              className="progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={60}
              aria-label={t.composeWorking}
            >
              <i className="progress-indeterminate" />
            </div>
            <span>{t.composeWorking}</span>
          </div>
        ) : null}
        {pdfInfo ? (
          <p className="tool-result" data-tool-output="">
            {pdfInfo}
          </p>
        ) : null}
        {pdfPhase === "success" ? <p className="tool-hint">{t.resultNote}</p> : null}
      </div>
    </form>
  );
}
