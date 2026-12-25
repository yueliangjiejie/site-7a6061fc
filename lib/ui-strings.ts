// Words the site's own code writes for a visitor (tool labels, states,
// errors, aria-labels). Pages pass uiStringsFor(language) into client tools
// as props; a client component never imports lib/site-config.

export type UiStrings = {
  brandName: string;
  skipToMain: string;
  menuOpen: string;
  menuClose: string;
  headerCta: string;
  useCamera: string;
  cameraFallback: string;
  moveUp: string;
  moveDown: string;
  replacePage: string;
  backToTool: string;
  lastChecked: string;
  published: string;
  closingTitle: string;
  langSwitchTo: string;
  navAria: string;
  homeAria: string;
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
  scanPreset: string;
  presetGeneral: string;
  presetIdCard: string;
  presetPassport: string;
  colorMode: string;
  modeColor: string;
  modeBw: string;
  outputFormat: string;
  fmtPdf: string;
  fmtJpg: string;
  guideFrameHint: string;
  passportReady: (n: number) => string;
  jpgReady: (n: number) => string;
  downloadJpg: string;
  ocrStripTip: string;
  errUnsupported: string;
  errNoPages: string;
  scanStatusDone: string;
  errNoDoc: string;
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
  cloudStart: string;
  cloudQuota: string;
  ocrDownloadTxt: string;
  ocrCloudNote: string;
  ocrDenied: string;
  ocrFailed: string;
  ocrEmpty: string;
  ocrErrEngine: string;
  ocrErrPdf: string;
  ocrErrUnsupported: string;
  ocrRemoveFile: string;
  ocrCopied: string;
  faqTitle: string;
  dropFormatHint: string;
  ocrFoldSummary: string;
  moreOptionsFull: string;
  recommended: string;
  billingMonthly: string;
  billingYearly: string;
  billedYearly: (usd: number) => string;
  salesPaused: string;
  flowSteps: string[];
  flowCaption: string;
  keyChips: string[];
  keyChipsCaption: string;
  toPdfSteps: string[];
  toPdfCaption: string;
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
  resultOfferTitle: string;
  resultOfferBullets: string[];
  resultOfferButton: string;
  resultOfferTerms: string;
  resultOfferWorkaround: string;
  waitOfferLine: string;
  waitOfferLink: string;
  exampleLoad: string;
  exampleHint: string;
  creditPre: string;
  itpCreditPre: string;
  creditLink: string;
  creditPost: string;
  bmInvite: string;
  bmCopy: string;
  bmCopied: string;
  bmDismiss: string;
  // page chrome: shared headings, links and pricing tier labels
  toolReturnLine: string;
  toolReturnGuideLine: string;
  crumbScanGuides: string;
  contactFormHeading: string;
  relatedPagesAria: string;
  aboutLinkTool: string;
  aboutLinkPricing: string;
  aboutLinkGuides: string;
  aboutLinkContact: string;
  vsReturnLine: string;
  shoujiReturnLine: string;
  ocrReturnLine: string;
  itpReturnLine: string;
  noticeReturn: (label: string) => string;
  noticeContinue: (label: string) => string;
  noticeDismiss: string;
  proName: string;
  proMonthlyName: string;
  proAnnualName: string;
  tierFreeName: string;
  tierProName: string;
  tierYearlySub: string;
  tierComingSoon: string;
  unitMonth: string;
  unitYear: string;
  yearlyProBody: string;
  pricingSalesNote: string;
};

const zh: UiStrings = {
  brandName: "Scan PDF Online",
  skipToMain: "跳到主要内容",
  menuOpen: "打开菜单",
  menuClose: "关闭菜单",
  headerCta: "免费开始扫描",
  useCamera: "使用相机",
  cameraFallback: "无法调用相机，请改用选择图片",
  moveUp: "前移一页",
  moveDown: "后移一页",
  replacePage: "更换这张图片",
  backToTool: "回到扫描工具",
  lastChecked: "内容最近核对",
  published: "发布日期",
  closingTitle: "现在就拍一张",
  langSwitchTo: "English",
  navAria: "站内导航",
  homeAria: "Scan PDF Online 首页",
  footerDeviceNote: "免费层的扫描与识别都在你的浏览器内完成，文件不上传；专业版云端识别会把页面图像发送至服务器",
  chooseFiles: "选择图片",
  dropTitle: "拖放照片到这里，或点击选择",
  dropHint: "支持 JPG、PNG 或 WebP，可多选",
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
  composeReady: "导出 PDF",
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
  resultNote: "PDF 已自动开始下载，也可点「下载 PDF」再取一份；需要逐页图片时点「下载全部 JPG」。",
  scanPreset: "扫描类型",
  presetGeneral: "通用文档",
  presetIdCard: "证件",
  presetPassport: "护照 (TD3)",
  colorMode: "色彩",
  modeColor: "彩色",
  modeBw: "黑白",
  outputFormat: "输出格式",
  fmtPdf: "PDF 文档",
  fmtJpg: "JPG 图片",
  guideFrameHint: "按护照页 TD3（86×54 mm）取景",
  passportReady: (n) => `已按 TD3 裁剪 ${n} 张`,
  jpgReady: (n) => `已导出 ${n} 张 JPG`,
  downloadJpg: "下载 JPG",
  ocrStripTip: "云端高精度英文识别（每月 300 页，需专业版）",
  errUnsupported: "暂不支持这种文件，请选择 JPG、PNG 或 WebP 图片",
  errNoPages: "请先放入一张文档图片，再合成 PDF。",
  scanStatusDone: "边缘已检测：页面已裁边增强，可合成 PDF",
  errNoDoc: "请先放入一张文档图片。",
  errTooLarge: "图片过大，请选择 30 MB 以内的图片",
  ariaRemove: (name) => `移除 ${name}`,
  ocrChoose: "选择文件",
  ocrDropTitle: "拖入要识别的图片，或点击选择",
  ocrDropHint:
    "仅支持图片（JPG、PNG 或 WebP）；PDF 请先转成图片或截图。识别结果可复制或下载 TXT；免费层识别在浏览器内完成，文件不上传；专业版云端识别会把页面图像发送至服务器",
  ocrStartIdle: "先放入图片",
  ocrStartReady: "识别文字",
  ocrHint: "识别出的文字会出现在这里，可直接编辑、复制，或下载 TXT。",
  ocrLoadingEngine: "正在载入本地识别引擎（首次约 8 MB，之后有缓存）…",
  ocrRecognizing: "正在识别…",
  ocrDone: (chars) => `识别完成，共 ${chars} 字`,
  ocrCopy: "复制文字",
  ocrClear: "清除",
  ocrPageOf: (i, n) => `第 ${i} / ${n} 页`,
  ocrTitle: "文字识别",
  cloudStart: "送云端高精度英文识别",
  cloudQuota: "云端高精度识别按订阅每月 300 页计量，剩余页数在此可见",
  ocrDownloadTxt: "下载 TXT",
  ocrCloudNote:
    "订阅专业版后可连接云端高精度英文识别（每月 300 页），云端识别会将页面图像发送至服务器；当前云端识别尚未连接，本地识别不受影响。",
  ocrDenied: "云端识别服务拒绝了这次请求（401 / 403），请稍后再试。",
  ocrFailed: "云端识别这次没有成功，请检查网络后重试。",
  ocrEmpty: "云端识别完成，但没有返回文字；请换一张更清晰的照片再试。",
  ocrErrEngine: "本地识别引擎载入失败，请检查网络后重试",
  ocrErrPdf: "本工具识别 JPG/PNG 图片中的文字，PDF 请先转为图片",
  ocrErrUnsupported: "暂不支持这种文件，请选择 JPG/PNG 图片",
  ocrRemoveFile: "移除文件",
  ocrCopied: "已复制",
  faqTitle: "常见问题",
  recommended: "推荐",
  billingMonthly: "月付",
  billingYearly: "年付",
  billedYearly: (usd) => `按年 $${usd.toFixed(2)} 计费`,
  salesPaused: "订阅入口暂未开放；价格与权益先放在这里，供你参考。",
  flowSteps: ["载入", "裁边", "校正", "增强", "导出"],
  flowCaption: "每一步都在你的设备上完成——从载入到导出，没有任何内容发往服务器。",
  keyChips: ["无需安装", "不占存储空间", "文件不上传"],
  keyChipsCaption: "浏览器方式的三件事：",
  toPdfSteps: ["拍摄或选图", "裁边校正", "排列页面", "导出 PDF"],
  toPdfCaption: "四步都在这一个页面里完成：",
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
  saveYearly: "比月付原价（$3.99）省 16%",
  portalLabel: "管理或取消订阅",
  // 免费首发、正式销售未开：结果区只报本地导出成功，价格入口只写"即将上线"。
  resultOfferTitle: "扫描完成。可在上方导出 PDF 或 JPG。",
  resultOfferBullets: [],
  resultOfferButton: "专业版即将上线 · 查看方案详情",
  resultOfferTerms: "",
  resultOfferWorkaround: "",
  waitOfferLine: "处理进行中，请稍候。等待时也可以了解：专业版每月 300 页云端高精度英文识别，票据与合同逐字转写。",
  waitOfferLink: "升级专业版 — $3.99/月",
  exampleLoad: "试试示例",
  exampleHint: "运行示例后，这里会显示实际测得的输出。",
  creditPre: "示例图片：《独立宣言》扫描件与林肯像，来自 ",
  itpCreditPre: "示例图片来自 ",
  creditLink: "Wikimedia Commons",
  creditPost: "，公有领域。",
  bmInvite: "做完了？按 Ctrl+D 收藏本页，或复制链接下次直接打开。",
  bmCopy: "复制链接",
  bmCopied: "已复制",
  bmDismiss: "关闭收藏提示",
  toolReturnLine: "打开扫描工具 →",
  toolReturnGuideLine: "打开扫描工具，拍完就导出 →",
  crumbScanGuides: "扫描指南",
  contactFormHeading: "给我们留言",
  relatedPagesAria: "相关页面",
  aboutLinkTool: "打开扫描工具，直接扫描",
  aboutLinkPricing: "专业版价格与免费档说明",
  aboutLinkGuides: "扫描指南目录",
  aboutLinkContact: "有疑问？通过联系页面找我们",
  vsReturnLine: "不装 App，直接用网页版扫描 →",
  shoujiReturnLine: "按材料找专门做法，见扫描指南目录 →",
  ocrReturnLine: "不装 App，直接用网页版识别 →",
  itpReturnLine: "手机拍照直接转 PDF？用首页的扫描工具 →",
  noticeReturn: (label) => `上次你正准备购买${label}，可以继续。`,
  noticeContinue: (label) => `继续购买${label}`,
  noticeDismiss: "不再提醒",
  proName: "专业版",
  proMonthlyName: "专业版（月付）",
  proAnnualName: "专业版（年付）",
  tierFreeName: "免费",
  tierProName: "专业版",
  tierYearlySub: "每年 $39.99",
  tierComingSoon: "开售后开放购买",
  unitMonth: "/月",
  unitYear: "/年",
  yearlyProBody: "权益与月付档完全一致，同样是每月 300 页云端配额。",
  pricingSalesNote: "免费档无使用次数限制，直接开始；专业版在销售开放后从本页购买。",
  dropFormatHint: "JPG、PNG 或 WebP · 全程在本设备处理",
  ocrFoldSummary: "用云端文字识别提取文本",
  moreOptionsFull: "更多选项（顺序 / 方向 / 页边距）",
};

const en: UiStrings = {
  brandName: "Scan PDF Online",
  skipToMain: "Skip to main content",
  menuOpen: "Open menu",
  menuClose: "Close menu",
  headerCta: "Start scanning free",
  useCamera: "Use camera",
  cameraFallback: "Camera unavailable — choose images instead",
  moveUp: "Move page earlier",
  moveDown: "Move page later",
  replacePage: "Replace this image",
  backToTool: "Back to the scanner",
  lastChecked: "Content last reviewed",
  published: "Published",
  closingTitle: "Scan a document right now",
  langSwitchTo: "中文",
  navAria: "Site navigation",
  homeAria: "Scan PDF Online home",
  footerDeviceNote: "Free-tier scanning and OCR run inside your browser and files never upload; Pro cloud recognition sends page images to a server",
  chooseFiles: "Choose images",
  dropTitle: "Drop photos here, or click to choose",
  dropHint: "Select multiple images to combine them into one PDF.",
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
  composeReady: "Export PDF",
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
  resultNote: 'The PDF downloads automatically — or use "Download PDF" to save it again; "Download all JPG" gives per-page images.',
  scanPreset: "Scan type",
  presetGeneral: "General document",
  presetIdCard: "ID card",
  presetPassport: "Passport (TD3)",
  colorMode: "Color",
  modeColor: "Color",
  modeBw: "Black & white",
  outputFormat: "Output format",
  fmtPdf: "PDF",
  fmtJpg: "JPG images",
  guideFrameHint: "Frame to the TD3 passport page (86×54 mm)",
  passportReady: (n) => `Cropped to TD3: ${n} image${n === 1 ? "" : "s"}`,
  jpgReady: (n) => `Exported ${n} JPG image${n === 1 ? "" : "s"}`,
  downloadJpg: "Download JPG",
  ocrStripTip: "High-accuracy English cloud OCR (300 pages/month, Pro)",
  errUnsupported: "That file type is not supported — choose a JPG, PNG or WebP image",
  errNoPages: "Add a document photo first, then compose the PDF.",
  scanStatusDone: "Edges detected: pages cropped and enhanced — compose the PDF",
  errNoDoc: "Add a document photo first.",
  errTooLarge: "Image too large — choose images under 30 MB",
  ariaRemove: (name) => `Remove ${name}`,
  ocrChoose: "Choose file",
  ocrDropTitle: "Drop the document photo here",
  ocrDropHint:
    "JPG, PNG or WebP. Convert PDF pages to images or take a screenshot first. Copy the text or save a TXT file. Free OCR stays on this device. Cloud OCR would send page images to a server.",
  ocrStartIdle: "Add an image first",
  ocrStartReady: "Recognize text",
  ocrHint: "Recognized text appears here — edit and copy it directly.",
  ocrLoadingEngine: "Loading the local recognition engine (about 8 MB the first time)…",
  ocrRecognizing: "Recognizing…",
  ocrDone: (chars) => `Done — ${chars} characters`,
  ocrCopy: "Copy text",
  ocrClear: "Clear",
  ocrPageOf: (i, n) => `Page ${i} / ${n}`,
  ocrTitle: "Text recognition",
  cloudStart: "Send to the cloud for high-accuracy English OCR",
  cloudQuota: "Cloud OCR counts against your subscription's 300 pages per month; remaining pages show here",
  ocrDownloadTxt: "Download TXT",
  ocrCloudNote:
    "Pro connects a cloud engine for high-accuracy English OCR (300 pages/month) — cloud recognition sends page images to a server; it is not connected yet and local recognition is unaffected.",
  ocrDenied: "The cloud OCR service refused this request (401 / 403) — please try again later.",
  ocrFailed: "Cloud recognition did not succeed this time — check your connection and try again.",
  ocrEmpty: "Cloud recognition finished but returned no text — try a clearer photo.",
  ocrErrEngine: "The local engine failed to load — check your connection and retry",
  ocrErrPdf: "This tool recognizes text in JPG, PNG or WebP images — convert a PDF to images first",
  ocrErrUnsupported: "That file type is not supported — choose a JPG, PNG or WebP image",
  ocrRemoveFile: "Remove file",
  ocrCopied: "Copied",
  faqTitle: "FAQ",
  recommended: "Recommended",
  billingMonthly: "Monthly",
  billingYearly: "Yearly",
  billedYearly: (usd) => `Billed $${usd.toFixed(2)} yearly`,
  salesPaused: "Checkout is not open yet — prices and plans are listed for reference.",
  flowSteps: ["Load", "Crop", "Correct", "Enhance", "Export"],
  flowCaption: "Every step runs on your device — between load and export nothing is sent to a server.",
  keyChips: ["Nothing to install", "No storage space", "Files never upload"],
  keyChipsCaption: "What the browser does instead:",
  toPdfSteps: ["Shoot or select", "Crop & correct", "Order pages", "Export PDF"],
  toPdfCaption: "All four steps happen on this one page:",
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
  saveYearly: "Save 16% versus the regular monthly price",
  portalLabel: "Manage or cancel your plan",
  // Free-first launch, official sales not open yet: the result area reports the
  // local export success only; the pricing entry says "coming soon", never an
  // immediate upgrade, charge or cloud-OCR-now claim.
  resultOfferTitle: "Your scan is ready. Export your PDF or JPG above.",
  resultOfferBullets: [],
  resultOfferButton: "Pro coming soon · View plan details",
  resultOfferTerms: "",
  resultOfferWorkaround: "",
  waitOfferLine: "Still processing — one moment. While you wait: Pro adds 300 pages/month of high-accuracy English cloud OCR, with verbatim transcription of receipts and contracts.",
  waitOfferLink: "Upgrade to Pro — $3.99/month",
  exampleLoad: "Try a sample",
  exampleHint: "Run the sample — the measured result appears here.",
  creditPre: "Sample images: a scan of the Declaration of Independence and a Lincoln portrait, from ",
  itpCreditPre: "Sample images from ",
  creditLink: "Wikimedia Commons",
  creditPost: " (public domain).",
  bmInvite: "Done? Press Ctrl+D to bookmark this page, or copy the link for next time.",
  bmCopy: "Copy link",
  bmCopied: "Copied",
  bmDismiss: "Dismiss the bookmark invite",
  toolReturnLine: "Open the scan tool →",
  toolReturnGuideLine: "Open the scan tool, shoot and export →",
  crumbScanGuides: "Scan guides",
  contactFormHeading: "Leave us a message",
  relatedPagesAria: "Related pages",
  aboutLinkTool: "Open the scan tool and scan",
  aboutLinkPricing: "Pro pricing and the free tier",
  aboutLinkGuides: "Scan guides index",
  aboutLinkContact: "Questions? Reach us on the contact page",
  vsReturnLine: "No app to install — scan in the browser →",
  shoujiReturnLine: "Find a guide for your document type in the scan guides index →",
  ocrReturnLine: "No app to install — recognize text in the browser →",
  itpReturnLine: "Turning phone photos into a PDF? Use the scanner on the home page →",
  noticeReturn: (label) => `Last time you were about to buy ${label} — you can continue.`,
  noticeContinue: (label) => `Continue to ${label}`,
  noticeDismiss: "Don't remind me again",
  proName: "Pro",
  proMonthlyName: "Pro (monthly)",
  proAnnualName: "Pro (annual)",
  tierFreeName: "Free",
  tierProName: "Pro",
  tierYearlySub: "$39.99 once a year",
  tierComingSoon: "Available when sales open",
  unitMonth: "/mo",
  unitYear: "/yr",
  yearlyProBody: "Exactly the same benefits as the monthly tier, with the same 300-page monthly cloud quota.",
  pricingSalesNote: "The free tier has no usage limit — start right away; Pro can be bought from this page once sales open.",
  dropFormatHint: "JPG, PNG or WebP · Processed on this device",
  ocrFoldSummary: "Extract text with cloud OCR",
  moreOptionsFull: "More options (order / orientation / margins)",
};

const definitions: Record<string, UiStrings> = { zh, en };

export function uiStringsFor(language: string): UiStrings {
  const key = (language || "en").toLowerCase();
  if (key.startsWith("zh")) return zh;
  return definitions[key] ?? en;
}
