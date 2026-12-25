// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>;
// the platform ships no stylesheet of its own, so the site's look is this
// recipe and the styles its engineer writes. Rules that fetch, execute or
// cover the page are not allowed in it.
//
// Palette (2026-12 refresh): white top bar, very light blue-gray page
// (#f7f9fc), deep blue-black headings (#142239), slate body (#475569),
// blue primary action (#1756d6), white cards with a thin #e3e9f4 border and
// light shadows. System English sans-serif stack (CJK fallbacks kept for /zh/).
export const recipeStyles: string = `:root{--background:#f7f9fc;--surface:#ffffff;--text:#142239;--muted:#475569;--accent:#1756d6;--secondary:#1756d6;--accent-deep:#1243ad;--band:#eef3fb;--radius-card:16px;--radius-ctl:10px}
html{font-size:16px}body{margin:0;background:var(--background);color:var(--text);font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;line-height:1.7;overflow-wrap:anywhere}h1,h2,h3{font-weight:700;line-height:1.3;text-wrap:balance;margin:0}h1{font-size:clamp(28px,3.4vw,42px)}h2{font-size:clamp(24px,2.6vw,32px)}h3{font-size:19px}p{margin:0;text-wrap:pretty}a{color:var(--accent)}:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.container{max-width:1120px;margin:0 auto;padding:0 24px}
@media (max-width:420px){.container{padding:0 16px}}
.btn-primary{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 28px;border:0;border-radius:var(--radius-ctl);background:var(--accent);color:#FFFFFF;font-size:17px;font-weight:600;cursor:pointer;font-family:inherit;transition:background .15s ease}.btn-primary:hover{background:var(--accent-deep)}.btn-primary:active{background:#0e3490}.btn-primary[aria-disabled='true']{background:#c9d4e8;color:#55627a;cursor:not-allowed}
.btn-quiet{background:none;border:0;color:var(--accent);text-decoration:underline;text-underline-offset:3px;min-height:24px;padding:10px 12px;font-size:15px;cursor:pointer;font-family:inherit;transition:background .15s ease}.btn-quiet:hover{color:#1243ad;background:#e8effb;border-radius:6px}.btn-quiet:active{background:#d8e3f8}
.dropzone{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-height:190px;border:2px dashed #c3cfe4;border-radius:var(--radius-card);background:var(--surface);overflow:hidden;transition:border-color .15s ease}.dropzone:hover,.dropzone.dragover{border-color:var(--accent)}.dropzone::before,.dropzone::after{content:'';position:absolute;width:26px;height:26px;border:2px solid var(--accent)}.dropzone::before{top:14px;left:14px;border-right:0;border-bottom:0}.dropzone::after{bottom:14px;right:14px;border-left:0;border-top:0}
.scanline{position:absolute;left:8%;width:84%;height:3px;border-radius:2px;background:var(--accent);opacity:0;animation:scan 3.6s ease-in-out infinite alternate}[data-state="working"] .scanline,.dropzone.working .scanline{opacity:.85}
@keyframes scan{from{top:18%}to{top:78%}}
.tool-card{position:relative;z-index:1;background:var(--surface);border:1px solid #e3e9f4;border-radius:var(--radius-card);padding:24px;margin-bottom:24px}
.select-wrap{position:relative;flex:1;min-width:150px;display:inline-flex}.select-wrap::after{content:'';position:absolute;right:16px;top:50%;width:8px;height:8px;border-right:2px solid var(--text);border-bottom:2px solid var(--text);transform:translateY(-70%) rotate(45deg);pointer-events:none}
.select{appearance:none;-webkit-appearance:none;-moz-appearance:none;width:100%;min-height:44px;padding:0 36px 0 14px;border:1.5px solid #c3cfe4;border-radius:var(--radius-ctl);background:var(--surface);color:var(--text);font:inherit;font-size:15px;cursor:pointer;transition:border-color .15s ease,background .15s ease}.select:hover{border-color:var(--accent);background:#f2f6fd}.select:active{background:#e8effb}.select:disabled{background:#eef2f8;color:var(--muted);cursor:not-allowed}
.chip{display:inline-flex;align-items:center;min-height:40px;padding:0 16px;border:1.5px solid #c3cfe4;border-radius:20px;background:var(--surface);color:var(--text);font-size:15px;cursor:pointer;font-family:inherit;transition:background .15s ease,border-color .15s ease}.chip:hover{background:#f2f6fd;border-color:#9db9ec}.chip:active{background:#e8effb}.chip[aria-pressed='true']{border-color:var(--accent);background:#e8effb;color:var(--accent);font-weight:600}
.status-line{font-size:14px;color:var(--muted);text-align:center;margin-top:12px}
.pro-strip{margin-top:12px;padding-top:12px;display:flex;align-items:baseline;gap:10px;font-size:14px;color:var(--muted)}.pro-strip strong{color:var(--text);font-weight:600}
figure{margin:0}figure img{width:100%;border-radius:12px;filter:saturate(.92);display:block}figcaption{margin-top:10px;font-size:14px;color:var(--muted)}
table{width:100%;border-collapse:collapse;font-size:15px}th{text-align:left;font-weight:600;padding:12px 16px;border-bottom:2px solid #d7dfec}td{padding:12px 16px;border-bottom:1px solid #e8edf6}td.num{text-align:right;font-variant-numeric:tabular-nums}
footer{background:var(--surface);border-top:1px solid #e3e9f4;color:#475569;padding:48px 0 36px;font-size:14px}.foot-note{margin-top:40px;padding-top:20px;font-size:14px;color:#94a3b8;max-width:72ch}
@media (prefers-reduced-motion:reduce){.scanline{animation:none;top:50%}*{transition:none!important}}
@media (max-width:900px){.nav-links{display:none}.nav .menu-btn{display:inline-flex}.tool-card{margin-bottom:24px;padding:18px}.dropzone{min-height:160px}.steps-grid,.privacy-grid{grid-template-columns:1fr}.case-grid{grid-template-columns:1fr}.foot-grid{grid-template-columns:1fr 1fr}}
@media (min-width:901px){.menu-btn{display:none}}
/* Scan studio layout repairs (2026-12): home h1 breathing room, tool centred,
   dropzone controls off the edges, every button at least 44px tall, and no
   sideways overflow at 320px. */
.hero-col h1{margin-top:16px}
.hero-tool{max-width:960px;margin-left:auto;margin-right:auto}
.dropzone{position:relative;padding:28px 20px;gap:8px}
.dropzone-format,.dropzone-hint{max-width:44ch;text-align:center}
.dropzone-actions{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:12px;max-width:100%}
.choose-file,.camera-file{min-height:48px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.camera-file svg{width:18px;height:18px;flex:none;margin-right:8px}
.file-input{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.btn-sm{min-height:44px}
.tool-actions{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:16px}
.tool-actions .btn-lg{flex:1 1 100%}
/* 未就绪（未选页）时的主按钮「Export PDF」是按钮不是横幅：宽屏上不再借
   flex:1 1 100% 占满整个工具区，收窄成正常按钮宽度；已选页后的导出/下载行
   与 ≤360px 移动端整行规则（.tool-actions .btn{width:100%}）保持不变。 */
@media (min-width:901px){
  .tool-card[data-state="idle"] .tool-actions .btn-lg{flex:0 0 auto;min-width:220px}
}
/* 与页面上其它块同一左缘（「Start merging images」按钮行不再多缩进），
   左对齐列而不是居中列 */
.example-row-empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  margin-top: 16px;
  text-align: left;
}
/* 空状态面板的主操作（"导出 PDF"）：面板的主要控制要大而醒目——
   宽度至少占面板三成（min(340px,100%)），比普通按钮高一档。 */
.example-row-empty .example-cta{width:min(340px,100%);min-height:56px;font-size:18px}
.example-credit{font-size:13px;color:var(--muted)}
.ocr-fold{margin-top:16px;border:1px solid #e3e9f4;border-radius:var(--radius-card);background:var(--surface);padding:8px 16px}
.ocr-fold summary{cursor:pointer;font-weight:600;color:var(--accent);min-height:44px;display:flex;align-items:center}
.ocr-fold[open] summary{border-bottom:1px solid #e3e9f4;margin-bottom:12px}
@media (max-width:360px){.dropzone-actions .btn{width:100%}.tool-actions .btn{width:100%}.settings-row{flex-direction:column;align-items:stretch}.settings-row label{display:flex;flex-direction:column;width:100%}.settings-row select{width:100%;max-width:100%}}
`;
