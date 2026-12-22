// The home page: the tool in its approved first screen (light band, centred
// h1 with one sentence above the tool card), then the page's sections in
// content order. Every string this file writes itself is branched by language
// via uiStringsFor; page copy stays in content/*.json.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import ScanStudio from "./ScanStudio";
import { FaqList, Rich } from "./parts";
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
  return (
    <section id={s.id} className="section">
      <div className="container section-inner">
        <h2>{s.title}</h2>
        {s.body ? <p className="section-body"><Rich text={s.body} /></p> : null}
        {s.steps ? (
          <div className="steps-grid">
            {s.steps.map((step, i) => (
              <div className="step" key={step.title}>
                <span className="step-num" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3>{step.title}</h3>
                <p><Rich text={step.body} /></p>
              </div>
            ))}
          </div>
        ) : null}
        {s.items ? (
          s.id === "use-cases" ? (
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
          ) : (
            <div className="privacy-grid">
              {s.items.map((item) => (
                <div className="step" key={item.title}>
                  <span className="step-mark" aria-hidden="true">✓</span>
                  <h3>{item.title}</h3>
                  <p><Rich text={item.body} /></p>
                </div>
              ))}
            </div>
          )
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
          {content.toolHint ? (
            <p className="tool-hint">
              <Rich text={content.toolHint} />
            </p>
          ) : null}
          <p className="lede"><Rich text={content.heroText} /></p>
          <div className="hero-tool" id="scan-tool">
            <ScanStudio language={config.language} />
          </div>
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
