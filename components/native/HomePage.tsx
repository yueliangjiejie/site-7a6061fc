// The home page: the tool in its approved first screen (light band, the tool
// directly under the centred h1, the lead sentence below the tool), then the
// page's sections in content order. Every string this file writes itself is branched by language
// via uiStringsFor; page copy stays in content/*.json.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import ScanStudio from "./ScanStudio";
import { CopyTable, FaqList, Rich } from "./parts";
import { uiStringsFor } from "@/lib/ui-strings";
import { imageDerivatives } from "@/lib/images";
import type { NativeRouteProps } from "./registry";
import type { PageSection } from "@/lib/content";

// Use-case images are matched by position (the four approved use-case items,
// same order in every locale) so titles can differ per language; alt text is
// branched so English routes never render Chinese attributes.
const CASE_IMAGES: { src: string; altZh: string; altEn: string }[] = [
  { src: "/images/id-photo.jpg", altZh: "证件资料页平放在浅色桌面上的照片", altEn: "An ID document page lying flat on a light desk" },
  { src: "/images/receipts-flatlay.jpg", altZh: "几张发票和收据平铺摆放", altEn: "Several invoices and receipts laid out flat" },
  { src: "/images/homework-page.jpg", altZh: "手写作业本的一页", altEn: "A page of handwritten homework" },
  { src: "/images/paper-stack.jpg", altZh: "一叠纸质合同文件", altEn: "A stack of paper contracts" },
];

// Responsive use-case image: avif/webp sources from the build's derived
// manifest, the original jpg as fallback. Width/height keep the layout stable
// (aspect-ratio); sizes matches .case figure img's 420px column.
function CaseImage({ src, alt }: { src: string; alt: string }) {
  const d = imageDerivatives(src);
  if (!d) return <img src={src} alt={alt} loading="lazy" />;
  return (
    <picture>
      {d.sources.map((s) => (
        <source key={s.type} type={s.type} srcSet={s.srcSet} sizes="(min-width: 472px) 420px, 92vw" />
      ))}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        width={d.width}
        height={d.height}
        style={{ height: "auto" }}
      />
    </picture>
  );
}

function Section({ s, language }: { s: PageSection; language?: string }) {
  const useCases = s.id === "use-cases";
  const zh = (language ?? "").toLowerCase().startsWith("zh");
  // A code-drawn "network panel" beside the verify steps: the eye lands on the
  // claim (nothing is sent) instead of running through text alone.
  const netLog =
    s.id === "sample-walkthrough"
      ? zh
        ? { title: "本页发出的网络请求", rows: ["（空） — 图片始终留在本设备", "0 字节上传"], note: "处理全程不产生任何上传请求" }
        : { title: "Network requests this page sends", rows: ["(empty) — images stay on the device", "0 bytes uploaded"], note: "Processing fires no upload request at all" }
      : null;
  // Key checks / feature notes sit beside the prose as an aside (like the
  // table), never stacked alone under an empty right half.
  const aside =
    !useCases && s.items ? (
      <div className="section-aside">
        {s.items.map((item) => (
          <div key={item.title}>
            <div className="step">
              <h3>{item.title}</h3>
              <p><Rich text={item.body} /></p>
            </div>
            {netLog && /upload|上传|不上传/.test(item.title) ? (
              <figure className="netlog-figure">
                <figcaption>{netLog.title}</figcaption>
                <div className="netlog-panel">
                  {netLog.rows.map((r) => (
                    <div className="netlog-row" key={r}>{r}</div>
                  ))}
                </div>
                <p className="netlog-note">{netLog.note}</p>
              </figure>
            ) : null}
          </div>
        ))}
      </div>
    ) : null;
  return (
    <section id={s.id} className="section">
      <div className="container section-inner">
        {s.table || aside ? (
          <>
            <div className="section-split">
              <div>
                <h2>{s.title}</h2>
                {s.body ? <p className="section-body"><Rich text={s.body} /></p> : null}
              </div>
              {s.table && aside ? aside : s.table ? <CopyTable table={s.table} language={language} /> : aside}
            </div>
            {s.table && aside ? <CopyTable table={s.table} language={language} /> : null}
          </>
        ) : (
          <>
            <h2>{s.title}</h2>
            {s.body ? <p className="section-body"><Rich text={s.body} /></p> : null}
          </>
        )}
        {s.steps ? (
          <div className="steps-grid">
            {s.steps.map((step) => (
              <div className="step" key={step.title}>
                <h3>{step.title}</h3>
                <p><Rich text={step.body} /></p>
              </div>
            ))}
          </div>
        ) : null}
        {useCases && s.items ? (
          <div className="case-grid">
            {s.items.map((item, i) => {
              const img = CASE_IMAGES[i];
              const alt = (language ?? "").toLowerCase().startsWith("zh") ? img.altZh : img.altEn;
              return (
                <div className="case" key={item.title}>
                  {img ? (
                    <figure>
                      <CaseImage src={img.src} alt={alt} />
                    </figure>
                  ) : null}
                  {/* Title and body share one cell: on wide screens the photo
                     sits beside one centred text block, so no short block is
                     stretched beside the tall photo column (column-void). */}
                  <div className="case-text">
                    <h3>{item.title}</h3>
                    <p><Rich text={item.body} /></p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default function HomePage({ content, config }: NativeRouteProps) {
  const chrome = chromeConfigOf(config);
  const t = uiStringsFor(config.language);
  const closingCta = content.ctas.find((c) => c.primary)?.label ?? t.freeCta;
  const lastChecked = content.dateModified ?? "2026-12-05";
  return (
    <>
      <div className="band">
        <SiteHeader config={chrome} />
        <div className="container hero-col">
          <h1>{content.h1}</h1>
          {/* HeroTool order: the tool holds the first screen directly under the
             one-line headline; the pipeline hint and the lead sit below it,
             moved, not cut. */}
          {/* #start-now (frozen in-page anchor) lands at the top of the tool;
             #scan-tool stays for the closing "back to tool" link. */}
          <div className="hero-anchor" id="start-now">
            <div className="hero-tool" id="scan-tool">
              <ScanStudio language={config.language} />
            </div>
          </div>
          {content.toolHint ? (
            <p className="tool-hint">
              <Rich text={content.toolHint} />
            </p>
          ) : null}
          <p className="lede"><Rich text={content.heroText} /></p>
        </div>
      </div>
      <main id="main" className="after home">
        {content.sections.map((s) => (
          <Section key={s.id} s={s} language={config.language} />
        ))}
        {content.faq && content.faq.length > 0 ? (
          <section id="faq" className="section">
            <div className="container section-inner narrow">
              <h2>{t.faqTitle}</h2>
              <FaqList faq={content.faq} />
            </div>
          </section>
        ) : null}
        <section className="section closing" aria-label={t.homeAria}>
          <div className="container closing-inner">
            <h2>{t.closingTitle}</h2>
            <p className="section-body">
              <Rich text={closingCta} />
            </p>
            <a className="btn btn-primary btn-lg" href="#scan-tool">
              {t.backToTool}
            </a>
            <p className="example-credit">
              <time dateTime={lastChecked}>{t.lastChecked}: {lastChecked}</time>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
