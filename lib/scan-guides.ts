// 扫描指南: the submission-scenario guide pages (PRD page inventory sp-4/sp-5,
// ordered built in this repair by the maker decision). One directory plus one
// detail page per doc type (证件 / 报账发票 / 交作业); the frozen copy for
// every page lives in content/, this module only carries the shared metadata
// the directory cards and the sibling links render.
export type ScanGuide = {
  slug: string;
  docType: string;
  keyword: string;
  blurb: string;
};

export const SCAN_GUIDES: ScanGuide[] = [
  {
    slug: "shenfen-zheng",
    docType: "身份证",
    keyword: "身份证扫描件",
    blurb: "正反面一次扫清：自动裁边、字迹增强，合成一份两页的 PDF，实名提交直接用。",
  },
  {
    slug: "fapiao",
    docType: "发票",
    keyword: "发票扫描件",
    blurb: "报销票据批量扫描：一张票一份 PDF，按报销要求命名，交财务不退件。",
  },
  {
    slug: "zuoye",
    docType: "作业",
    keyword: "作业扫描件",
    blurb: "手写作业拍照转 PDF：笔迹提亮、纸面去灰，按页码排好直接上传班级平台。",
  },
];

export const scanGuideHref = (slug: string) => `/scan-guides/${slug}/`;
