// Words the site's own code writes for a visitor (tool labels, states,
// errors, aria-labels). Pages pass uiStringsFor(language) into client tools
// as props; a client component never imports lib/site-config.

export type UiStrings = {
  brandName: string;
  skipToMain: string;
  menuOpen: string;
  menuClose: string;
  headerCta: string;
  footerDeviceNote: string;
  // scan instrument
  chooseFiles: string;
  dropTitle: string;
  dropHint: string;
  rechoose: string;
  filesChosen: (n: number) => string;
  settingsTitle: string;
  order: string;
  orderAsc: string;
  orderDesc: string;
  orderWordAsc: string;
  orderWordDesc: string;
  orderCaptionAsc: string;
  orderCaptionDesc: string;
  orderFirst: (n: number) => string;
  orientation: string;
  oriAuto: string;
  oriPortrait: string;
  oriLandscape: string;
  margin: string;
  marginNone: string;
  marginS: string;
  marginM: string;
  composeIdle: string;
  composeReady: string;
  composeWorking: string;
  downloadAll: string;
  resultWait: string;
  scanCardTitle: string;
  pdfCardTitle: string;
  moreOptions: string;
  trustLine: string;
  detecting: string;
  pageOf: (i: number, n: number) => string;
  pagesReady: (n: number) => string;
  sizeNote: (kb: number) => string;
  downloadPdf: string;
  resultNote: string;
  errUnsupported: string;
  errNoPages: string;
  errTooLarge: string;
  ariaRemove: (name: string) => string;
  // ocr card
  ocrChoose: string;
  ocrDropTitle: string;
  ocrDropHint: string;
  ocrStartIdle: string;
  ocrStartReady: string;
  ocrHint: string;
  ocrLoadingEngine: string;
  ocrRecognizing: string;
  ocrDone: (chars: number) => string;
  ocrCopy: string;
  ocrClear: string;
  ocrPageOf: (i: number, n: number) => string;
  ocrTitle: string;
  ocrDownloadTxt: string;
  ocrCloudNote: string;
  ocrErrEngine: string;
  ocrErrPdf: string;
  ocrErrUnsupported: string;
  ocrRemoveFile: string;
  ocrCopied: string;
  faqTitle: string;
  recommended: string;
  billingMonthly: string;
  billingYearly: string;
  billedYearly: (usd: number) => string;
  salesPaused: string;
  comingSoon: string;
  tierFreeSub: string;
  tierProSub: string;
  contactEmail: string;
  contactEmailPh: string;
  contactMessage: string;
  contactMessagePh: string;
  contactSubmit: string;
  contactIdle: string;
  contactSending: string;
  contactSent: string;
  contactError: string;
  contactRate: string;
  // sign-in and plan management
  signIn: string;
  loginUnavailable: string;
  managePlan: string;
  buyMonthly: string;
  buyYearly: string;
  freeCta: string;
  saveYearly: string;
  portalLabel: string;
  scanModeLabel: string;  scanModeAuto: string;  scanModeBw: string;  scanModeColor: string;  scanRun: string;  scanNotReady: string;  scanWorking: string;  scanPageWorking: (i: number, n: number) => string;  scanResult: (n: number, mode: string) => string;  scanExportPdf: string;  scanExportJpg: string;  scanError: string;  mergeRun: string;  mergeNotReady: string;  mergeWorking: string;  mergePageWorking: (i: number, n: number) => string;  mergeResult: (n: number, orient: string, margin: string) => string;  mergeFileNote: (n: number) => string;  mergeError: string;  marginWordNone: string;  marginWordSmall: string;  marginWordMedium: string;  marginWordLarge: string;  contactEmailLabel: string;
  contactMessageLabel: string;
  contactFailed: string;
  margins: string;

};

const zh: UiStrings = {
  brandName: "扫描工具",
  skipToMain: "跳到主要内容",
  menuOpen: "打开菜单",
  menuClose: "关闭菜单",
  headerCta: "免费开始扫描",
  footerDeviceNote: "免费层的扫描与识别都在你的浏览器内完成，文件不上传；专业版云端识别会把页面图像发送至服务器",
  chooseFiles: "选择图片",
  dropTitle: "拖放照片到这里，或点击选择",
  dropHint: "支持 JPG / PNG，可多选。免费层的扫描全程在浏览器内完成，文件不上传",
  rechoose: "重新选择",
  filesChosen: (n) => `已选 ${n} 张图片`,
  settingsTitle: "输出设置",
  order: "页序",
  orderAsc: "上传顺序",
  orderDesc: "倒序",
  orderWordAsc: "正序（asc）",
  orderWordDesc: "倒序（desc）",
  orderCaptionAsc: "页序：正序 — 导出的 PDF 按放入顺序排列（asc）",
  orderCaptionDesc: "页序：倒序 — 导出的 PDF 从最后放入的图片开始（desc）",
  orderFirst: (n) => `第 ${n} 页在前`,
  orientation: "方向",
  oriAuto: "自动",
  oriPortrait: "纵向",
  oriLandscape: "横向",
  margin: "页边距",
  marginNone: "0mm",
  marginS: "10mm",
  marginM: "20mm",
  composeIdle: "先放入图片",
  composeReady: "合成 PDF",
  composeWorking: "正在合成…",
  downloadAll: "下载全部 JPG",
  resultWait: "增强后的页面会出现在这里",
  scanCardTitle: "扫描成 PDF / JPG",
  pdfCardTitle: "图片转 PDF",
  moreOptions: "更多选项",
  trustLine: "免费 · 无水印 · 无需注册",
  detecting: "正在裁边增强…",
  pageOf: (i, n) => `第 ${i}/${n} 页`,
  pagesReady: (n) => `已合成 ${n} 页`,
  sizeNote: (kb) => `${kb} KB`,
  downloadPdf: "下载 PDF",
  resultNote: "PDF 已自动开始下载；需要逐页图片时点「下载全部 JPG」。",
  errUnsupported: "暂不支持这种文件，请选择 JPG 或 PNG 图片",
  errNoPages: "先选择要扫描的图片，再合成 PDF。",
  errTooLarge: "图片过大，请选择 30 MB 以内的图片",
  ariaRemove: (name) => `移除 ${name}`,
  ocrChoose: "选择文件",
  ocrDropTitle: "拖入要识别的扫描件或照片",
  ocrDropHint: "支持 JPG / PNG，中文与英文；免费层识别在浏览器内完成，图片不上传",
  ocrStartIdle: "放入图片后识别",
  ocrStartReady: "识别文字",
  ocrHint: "识别出的文字会出现在这里，可直接编辑、复制。",
  ocrLoadingEngine: "正在载入本地识别引擎（首次约 8 MB，之后有缓存）…",
  ocrRecognizing: "正在识别…",
  ocrDone: (chars) => `识别完成，共 ${chars} 字`,
  ocrCopy: "复制文字",
  ocrClear: "清除",
  ocrPageOf: (i, n) => `第 ${i} / ${n} 页`,
  ocrTitle: "文字识别",
  ocrDownloadTxt: "下载 TXT",
  ocrCloudNote:
    "订阅专业版后可连接云端高精度中文识别（每月 300 页），云端识别会将页面图像发送至服务器；当前云端识别尚未连接，本地识别不受影响。",
  ocrErrEngine: "本地识别引擎载入失败，请检查网络后重试",
  ocrErrPdf: "本工具识别 JPG/PNG 图片中的文字，PDF 请先转为图片",
  ocrErrUnsupported: "暂不支持这种文件，请选择 JPG/PNG 图片",
  ocrRemoveFile: "移除文件",
  ocrCopied: "已复制",
  faqTitle: "常见问题",
  recommended: "推荐",
  billingMonthly: "月付",
  billingYearly: "年付",
  billedYearly: (usd) => `按年 ${usd.toFixed(2)} 计费`,
  salesPaused: "订阅入口暂未开放；价格与权益先放在这里，供你参考。",
  comingSoon: "即将上线",
  tierFreeSub: "无需注册",
  tierProSub: "随时取消",
  contactEmail: "你的邮箱",
  contactEmailPh: "name@example.com",
  contactMessage: "要说明的问题",
  contactMessagePh: "请写明所用页面、你的操作和看到的结果，以便我们排查。",
  contactSubmit: "发送留言",
  contactIdle: "留言会保存在本站的留言表里，我们会回复到你的邮箱。",
  contactSending: "正在发送…",
  contactSent: "已收到你的留言，我们会尽快回复。",
  contactError: "发送失败，请稍后再试。",
  contactRate: "留言太频繁了，请过几分钟再试。",
  signIn: "登录",
  loginUnavailable: "登录服务尚未接入，暂时无法登录。",
  managePlan: "管理订阅",
  buyMonthly: "订阅专业版",
  buyYearly: "订阅专业版（年付）",
  freeCta: "免费开始",
  saveYearly: "比月付省 17%",
  portalLabel: "管理或取消订阅",
  scanModeLabel: "增强方式",  scanModeAuto: "自动增强",  scanModeBw: "黑白（去掉灰底）",  scanModeColor: "保留原色",  scanRun: "扫描这些图片",  scanNotReady: "放入图片后开始扫描",  scanWorking: "正在找出纸边并拉直",  scanPageWorking: (i, n) => `正在扫描第 ${i} / ${n} 页`,  scanResult: (n, mode) => `已处理 ${n} 页 · 增强：${mode}`,  scanExportPdf: "导出多页 PDF",  scanExportJpg: "逐页导出 JPG",  scanError: "这张图片读不出来，换一张再试。",  mergeRun: "生成并下载 PDF",  mergeNotReady: "放入图片后生成 PDF",  mergeWorking: "正在按 A4 排版",  mergePageWorking: (i, n) => `正在排版第 ${i} / ${n} 张`,  mergeResult: (n, orient, margin) => `已合成 ${n} 页 PDF · ${orient} · 页边距 ${margin}`,  mergeFileNote: (n) => `已选 ${n} 张图片，按选择的顺序合成`,  mergeError: "有图片读不出来，换一张再试。",  marginWordNone: "无",  marginWordSmall: "小",  marginWordMedium: "中",  marginWordLarge: "大",  contactEmailLabel: "你的邮箱（用来回信）",
  contactMessageLabel: "出了什么问题",
  contactFailed: "没发出去，请再试一次。",
  margins: "页边距",

};

const en: UiStrings = {
  brandName: "Scan Tool",
  skipToMain: "Skip to main content",
  menuOpen: "Open menu",
  menuClose: "Close menu",
  headerCta: "Start scanning free",
  footerDeviceNote: "Free-tier scanning and OCR run inside your browser and files never upload; Pro cloud recognition sends page images to a server",
  chooseFiles: "Choose images",
  dropTitle: "Drop photos here, or click to choose",
  dropHint:
    "JPG / PNG, multiple files; free-tier scanning runs entirely in your browser and files are never uploaded",
  rechoose: "Choose again",
  filesChosen: (n) => `${n} image${n === 1 ? "" : "s"} chosen`,
  settingsTitle: "Output settings",
  order: "Page order",
  orderAsc: "Upload order",
  orderDesc: "Reverse",
  orderWordAsc: "Upload order (asc)",
  orderWordDesc: "Reverse (desc)",
  orderCaptionAsc: "Page order: upload order — the PDF follows the order you added the images (asc)",
  orderCaptionDesc: "Page order: reverse — the PDF starts with the last image you added (desc)",
  orderFirst: (n) => `Page ${n} first`,
  orientation: "Orientation",
  oriAuto: "Auto",
  oriPortrait: "Portrait",
  oriLandscape: "Landscape",
  margin: "Page margin",
  marginNone: "0mm",
  marginS: "10mm",
  marginM: "20mm",
  composeIdle: "Add images first",
  composeReady: "Compose PDF",
  composeWorking: "Composing…",
  downloadAll: "Download all JPG",
  resultWait: "Enhanced pages will appear here",
  scanCardTitle: "Scan to PDF / JPG",
  pdfCardTitle: "Images to PDF",
  moreOptions: "More options",
  trustLine: "Free · No watermark · No sign-up",
  detecting: "Cropping and enhancing…",
  pageOf: (i, n) => `Page ${i}/${n}`,
  pagesReady: (n) => `Composed ${n} page${n === 1 ? "" : "s"}`,
  sizeNote: (kb) => `${kb} KB`,
  downloadPdf: "Download PDF",
  resultNote: "The PDF downloads automatically; use “Download all JPG” for per-page images.",
  errUnsupported: "That file type is not supported — choose a JPG or PNG image",
  errNoPages: "Choose the images first, then compose the PDF.",
  errTooLarge: "Image too large — choose images under 30 MB",
  ariaRemove: (name) => `Remove ${name}`,
  ocrChoose: "Choose file",
  ocrDropTitle: "Drop the document photo here",
  ocrDropHint: "JPG / PNG, Chinese and English; recognition runs in your browser and images never upload",
  ocrStartIdle: "Recognise once an image is in",
  ocrStartReady: "Recognize text",
  ocrHint: "Recognized text appears here — edit and copy it directly.",
  ocrLoadingEngine: "Loading the local recognition engine (about 8 MB the first time)…",
  ocrRecognizing: "Recognizing…",
  ocrDone: (chars) => `Done — ${chars} characters`,
  ocrCopy: "Copy text",
  ocrClear: "Clear",
  ocrPageOf: (i, n) => `Page ${i} / ${n}`,
  ocrTitle: "Text recognition",
  ocrDownloadTxt: "Download TXT",
  ocrCloudNote:
    "Pro connects a cloud engine for high-accuracy Chinese (300 pages/month) — cloud recognition sends page images to a server; it is not connected yet and local recognition is unaffected.",
  ocrErrEngine: "The local engine failed to load — check your connection and retry",
  ocrErrPdf: "This tool recognizes text in JPG/PNG images — convert a PDF to images first",
  ocrErrUnsupported: "That file type is not supported — choose a JPG/PNG image",
  ocrRemoveFile: "Remove file",
  ocrCopied: "Copied",
  faqTitle: "FAQ",
  recommended: "Recommended",
  billingMonthly: "Monthly",
  billingYearly: "Yearly",
  billedYearly: (usd) => `Billed ${usd.toFixed(2)} yearly`,
  salesPaused: "Checkout is not open yet — prices and plans are listed for reference.",
  comingSoon: "Coming soon",
  tierFreeSub: "No sign-up needed",
  tierProSub: "Cancel anytime",
  contactEmail: "Your email",
  contactEmailPh: "name@example.com",
  contactMessage: "What went wrong",
  contactMessagePh: "Tell us the page, what you did and what you saw, so we can reproduce it.",
  contactSubmit: "Send message",
  contactIdle: "Messages are stored in this site's inbox; we reply by email.",
  contactSending: "Sending…",
  contactSent: "Got your message — we'll reply soon.",
  contactError: "Sending failed — please try again later.",
  contactRate: "Too many messages right now — please retry in a few minutes.",
  signIn: "Sign in",
  loginUnavailable: "Sign-in is not connected yet — please try again later.",
  managePlan: "Manage subscription",
  buyMonthly: "Subscribe to Pro",
  buyYearly: "Subscribe to Pro (yearly)",
  freeCta: "Start free",
  saveYearly: "Save 17% versus monthly",
  portalLabel: "Manage or cancel your plan",
  scanModeLabel: "Enhancement",  scanModeAuto: "Auto enhance",  scanModeBw: "Black and white",  scanModeColor: "Keep colours",  scanRun: "Scan these photos",  scanNotReady: "Start scanning once photos are in",  scanWorking: "Finding the paper edges",  scanPageWorking: (i, n) => `Scanning page ${i} of ${n}`,  scanResult: (n, mode) => `Processed ${n} page(s) · Enhancement: ${mode}`,  scanExportPdf: "Export multi-page PDF",  scanExportJpg: "Export each page as JPG",  scanError: "That photo could not be read. Try another one.",  mergeRun: "Make the PDF",  mergeNotReady: "Make the PDF once photos are in",  mergeWorking: "Laying out A4 pages",  mergePageWorking: (i, n) => `Laying out image ${i} of ${n}`,  mergeResult: (n, orient, margin) => `PDF made from ${n} page(s) · ${orient} · Margin ${margin}`,  mergeFileNote: (n) => `${n} photo(s) chosen, in this order`,  mergeError: "One of the photos could not be read.",  marginWordNone: "none",  marginWordSmall: "small",  marginWordMedium: "medium",  marginWordLarge: "large",  contactEmailLabel: "Your email (for the reply)",
  contactMessageLabel: "What went wrong",
  contactFailed: "It did not send. Please try again.",
  margins: "Page margin",

};

const definitions: Record<string, UiStrings> = { zh, en };

export function uiStringsFor(language: string): UiStrings {
  const key = (language || "zh").toLowerCase();
  if (key.startsWith("zh")) return zh;
  return definitions[key] ?? zh;
}
