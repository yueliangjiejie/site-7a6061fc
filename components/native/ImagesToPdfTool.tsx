"use client";

// The images-to-pdf tool, standalone for /image-to-pdf/: pick several images,
// set page order / orientation / margin, compose one PDF and download it.
// Same engine and hooks as the home instrument: crop/enhance on canvas
// (lib/imaging.ts), the PDF composed byte-by-byte (lib/pdf-compose.ts);
// files never leave the device.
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

export default function ImagesToPdfTool({ language }: { language: string }) {
  const t = uiStringsFor(language);
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [order, setOrder] = useState("asc");
  const [orientation, setOrientation] = useState("portrait");
  const [margin, setMargin] = useState("10");
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [result, setResult] = useState<{ pages: number; kb: number; oriLabel: string; margin: string } | null>(null);
  // 示例的真实输出：示例加载后用同一条合成管线生成的成品摘要，留在示例区内供访客核对。
  const [sampleResult, setSampleResult] = useState<{ pages: number; kb: number; oriLabel: string; margin: string } | null>(null);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const working = phase === "working";
  const orderedEntries = pages.map((page, index) => ({ page, index }));
  if (order === "desc") orderedEntries.reverse();

  const addFiles = useCallback(
    async (fileList: FileList | File[], opts?: { sample?: boolean }) => {
      const list = Array.from(fileList).filter((f) => /image\/(jpeg|png|webp)/.test(f.type));
      if (list.length === 0) {
        setError(t.errUnsupported);
        setPhase("error");
        return [];
      }
      if (list.some((f) => f.size > 30 * 1024 * 1024)) {
        setError(t.errTooLarge);
        setPhase("error");
        return [];
      }
      setError(null);
      setResult(null);
      // 访客自己上传时清掉旧的示例结果；示例加载时保留它后面的示例输出。
      if (!opts?.sample) setSampleResult(null);
      setPdfBlob(null);
      setPhase("working");
      track("task_start", { tool: "images-to-pdf", pages: list.length });
      setTotal(list.length);
      setDone(0);
      const added: RenderedPage[] = [];
      for (let i = 0; i < list.length; i++) {
        setLabel(`${t.detecting} ${t.pageOf(i + 1, list.length)}`);
        try {
          added.push(await renderPage(list[i]));
          setPages([...added]);
        } catch {
          setError(t.errUnsupported);
          setPhase("error");
          setTotal(0);
          return [];
        }
        setDone(i + 1);
      }
      setPhase("success");
      setTotal(0);
      track("task_complete", { tool: "images-to-pdf", pages: added.length });
      return added;
    },
    [t]
  );

  const removePage = (index: number) => {
    setPages((prev) => {
      const gone = prev[index];
      if (gone) URL.revokeObjectURL(gone.blobUrl);
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) {
        setPhase("idle");
        setResult(null);
        setSampleResult(null);
        setPdfBlob(null);
      }
      return next;
    });
  };

  const compose = async () => {
    if (working) return;
    if (pages.length === 0) {
      setError(t.errNoPages);
      setResult(null);
      setPhase("idle");
      track("task_error", { tool: "images-to-pdf", reason: "no_input" });
      inputRef.current?.focus();
      return;
    }
    setError(null);
    setPhase("working");
    await new Promise((r) => window.setTimeout(r, 30));
    try {
      const ordered = orderedEntries.map((entry) => entry.page);
      const bytes = composePdf(
        ordered.map((p) => ({ jpeg: p.jpeg, width: p.width, height: p.height })),
        { marginMm: Number(margin), orientation: orientation as Orientation }
      );
      const blob = new Blob([bytes.slice()], { type: "application/pdf" });
      downloadBlob(blob, "images.pdf");
      setPdfBlob(blob);
      track("export", { tool: "images-to-pdf", format: "pdf", pages: ordered.length });
      const kb = Math.max(1, Math.round(blob.size / 1024));
      const oriLabel =
        orientation === "landscape" ? t.oriLandscape : orientation === "portrait" ? t.oriPortrait : t.oriAuto;
      setResult({ pages: ordered.length, kb, oriLabel, margin });
      setPhase("success");
    } catch {
      setError(t.errUnsupported);
      setPhase("error");
    }
  };

  const loadExample = async () => {
    try {
      const files = await Promise.all(
        ["/examples/doc.jpg", "/examples/portrait.jpg"].map(async (p, i) => {
          const res = await fetch(p);
          const blob = await res.blob();
          return new File([blob], `sample-${i + 1}.jpg`, { type: "image/jpeg" });
        }),
      );
      const dt = new DataTransfer();
      files.forEach((f) => dt.items.add(f));
      if (inputRef.current) inputRef.current.files = dt.files;
      const added = await addFiles(files, { sample: true });
      // 示例的真实输出：示例图走完客户用的同一条合成管线，生成示例 PDF
      // （不触发下载、不进导出统计），把成品摘要留在示例区里，访客当场
      // 就能核对「这个工具真的能出结果」。
      if (added.length > 0) {
        const bytes = composePdf(
          added.map((p) => ({ jpeg: p.jpeg, width: p.width, height: p.height })),
          { marginMm: Number(margin), orientation: orientation as Orientation }
        );
        const blob = new Blob([bytes.slice()], { type: "application/pdf" });
        const kb = Math.max(1, Math.round(blob.size / 1024));
        setSampleResult({
          pages: added.length,
          kb,
          oriLabel:
            orientation === "landscape" ? t.oriLandscape : orientation === "portrait" ? t.oriPortrait : t.oriAuto,
          margin,
        });
      }
    } catch {
      /* 示例拉取失败时保持当前状态 */
    }
  };

  const progressPct = total > 0 ? Math.round((done / total) * 100) : 0;
  const primaryLabel = working ? t.composeWorking : pages.length === 0 ? t.composeIdle : t.composeReady;
  const state: Phase = working ? "working" : result ? "success" : phase;

  return (
    <form className="tool-card vf" data-instrument="" data-state={state} onSubmit={(e) => e.preventDefault()}>
      <div className="tool-scope" data-capability="images-to-pdf" data-operation="tool-spec" data-state={phase}>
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
            data-tool-input="source"
            className="file-input"
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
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
          <span className="choose-file btn btn-secondary btn-sm">{pages.length > 0 ? t.rechoose : t.chooseFiles}</span>
        </label>

        {error ? (
          <p className="tool-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="scan-result">
          {pages.length > 0 ? (
            <div className="scan-pages" data-tool-output="" data-export-order={order}>
              <p className="thumb-order">{order === "desc" ? t.orderCaptionDesc : t.orderCaptionAsc}</p>
              <ul className="thumb-grid">
                {orderedEntries.map(({ page: p, index }, i) => (
                  <li className="thumb" key={`${p.name}-${index}`}>
                    <img
                      src={p.thumbUrl}
                      alt={t.pageOf(i + 1, pages.length)}
                      width={320}
                      height={Math.max(1, Math.round((320 / p.width) * p.height))}
                    />
                    <span className="thumb-label">{t.pageOf(i + 1, pages.length)}</span>
                    <button type="button" className="thumb-remove" aria-label={t.ariaRemove(p.name)} onClick={() => removePage(index)}>
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {phase === "working" && total > 0 ? (
            <div className="tool-progress">
              <div
                className="progress"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={total || 1}
                aria-valuenow={done}
                aria-label={t.detecting}
              >
                <i style={{ width: `${progressPct}%` }} />
              </div>
              <span>{label}</span>
            </div>
          ) : null}
          <details className="more-options">
            <summary>{t.moreOptions}</summary>
            <div className="pdf-settings">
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
                  <select data-tool-input="ori" title={`${t.orientation} (ori)`} value={orientation} onChange={(e) => setOrientation(e.target.value)}>
                    <option value="auto">{t.oriAuto}</option>
                    <option value="portrait">{t.oriPortrait}</option>
                    <option value="landscape">{t.oriLandscape}</option>
                  </select>
                </label>
                <label>
                  {t.margin}
                  <select data-tool-input="mar" title={`${t.margin} (mar)`} value={margin} onChange={(e) => setMargin(e.target.value)}>
                    <option value="0">{t.marginNone}</option>
                    <option value="10">{t.marginS}</option>
                    <option value="20">{t.marginM}</option>
                  </select>
                </label>
              </div>
            </div>
          </details>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-lg"
          data-jtbd-action=""
          aria-disabled={pages.length === 0 || working}
          onClick={compose}
        >
          {primaryLabel}
        </button>
        {pdfBlob ? (
          <button type="button" className="btn btn-secondary btn-lg" data-jtbd-action="" onClick={() => downloadBlob(pdfBlob, "images.pdf")}>
            {t.downloadPdf}
          </button>
        ) : null}
        {working && total === 0 ? (
          <div className="tool-progress">
            <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={60} aria-label={t.composeWorking}>
              <i className="progress-indeterminate" />
            </div>
            <span>{t.composeWorking}</span>
          </div>
        ) : null}
        {result ? (
          <p className="tool-result" data-tool-output="">
            {[t.pagesReady(result.pages), `A4 ${result.oriLabel}`, `${t.margin} ${result.margin}mm`, t.sizeNote(result.kb)].join(" · ")}
          </p>
        ) : null}
        {phase === "success" && result ? <p className="tool-hint">{t.resultNote}</p> : null}

        <div className="example-row" data-product-demo="public-sample">
          <button type="button" className="btn btn-secondary btn-sm" data-shipsite-example="" data-demo-sample="" onClick={loadExample}>
            {t.exampleLoad}
          </button>
          {/* 示例输出始终可见：运行前是说明，运行后是真实测量值。 */}
          <p className="tool-result example-result" data-demo-result="">
            {sampleResult
              ? [t.pagesReady(sampleResult.pages), `A4 ${sampleResult.oriLabel}`, `${t.margin} ${sampleResult.margin}mm`, t.sizeNote(sampleResult.kb)].join(" · ")
              : t.exampleHint}
          </p>
          <p className="example-credit" data-shipsite-example-credit="">
            {t.itpCreditPre}
            <a href="https://commons.wikimedia.org/" target="_blank" rel="noreferrer">
              {t.creditLink}
            </a>
            {t.creditPost}
          </p>
        </div>
      </div>
    </form>
  );
}
