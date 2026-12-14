// The home page: the tool in its first screen (green band, h1 and one
// sentence beside the tool card, the card overlapping into the light band
// below), then the page's sections in content order. The home route is the
// English Scan PDF Online page (route.language / route.chrome in
// lib/site-config.json); the rest of the site stays zh.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import ScanStudio from "./ScanStudio";
import OcrCard from "./OcrCard";
import { FaqList, Rich } from "./parts";
import type { NativeRouteProps } from "./registry";
import type { PageSection } from "@/lib/content";

const CASE_IMAGES: Record<string, { src: string; alt: string }> = {
  "ID documents": {
    src: "/images/id-photo.jpg",
    alt: "An identity document page laid flat on a light desk",
  },
  "Receipts and invoices": {
    src: "/images/receipts-flatlay.jpg",
    alt: "Several receipts and invoices laid out flat",
  },
  "Homework and notes": {
    src: "/images/homework-page.jpg",
    alt: "A handwritten homework page",
  },
  "Merge images into a PDF": {
    src: "/images/paper-stack.jpg",
    alt: "A stack of paper documents",
  },
};

function Section({ s }: { s: PageSection }) {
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
              {s.items.map((item) => {
                const img = CASE_IMAGES[item.title];
                return (
                  <div className="case" key={item.title}>
                    {img ? (
                      <figure>
                        <img src={img.src} alt={img.alt} loading="lazy" />
                      </figure>
                    ) : null}
                    <h3>{item.title}</h3>
                    <p><Rich text={item.body} /></p>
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

export default function HomePage({ route, content, config }: NativeRouteProps) {
  const lang = route.language ?? config.language;
  const chrome = chromeConfigOf(config, route.chrome);
  return (
    <>
      <div className="band">
        <SiteHeader config={chrome} />
        <div className="container hero-col">
          <h1>{content.h1}</h1>
          <div className="hero-tool" id="scan-tool">
            <ScanStudio language={lang} />
          </div>
          <p className="lede"><Rich text={content.heroText} /></p>
        </div>
      </div>
      <main id="main" className="after home">
        {content.sections.map((s) => (
          <Section key={s.id} s={s} />
        ))}
        <section id="ocr-tool" className="section">
          <div className="container section-inner">
            <h2>Text recognition</h2>
            <OcrCard language={lang} />
          </div>
        </section>
        {content.faq && content.faq.length > 0 ? (
          <section id="faq" className="section">
            <div className="container section-inner narrow">
              <h2>FAQ</h2>
              <FaqList faq={content.faq} />
            </div>
          </section>
        ) : null}
        <section className="section closing" aria-label="Get started">
          <div className="container closing-inner">
            <h2>Scan your first page now</h2>
            <p className="section-body">
              <Rich text={content.ctas.find((c) => c.primary)?.label ?? "Start scanning"} />
            </p>
            <a className="btn btn-primary btn-lg" href="#scan-tool">
              Back to the scanner
            </a>
            <p className="example-credit">
              <time dateTime={content.dateModified ?? "2026-12-14"}>
                Last reviewed: {content.dateModified ?? "2026-12-14"}
              </time>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
