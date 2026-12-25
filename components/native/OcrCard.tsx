"use client";

// 文字识别 (ocr-text): local OCR with tesseract.js (chi_sim + eng). The tool
// promise is 文档图片: images only — a PDF (or any non-image) is rejected
// before the engine loads with the scoped guidance line, never the generic
// engine-error state. Nothing is uploaded; the cloud lane in the backend
// contract is a pro feature and carries its not-connected line here.

import { useEffect, useRef, useState } from "react";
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

export default function OcrCard({ language, heading }: { language: string; heading?: string }) {
  const t = uiStringsFor(language);
  const [phase, setPhase] = useState<Phase>("idle");
  const [chosen, setChosen] = useState<{ name: string; size: number } | null>(null);
  // 页面图像预览：承诺是「页面图像旁」出现可编辑文本，识别结果要挨着原图。
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const [text, setText] = useState("");
  const [page, setPage] = useState<{ i: number; n: number } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  // 示例的真实输出：示例图走完客户用的同一条识别管线后置真，示例区里
  // 由此出现一行可核对的成品摘要（不计入任务统计）。
  const [sampleRun, setSampleRun] = useState(false);
  const fileRef = useRef<File | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // 首次交互前空闲时预取识别引擎（约 8 MB，同源托管），让首张小图的识别在秒级完成。
  useEffect(() => {
    const idle = (window as { requestIdleCallback?: (f: () => void) => number }).requestIdleCallback;
    const start = () => void getWorker().catch(() => {});
    if (idle) idle(start); else window.setTimeout(start, 1200);
  }, []);
  const working = phase === "working";

  // 试试示例：取一张站点自带的公有领域示例图，作为访客的输入。
  const loadExample = async () => {
    try {
      const res = await fetch("/examples/doc.jpg");
      const blob = await res.blob();
      pick(new File([blob], "doc.jpg", { type: "image/jpeg" }));
      // 示例的真实输出：示例图走客户用的同一条识别管线（不计入任务统计），
      // 识别文本出现在右侧输出面板，示例区里另留一行可核对的摘要。
      await run({ sample: true });
    } catch {
      /* 网络失败时访客仍可手动选文件 */
    }
  };

  const pick = (file: File | undefined | null) => {
    if (!file) return;
    // 按页面承诺如实收窄：只识别 JPG/PNG/WebP 图片。PDF 等不支持的文件在运行
    // 之前拒收，给本工具自己的提示行（不是通用引擎错误状态），工具保持可用。
    if (file.type === "application/pdf") {
      setError(t.ocrErrPdf);
      setPhase("idle");
      return;
    }
    if (!/image\/(jpeg|png|webp)/.test(file.type) || file.size > 60 * 1024 * 1024) {
      setError(t.ocrErrUnsupported);
      setPhase("idle");
      return;
    }
    setError(null);
    setText("");
    setPhase("idle");
    // 访客自己换图时清掉旧的示例摘要；示例加载本身随后会把示例输出置真。
    setSampleRun(false);
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const url = URL.createObjectURL(file);
    previewRef.current = url;
    setPreviewUrl(url);
    fileRef.current = file;
    setChosen({ name: file.name, size: file.size });
  };

  const run = async (opts?: { sample?: boolean }) => {
    const file = fileRef.current;
    if (!file || working) {
      if (!file) {
        // 空态按主按钮不静默：给一行看得见的提示，并把焦点送到选图入口。
        setError(t.errNoDoc);
        setPhase("error");
        inputRef.current?.focus();
      }
      return;
    }
    if (!/image\/(jpeg|png|webp)/.test(file.type)) {
      // 二次防线：进入引擎前再查一次类型，非图片如实拒收。
      setError(file.type === "application/pdf" ? t.ocrErrPdf : t.ocrErrUnsupported);
      setPhase("idle");
      return;
    }
    setError(null);
    setPhase("working");
    setNote(t.ocrLoadingEngine);
    // 示例运行不进任务统计：示例演示与客户动作分开（示例区有独立标记）。
    if (!opts?.sample) track("task_start", { tool: "ocr-text", kind: "image" });
    try {
      await getWorker();
      setNote(null);
      setPage({ i: 1, n: 1 });
      const pageText = await ocrCanvas(await imageCanvas(file));
      setText(pageText);
      setPhase("success");
      if (opts?.sample) setSampleRun(true);
      else track("task_complete", { tool: "ocr-text", pages: 1 });
    } catch {
      setError(t.ocrErrEngine);
      setPhase("error");
    } finally {
      setPage(null);
    }
  };

  const clear = () => {
    fileRef.current = null;
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
    }
    setPreviewUrl(null);
    setChosen(null);
    setText("");
    setPhase("idle");
    setError(null);
    setNote(null);
    setSampleRun(false);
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
      data-capability="browser-ocr"
      data-operation="tool-spec"
      data-state={phase}
    >
      <h2 className="ocr-heading">{heading ?? t.ocrTitle}</h2>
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
            accept="image/jpeg,image/png,image/webp"
            data-tool-input="document"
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
          aria-disabled={working}
          onClick={() => run()}
        >
          {working ? t.ocrRecognizing : chosen ? t.ocrStartReady : t.ocrStartIdle}
        </button>
        <div className="example-row" data-product-demo="public-sample">
          <button type="button" className="btn btn-secondary btn-sm" data-shipsite-example="" data-demo-sample="" onClick={() => loadExample()}>
            {t.exampleLoad}
          </button>
          {/* 示例输出始终可见：运行前是说明，运行后是真实识别字数。 */}
          <p className="tool-result example-result" data-demo-result="">
            {sampleRun ? t.ocrDone(text.length) : t.exampleHint}
          </p>
          <p className="example-credit" data-shipsite-example-credit="">
            {t.creditPre}
            <a href="https://commons.wikimedia.org/wiki/Main_Page" target="_blank" rel="noreferrer">
              {t.creditLink}
            </a>
            {t.creditPost}
          </p>
        </div>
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

      <div className="ocr-output-col" data-ocr-panel="" data-state={phase}>
        <div className="ocr-output" data-tool-output="">
          {previewUrl ? (
            <figure className="ocr-page-frame">
              <img src={previewUrl} alt={t.ocrPageOf(1, 1)} />
            </figure>
          ) : null}
          <textarea
            className="field textarea-field"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t.ocrHint}
            aria-label={t.ocrHint}
            data-ocr-text=""
            rows={6}
            spellCheck={false}
          />
          <p className="ocr-status" data-ocr-status="">
            {phase === "success" ? t.ocrDone(text.length) : ""}
          </p>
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
      </div>
      <p className="small-note">{t.ocrCloudNote}</p>
    </section>
  );
}
