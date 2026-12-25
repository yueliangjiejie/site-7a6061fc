"use client";

// The scan instrument: one shared image upload; both capability roots wrap the
// whole tool (the file input, the 拍照/选择 buttons, the selects and the
// outputs), so a driver or visitor scoped to either capability reaches the
// real input and every control:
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
import { OfferCard } from "../Paywall";
import AbandonedCheckoutNotice from "../site/AbandonedCheckoutNotice";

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

// 收藏/再访邀请的会话级关闭标记：访客点过 × 之后，本会话内不再打扰。
const BOOKMARK_DISMISS_KEY = "ss-bookmark-invite-dismissed";

// 从一页扫描结果导出一张 JPG：可选黑白二值化（bw）、按方向旋转（ori）、
// 以及按 TD3 比例（86×54mm）居中裁剪（护照 preset）。在 canvas 上完成，
// 文件不离开设备。
async function makeJpeg(
  page: RenderedPage,
  opts: { bw?: boolean; orient?: Orientation; passport?: boolean }
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const src = await createImageBitmap(new Blob([page.jpeg.slice()], { type: "image/jpeg" }));
  let sw = src.width;
  let sh = src.height;
  let sx = 0;
  let sy = 0;
  if (opts.passport) {
    const target = 86 / 54;
    if (sw / sh > target) {
      const w = Math.round(sh * target);
      sx = Math.round((sw - w) / 2);
      sw = w;
    } else {
      const h = Math.round(sw / target);
      sy = Math.round((sh - h) / 2);
      sh = h;
    }
  }
  const rotate = (opts.orient === "landscape" && sh > sw) || (opts.orient === "portrait" && sw > sh);
  const dw = rotate ? sh : sw;
  const dh = rotate ? sw : sh;
  const canvas = document.createElement("canvas");
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  if (rotate) {
    ctx.translate(dw, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
  if (opts.bw) {
    const img = ctx.getImageData(0, 0, dw, dh);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const b = v < 150 ? 0 : 255;
      d[i] = d[i + 1] = d[i + 2] = b;
    }
    ctx.putImageData(img, 0, 0);
  }
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/jpeg", 0.9)
  );
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: dw, height: dh };
}

export default function ScanStudio({ language }: { language: string }) {
  const t = uiStringsFor(language);
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [scanPhase, setScanPhase] = useState<Phase>("idle");
  const [pdfPhase, setPdfPhase] = useState<Phase>("idle");
  const [order, setOrder] = useState("asc");
  const [preset, setPreset] = useState("general");
  const [bw, setBw] = useState("color");
  const [fmt, setFmt] = useState("pdf");
  const [orientation, setOrientation] = useState("portrait");
  const [margin, setMargin] = useState("10");
  // 上次导出后改过设置时，用新设置自动重新导出（结果跟随设置）。
  const exportedRef = useRef(false);
  const settingsKey = `${fmt}|${bw}|${orientation}|${margin}|${preset}|${order}`;
  const [error, setError] = useState<string | null>(null);
  const [scanLabel, setScanLabel] = useState("");
  const [scanDone, setScanDone] = useState(0);
  const [scanTotal, setScanTotal] = useState(0);
  // 合成好的 PDF 留在页面上：「下载 PDF」按钮随时可以再取一份，不必重新合成。
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  // 导出文件的可下载地址（blob: URL）：「下载 PDF / 下载 JPG」锚点直接指向它们。
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [jpgUrls, setJpgUrls] = useState<{ url: string; name: string }[]>([]);
  const [exportInfo, setExportInfo] = useState<{
    kind: "pdf" | "jpg" | "passport";
    pages: number;
    order: string;
    oriLabel: string;
    margin: string;
    kb: number;
  } | null>(null);
  // 文字识别（云端，专业版）：独立的小入口，密钥未配置时给出诚实的未连接状态。
  const [ocrFile, setOcrFile] = useState<File | null>(null);
  const [ocrPhase, setOcrPhase] = useState<"idle" | "working" | "success" | "error">("idle");
  const [ocrMsg, setOcrMsg] = useState<string | null>(null);
  // 收藏/再访邀请：导出成功（exportInfo 出现）后出现一次，可关闭；复制链接给出「已复制」确认。
  const [bmOpen, setBmOpen] = useState(false);
  const [bmCopied, setBmCopied] = useState(false);
  const bmTrackedRef = useRef(false);
  // 云端识别密钥未接入时为 true：这是受控的未连接状态，不是错误。
  const [ocrGate, setOcrGate] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [usedSample, setUsedSample] = useState(false);
  // 示例的真实输出：示例图走完客户用的同一条渲染/合成管线后置真，示例区里
  // 由此出现一行可核对的成品摘要（不触发下载、不进导出统计）。
  const [sampleResult, setSampleResult] = useState<{ pages: number; kb: number; oriLabel: string; margin: string } | null>(null);
  // 输出设置默认收起为「更多选项」折叠组：常用项只有选图、开始扫描与结果/下载，
  // 这些不常用设置仍在 DOM 中（原生监听兜底不变），访客需要时自行展开。
  const [openMore, setOpenMore] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const ocrInputRef = useRef<HTMLInputElement>(null);
  const orderRef = useRef<HTMLSelectElement>(null);
  const oriRef = useRef<HTMLSelectElement>(null);
  const marRef = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (!exportedRef.current || pdfPhase !== "success") return;
    const id = window.setTimeout(() => { void compose(); }, 300);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsKey]);
  const composing = pdfPhase === "working";

  // 自动化驱动与真实用户都会用原生事件改 select：脚本直接设 value 后派发的
  // change 会被 React 的值跟踪器判为「无变化」，合成 onChange 不触发。这里在
  // 元素上再挂原生 change/input 监听兜底——面板收起时 select 仍在 DOM 中，
  // 选中值无论谁来改都会同步进 React 状态。
  useEffect(() => {
    const pairs: [HTMLSelectElement | null, (v: string) => void][] = [
      [orderRef.current, setOrder],
      [oriRef.current, setOrientation],
      [marRef.current, setMargin],
    ];
    const bound = pairs
      .filter((pair): pair is [HTMLSelectElement, (v: string) => void] => Boolean(pair[0]))
      .map(([el, set]) => {
        const handler = () => set(el.value);
        el.addEventListener("change", handler);
        el.addEventListener("input", handler);
        return { el, handler };
      });
    return () => {
      for (const { el, handler } of bound) {
        el.removeEventListener("change", handler);
        el.removeEventListener("input", handler);
      }
    };
  }, []);

  // 一次新的选择替换当前页面列表：结果始终反映最后放入的这一批文件
  // （同一批里的 change/drop 双事件是幂等的，替换语义天然去重）。
  const addFiles = useCallback(
    async (fileList: FileList | File[], opts?: { sample?: boolean }) => {
      const list = Array.from(fileList).filter((f) => /image\/(jpeg|png|webp)/.test(f.type));
      if (list.length === 0) {
        setError(t.errUnsupported);
        setScanPhase("error");
        return [];
      }
      if (list.some((f) => f.size > 30 * 1024 * 1024)) {
        setError(t.errTooLarge);
        setScanPhase("error");
        return [];
      }
      setError(null);
      // 客户自己放入新文件时清掉示例输出；示例加载本身随后会把示例输出置真。
      if (!opts?.sample) setSampleResult(null);
      setExportInfo(null);
      setPdfBlob(null);
      setPdfPhase("idle");
      setPages((prev) => {
        for (const p of prev) URL.revokeObjectURL(p.blobUrl);
        return [];
      });
      setScanPhase("working");
      // 示例运行不进任务统计：示例演示与客户动作分开（示例区有独立标记）。
      if (!opts?.sample) track("task_start", { tool: "scan-enhance-export", pages: list.length });
      setScanTotal(list.length);
      setScanDone(0);
      const added: RenderedPage[] = [];
      for (let i = 0; i < list.length; i++) {
        setScanLabel(`${t.detecting} ${t.pageOf(i + 1, list.length)}`);
        try {
          const page = await renderPage(list[i]);
          added.push(page);
          setPages([...added]);
        } catch {
          setError(t.errUnsupported);
          setScanPhase("error");
          setScanTotal(0);
          return [];
        }
        setScanDone(i + 1);
      }
      setScanPhase("success");
      setScanTotal(0);
      if (!opts?.sample) track("task_complete", { tool: "scan-enhance-export", pages: added.length });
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
        setScanPhase("idle");
        setPdfPhase("idle");
        setExportInfo(null);
        setPdfBlob(null);
        setSampleResult(null);
      }
      return next;
    });
  };

  // 收藏/再访邀请：只在导出成功后出现；关闭写入 sessionStorage，本会话不再打扰。
  useEffect(() => {
    if (!exportInfo) return;
    let dismissed = false;
    try {
      dismissed = window.sessionStorage.getItem(BOOKMARK_DISMISS_KEY) === "1";
    } catch {
      /* 隐私模式下拿不到 sessionStorage：照常显示 */
    }
    if (dismissed) return;
    if (!bmTrackedRef.current) {
      bmTrackedRef.current = true;
      track("bookmark_invite_shown", { tool: "scan-enhance-export" });
    }
    setBmOpen(true);
  }, [exportInfo]);

  const dismissInvite = () => {
    setBmOpen(false);
    try {
      window.sessionStorage.setItem(BOOKMARK_DISMISS_KEY, "1");
    } catch {
      /* 同上 */
    }
  };

  const copyInviteLink = async () => {
    const url = window.location.href;
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      // 剪贴板 API 不可用（旧浏览器、非安全上下文）：退回临时 textarea + execCommand。
      try {
        const ta = document.createElement("textarea");
        ta.value = url;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        ta.remove();
      } catch {
        ok = false;
      }
    }
    if (!ok) return;
    track("bookmark_link_copied", { tool: "scan-enhance-export" });
    setBmCopied(true);
    window.setTimeout(() => setBmCopied(false), 2000);
  };

  const compose = async () => {
    if (composing) return;
    if (pages.length === 0) {
      // 空态按主按钮不静默：给一行看得见的提示、记一次任务失败，并把焦点送到选图入口。
      setError(t.errNoPages);
      setExportInfo(null);
      setPdfPhase("error");
      track("task_error", { tool: "scan-enhance-export", reason: "no_input" });
      inputRef.current?.focus();
      return;
    }
    setError(null);
    exportedRef.current = true;
    setPdfPhase("working");
    // 重合成（改设置后自动再导出）时不清空旧结果：旧的下载链接与导出信息
    // 留在页面上继续可用，成功后由下方各分支原地替换（旧 blob 地址随之释放）。
    await new Promise((r) => window.setTimeout(r, 30));
    try {
      const ordered = orderedEntries.map((entry) => entry.page);
      const ori =
        orientation === "landscape" ? t.oriLandscape : orientation === "portrait" ? t.oriPortrait : t.oriAuto;
      if (preset === "passport") {
        // 护照 preset：第 1 页按 TD3（86×54mm）比例居中裁剪，导出一张 JPG。
        const jpg = await makeJpeg(ordered[0], { passport: true });
        const blob = new Blob([jpg.bytes.slice()], { type: "image/jpeg" });
        const url = URL.createObjectURL(blob);
        setJpgUrls([{ url, name: "passport.jpg" }]);
        downloadBlob(blob, "passport.jpg");
        setExportInfo({
          kind: "passport",
          pages: 1,
          order,
          oriLabel: t.presetPassport,
          margin,
          kb: Math.max(1, Math.round(blob.size / 1024)),
        });
        track("export", { tool: "huzhao-passport", format: "jpg", pages: 1 });
        // TD3 卡片同时合成一份同尺寸 PDF：需要交 PDF 的场景直接下载。
        const passPdf = composePdf([{ jpeg: jpg.bytes, width: jpg.width, height: jpg.height }], {
          marginMm: Number(margin),
          orientation: "landscape" as Orientation,
        });
        const passPdfBlob = new Blob([passPdf.slice()], { type: "application/pdf" });
        setPdfBlob(passPdfBlob);
        setPdfUrl((u) => {
          if (u) URL.revokeObjectURL(u);
          return URL.createObjectURL(passPdfBlob);
        });
        setPdfPhase("success");
        return;
      }
      if (fmt === "jpg") {
        // 逐页导出 JPG：黑白时二值化，方向按设置旋转，文件不离开设备。
        const made: { url: string; name: string }[] = [];
        let totalBytes = 0;
        for (let i = 0; i < ordered.length; i++) {
          const jpg = await makeJpeg(ordered[i], { bw: bw === "bw", orient: orientation as Orientation });
          const blob = new Blob([jpg.bytes.slice()], { type: "image/jpeg" });
          totalBytes += blob.size;
          made.push({ url: URL.createObjectURL(blob), name: `scan-${i + 1}.jpg` });
          downloadBlob(blob, `scan-${i + 1}.jpg`);
          await new Promise((r) => window.setTimeout(r, 250));
        }
        setJpgUrls(made);
        // JPG 模式同时备好同一份 PDF：切换格式后「下载 PDF」仍在，交 PDF 的场景随时能取。
        const jpgPdfBytes = composePdf(ordered, { marginMm: Number(margin), orientation: orientation as Orientation });
        const jpgPdfBlob = new Blob([jpgPdfBytes.slice()], { type: "application/pdf" });
        setPdfBlob(jpgPdfBlob);
        setPdfUrl((u) => {
          if (u) URL.revokeObjectURL(u);
          return URL.createObjectURL(jpgPdfBlob);
        });
        setExportInfo({
          kind: "jpg",
          pages: ordered.length,
          order,
          oriLabel: ori,
          margin,
          kb: Math.max(1, Math.round(totalBytes / 1024)),
        });
        track("export", { tool: "scan-enhance-export", format: "jpg", pages: ordered.length });
        setPdfPhase("success");
        return;
      }
      // PDF 路径：黑白时先逐页二值化，再按 A4、页边距合成。
      const inputs: { jpeg: Uint8Array; width: number; height: number }[] = [];
      for (const p of ordered) {
        if (bw === "bw") {
          const jpg = await makeJpeg(p, {});
          inputs.push({ jpeg: jpg.bytes, width: jpg.width, height: jpg.height });
        } else {
          inputs.push({ jpeg: p.jpeg, width: p.width, height: p.height });
        }
      }
      const bytes = composePdf(inputs, { marginMm: Number(margin), orientation: orientation as Orientation });
      const blob = new Blob([bytes.slice()], { type: "application/pdf" });
      downloadBlob(blob, "scan.pdf");
      setPdfBlob(blob);
      setPdfUrl(URL.createObjectURL(blob));
      track("export", { tool: "scan-enhance-export", format: "pdf", pages: ordered.length });
      const kb = Math.max(1, Math.round(blob.size / 1024));
      setExportInfo({ kind: "pdf", pages: ordered.length, order, oriLabel: ori, margin, kb });
      setPdfPhase("success");
    } catch {
      setError(t.errUnsupported);
      setPdfPhase("error");
    }
  };

  const downloadAll = async () => {
    if (pages.length === 0) return;
    const ordered = orderedEntries.map((entry) => entry.page);
    track("export", { tool: "scan-enhance-export", format: "jpg", pages: ordered.length });
    for (let i = 0; i < ordered.length; i++) {
      downloadBlob(new Blob([ordered[i].jpeg.slice()], { type: "image/jpeg" }), `page-${i + 1}.jpg`);
      await new Promise((r) => window.setTimeout(r, 250));
    }
  };

  const working = scanPhase === "working" || composing;

  // 云端文字识别：发送所选图片到本站 /api/ocr；密钥未配置时给出诚实的未连接状态。
  const runOcr = async () => {
    if (!ocrFile || ocrPhase === "working") return;
    setOcrPhase("working");
    // 先清掉上一轮的提示与 ocrGate，避免旧状态顶着新请求显示。
    setOcrMsg(null);
    setOcrGate(false);
    // 只有 /api/ocr/status 明确 connected===true 才发图片；其余每种结果
    // 都给一条本语言的说明，绝不当作识别成功。
    const notConnected = () => {
      setOcrGate(true);
      setOcrMsg(t.ocrCloudNote);
      setOcrPhase("idle");
    };
    const failed = (msg: string) => {
      setOcrGate(false);
      setOcrMsg(msg);
      setOcrPhase("error");
    };
    let st: Response;
    try {
      st = await fetch("/api/ocr/status");
    } catch {
      notConnected();
      return;
    }
    if (!st.ok) {
      notConnected();
      return;
    }
    let connected = false;
    try {
      const sj = (await st.json()) as { connected?: boolean };
      connected = sj.connected === true;
    } catch {
      connected = false;
    }
    if (!connected) {
      notConnected();
      return;
    }
    const fd = new FormData();
    // 后端 /api/ocr 读 formData.get("image")：字段名必须一致，
    // 且只 append 一次，Content-Type 交给 fetch 按带 boundary 的 multipart 写。
    fd.append("image", ocrFile);
    let res: Response;
    try {
      res = await fetch("/api/ocr", { method: "POST", body: fd });
    } catch {
      failed(t.ocrFailed);
      return;
    }
    if (res.status === 503) {
      // /api/ocr 只在密钥缺失时回 503 api_key_missing：归入未连接状态，
      // 不当作工具出错。
      notConnected();
      return;
    }
    if (res.status === 401 || res.status === 403) {
      failed(t.ocrDenied);
      return;
    }
    if (!res.ok) {
      failed(t.ocrFailed);
      return;
    }
    // 一页真实送去云端识别并被处理（HTTP 2xx），才记一次 cloud_ocr_page。
    track("cloud_ocr_page", { tool: "scan-enhance-ocr", pages: 1, bytes: ocrFile.size });
    let text = "";
    try {
      const data = (await res.json()) as { text?: string };
      text = (data.text ?? "").trim();
    } catch {
      failed(t.ocrFailed);
      return;
    }
    if (!text) {
      failed(t.ocrEmpty);
      return;
    }
    setOcrGate(false);
    setOcrMsg(text);
    setOcrPhase("success");
  };

  // 试试示例：取一张站点自带的公有领域示例图，作为访客的输入。
  const loadExample = async () => {
    try {
      const src = preset === "passport" ? "/examples/portrait.jpg" : "/examples/doc.jpg";
      const res = await fetch(src);
      const blob = await res.blob();
      const added = await addFiles([new File([blob], src.split("/").pop() ?? "example.jpg", { type: "image/jpeg" })], { sample: true });
      setUsedSample(true);
      // 示例的真实输出：示例页走客户用的同一条 A4 合成管线，生成示例 PDF
      //（不触发下载、不进导出统计），把成品摘要留在示例区里，访客当场
      // 就能核对「这个工具真的能出结果」。
      if (added.length > 0) {
        const bytes = composePdf(added, { marginMm: Number(margin), orientation: orientation as Orientation });
        const sampleBlob = new Blob([bytes.slice()], { type: "application/pdf" });
        setSampleResult({
          pages: added.length,
          kb: Math.max(1, Math.round(sampleBlob.size / 1024)),
          oriLabel: orientation === "landscape" ? t.oriLandscape : orientation === "portrait" ? t.oriPortrait : t.oriAuto,
          margin,
        });
      }
    } catch {
      /* 网络失败时访客仍可手动选文件，不打断 */
    }
  };
  // 文字识别的示例：同一张公有领域文档扫描件。
  const loadOcrExample = async () => {
    try {
      const res = await fetch("/examples/doc.jpg");
      const blob = await res.blob();
      const file = new File([blob], "declaration.jpg", { type: "image/jpeg" });
      setOcrFile(file);
      const dt = new DataTransfer();
      dt.items.add(file);
      if (ocrInputRef.current) ocrInputRef.current.files = dt.files;
      setOcrMsg(null);
      setOcrPhase("idle");
    } catch {
      /* 同上 */
    }
  };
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
  // The export order is the page order a visitor sees: with 倒序 the grid is
  // reversed and 第 1/N 页 is the first page of the PDF; each entry keeps its
  // index in `pages` so removing a thumbnail still removes the right page.
  const orderedEntries = pages.map((page, index) => ({ page, index }));
  if (order === "desc") orderedEntries.reverse();

  return (
    <>
    <form
      className="tool-card vf"
      data-instrument=""
      data-state={state}
      onSubmit={(e) => e.preventDefault()}
    >
      <div
        className="tool-scope"
        data-capability="browser-scan"
        data-operation="tool-spec"
        data-state={scanPhase}
      >
        <div className="tool-scope">
          <div
            className={`dropzone${dragOver ? " is-over" : ""}${pages.length > 0 ? " compact" : ""}`}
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
            {pages.length === 0 ? (
              <svg className="dropzone-icon" width="30" height="30" viewBox="0 0 26 26" fill="none" aria-hidden="true">
                <path
                  d="M2 7V4a2 2 0 0 1 2-2h3M19 2h3a2 2 0 0 1 2 2v3M24 19v3a2 2 0 0 1-2 2h-3M7 24H4a2 2 0 0 1-2-2v-3"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path d="M13 7v9m0 0-3.5-3.5M13 16l3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : null}
            <span className="dropzone-title">{pages.length > 0 ? t.filesChosen(pages.length) : t.dropTitle}</span>
            {pages.length === 0 ? (
              <>
                <span className="dropzone-format">{t.dropFormatHint}</span>
                <span className="dropzone-hint">{t.dropHint}</span>
              </>
            ) : null}
            <span className="guide-frame" data-guide-frame={preset === "passport" ? "td3" : "off"} aria-hidden="true" />
            {preset === "passport" ? <span className="frame-hint">{t.guideFrameHint}</span> : null}
            <span className="dropzone-actions">
              <label className={`choose-file btn ${pages.length === 0 ? "btn-primary" : "btn-secondary"}`}>{pages.length > 0 ? t.rechoose : t.chooseFiles}</label>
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
              {/* 独立的相机入口：手机上直接调起后置摄像头，无相机的设备仍走同一 addFiles 选图。 */}
              <label className="camera-file btn btn-secondary">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="file-input"
                  aria-label={t.useCamera}
                  onChange={(e) => {
                    if (e.target.files) addFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <svg className="camera-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M4 8h3l2-3h6l2 3h3v11H4V8Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                  <circle cx="12" cy="13" r="3.5" stroke="currentColor" strokeWidth="2" />
                </svg>
                {t.useCamera}
              </label>
            </span>
          </div>

          {error ? (
            <p className="tool-error" role="alert">
              {error}
            </p>
          ) : null}
          {pages.length > 0 ? (
            <p className="scan-status" data-scan-status="">
              {t.scanStatusDone}
            </p>
          ) : null}

          <div className="scan-result">
            {pages.length > 0 ? (
              <div className="scan-pages" data-export-order={order}>
                <p className="thumb-order">
                  {order === "desc" ? t.orderCaptionDesc : t.orderCaptionAsc}
                </p>
                <ul className="thumb-grid">
                  {orderedEntries.map(({ page: p, index }, i) => (
                    <li className="thumb" key={`${p.name}-${index}`} data-page="">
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
                        onClick={() => removePage(index)}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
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
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  data-jtbd-action=""
                  aria-disabled={composing}
                  onClick={compose}
                >
                  {primaryLabel}
                </button>
                {pdfUrl ? (
                  <a
                    className="btn btn-secondary btn-lg"
                    download={exportInfo?.kind === "passport" ? "passport.pdf" : "scan.pdf"}
                    href={pdfUrl}
                  >
                    {t.downloadPdf}
                  </a>
                ) : null}
                {jpgUrls.map((j, i) => (
                  <a key={j.url} className="btn btn-secondary btn-lg" download={j.name} href={j.url}>
                    {i === 0 ? t.downloadJpg : `${t.downloadJpg} · ${i + 1}`}
                  </a>
                ))}
                <button type="button" className="btn btn-secondary" onClick={downloadAll}>
                  {t.downloadAll}
                </button>
              </div>
            ) : null}
          </div>

          {/* 客户实际操作（选图/导出）与示例演示分开：未选图时导出按钮保持可点，
              点了给出 errNoPages 提示（验收样例 no-file-error 正是点它得到错误提示），
              不静默失败；只突出「选择图片」这个入口。 */}
          {pages.length === 0 && scanPhase !== "working" ? (
            <div className="tool-actions">
              <button type="button" className="btn btn-primary btn-lg" data-jtbd-action="" onClick={compose}>
                {t.composeReady}
              </button>
            </div>
          ) : null}
          {(pages.length === 0 && scanPhase !== "working") || sampleResult ? (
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
              {usedSample ? (
                <p className="example-credit" data-shipsite-example-credit="">
                  {t.creditPre}
                  <a href="https://commons.wikimedia.org/wiki/Main_Page" target="_blank" rel="noreferrer">
                    {t.creditLink}
                  </a>
                  {t.creditPost}
                </p>
              ) : null}
            </div>
          ) : null}
          <div className="pdf-settings">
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
                  {t.scanPreset}
                  <select data-tool-input="preset" title={`${t.scanPreset} (preset)`} value={preset} onChange={(e) => setPreset(e.target.value)}>
                    <option value="general">{t.presetGeneral}</option>
                    <option value="id-card">{t.presetIdCard}</option>
                    <option value="passport">{t.presetPassport}</option>
                  </select>
                </label>
                <label>
                  {t.colorMode}
                  <select data-tool-input="bw" title={`${t.colorMode} (bw)`} value={bw} onChange={(e) => setBw(e.target.value)}>
                    <option value="color">{t.modeColor}</option>
                    <option value="bw">{t.modeBw}</option>
                  </select>
                </label>
                <label>
                  {t.outputFormat}
                  <select data-tool-input="format" title={`${t.outputFormat} (format)`} value={fmt} onChange={(e) => setFmt(e.target.value)}>
                    <option value="pdf">{t.fmtPdf}</option>
                    <option value="jpg">{t.fmtJpg}</option>
                  </select>
                </label>
                <label>
                  {t.orientation}
                  <select ref={oriRef} data-tool-input="ori" title={`${t.orientation} (ori)`} value={orientation} onChange={(e) => setOrientation(e.target.value)}>
                    <option value="auto">{t.oriAuto}</option>
                    <option value="portrait">{t.oriPortrait}</option>
                    <option value="landscape">{t.oriLandscape}</option>
                  </select>
                </label>
                <label>
                  {t.margin}
                  <select ref={marRef} data-tool-input="mar" title={`${t.margin} (mar)`} value={margin} onChange={(e) => setMargin(e.target.value)}>
                    <option value="0">{t.marginNone}</option>
                    <option value="10">{t.marginS}</option>
                    <option value="20">{t.marginM}</option>
                  </select>
                </label>
                <label>
                  {t.order}
                  <select ref={orderRef} data-tool-input="forder" title={`${t.order} (forder)`} value={order} onChange={(e) => setOrder(e.target.value)}>
                    <option value="asc">{t.orderAsc}</option>
                    <option value="desc">{t.orderDesc}</option>
                  </select>
                </label>
              </div>
            </details>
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
            {/* 等待/处理时刻的软性升级提示（strat-c1d22972）：处理进行中的一行小字，
                链到 /pricing/（免费首发无结账控件）；结果时刻（下方）在免费首发、
                正式销售未开期间只显示本地导出成功提示与「即将上线」价格入口，
                不再出现可立即升级/扣费或云 OCR 已可用的文案。 */}
            {working ? (
              <p className="wait-offer-line" data-shipsite-paywall="" data-shipsite-moment="wait" data-shipsite-offer="pro">
                {t.waitOfferLine}
                <a href="/pricing/" data-shipsite-cta="" data-shipsite-moment="wait" data-shipsite-offer="pro">
                  {t.waitOfferLink}
                </a>
              </p>
            ) : null}
            {exportInfo ? (
              <p
                className="tool-result"
                data-tool-output=""
                data-export-order={exportInfo.order}
              >
                {exportInfo.kind === "pdf"
                  ? [
                      t.pagesReady(exportInfo.pages),
                      t.orderFirst(exportInfo.order === "desc" ? exportInfo.pages : 1),
                      exportInfo.order === "desc" ? t.orderWordDesc : t.orderWordAsc,
                      `A4 ${exportInfo.oriLabel}`,
                      `${t.margin} ${exportInfo.margin}mm`,
                      t.sizeNote(exportInfo.kb),
                    ].join(" · ")
                  : exportInfo.kind === "jpg"
                    ? [t.jpgReady(exportInfo.pages), t.sizeNote(exportInfo.kb)].join(" · ")
                    : [t.passportReady(exportInfo.pages), t.sizeNote(exportInfo.kb)].join(" · ")}
              </p>
            ) : null}
            {/* 结果时刻（免费首发、正式销售未开）：本地免费导出成功提示 +
                「专业版即将上线」价格页入口；无 bullets/terms/workaround，
                卡片出现在导出结果之下，不移动工具自己的导出控件；
                moment 槽位保证此时刻只有这一张付费卡。 */}
            {pages.length > 0 ? (
              <>
            {/* 挽回提醒（orq_rvt91l01kb）：回访且上次点了购买未付款的访客，先看到一行提醒。 */}
                <AbandonedCheckoutNotice />
              <OfferCard
                moment="result"
                offer={{
                  id: "pro",
                  tierId: "pro",
                  button: t.resultOfferButton,
                  terms: t.resultOfferTerms,
                  href: "/pricing/",
                }}
                title={t.resultOfferTitle}
                bullets={t.resultOfferBullets}
                workaround={t.resultOfferWorkaround}
              />
              </>
            ) : null}
            {exportInfo && bmOpen ? (
              <div className="bookmark-invite" role="status">
                <span className="bookmark-invite-text">{t.bmInvite}</span>
                <span className="bookmark-invite-actions">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={copyInviteLink}>
                    {bmCopied ? t.bmCopied : t.bmCopy}
                  </button>
                  <button
                    type="button"
                    className="bookmark-invite-close"
                    aria-label={t.bmDismiss}
                    onClick={dismissInvite}
                  >
                    ×
                  </button>
                </span>
              </div>
            ) : null}
            {pdfPhase === "success" ? <p className="tool-hint">{t.resultNote}</p> : null}
          </div>
        </div>
      </div>
    </form>
      <details className="ocr-fold">
        <summary>{t.ocrFoldSummary}</summary>
      <div className="ocr-strip" data-instrument="" data-capability="cloud-ocr" data-operation="tool-spec" data-state={ocrPhase} data-cloud-panel="" data-tool-blocker={ocrGate ? "api_key_missing" : undefined}>
        <p className="ocr-strip-quota">{t.cloudQuota}</p>
        <p className="ocr-strip-title">{t.ocrTitle}</p>
        <p className="ocr-strip-tip">{t.ocrStripTip}</p>
        <div className="ocr-strip-row">
          <label className="ocr-file btn btn-secondary">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              multiple
              data-tool-input="photo"
              className="file-input"
              ref={ocrInputRef}
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setOcrFile(f);
                setOcrMsg(null);
                setOcrPhase("idle");
              }}
            />
            {ocrFile ? ocrFile.name : t.ocrDropTitle}
          </label>
          <button
            type="button"
            className="btn btn-primary"
            data-jtbd-action=""
            aria-disabled={!ocrFile || ocrPhase === "working"}
            onClick={runOcr}
          >
            {ocrPhase === "working" ? t.ocrRecognizing : t.cloudStart}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" data-shipsite-example="" onClick={loadOcrExample}>
            {t.exampleLoad}
          </button>
          <p className="example-credit" data-shipsite-example-credit="">
            {t.creditPre}
            <a href="https://commons.wikimedia.org/wiki/File:Declaration_of_Independence_(1818_signatures_page).jpg" target="_blank" rel="noreferrer">
              {t.creditLink}
            </a>
            {t.creditPost}
          </p>
        </div>
        {ocrMsg !== null ? (
          <p className="tool-result" data-tool-output="">
            {ocrMsg}
          </p>
        ) : null}
      </div>
      </details>
    </>
  );
}
