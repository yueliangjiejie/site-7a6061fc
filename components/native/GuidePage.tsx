// The three scan-guide articles (/scan-guides/shenfen-zheng/, /fapiao/,
// /zuoye/): one reading-page system for the same kind of page — the answer
// first (拍哪几页、怎么拍), the approved copy's steps and tips in order,
// FAQ, and a last line that hands the reader to the scan tool by name.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import type { CSSProperties } from "react";
import { Rich, CtaRow, FaqList, ProseSection, CopyTable } from "./parts";
import { uiStringsFor } from "@/lib/ui-strings";
import { resolveHref, type PageSection } from "@/lib/content";
import { imageDerivatives } from "@/lib/images";

// A guide section's own figure, read beside the prose instead of dropped
// (avif/webp sources from the build's derived manifest, jpg fallback).
function GuideFigure({ image }: { image: NonNullable<PageSection["image"]> }) {
  const d = imageDerivatives(image.src);
  const img = d ? (
    <picture>
      {d.sources.map((src) => (
        <source key={src.type} type={src.type} srcSet={src.srcSet} sizes="(min-width: 472px) 26rem, 92vw" />
      ))}
      <img src={image.src} alt={image.alt} loading="lazy" width={d.width} height={d.height} style={{ height: "auto" }} />
    </picture>
  ) : (
    <img src={image.src} alt={image.alt} loading="lazy" />
  );
  return (
    <figure className="media-figure">
      {img}
      {image.caption ? <figcaption>{image.caption}</figcaption> : null}
      {image.credit || image.sourceUrl ? (
        <figcaption className="example-credit">
          {image.sourceUrl ? (
            <a href={image.sourceUrl}>{image.credit || image.sourceUrl}</a>
          ) : (
            image.credit
          )}
        </figcaption>
      ) : null}
    </figure>
  );
}

function Section({ s, language }: { s: PageSection; language?: string }) {
  const body = (
    <>
      <ProseSection id={s.id} anchors={s.anchors} title={s.title} body={s.body} items={s.items} />
      {s.steps ? (
        <ol className="steps-list">
          {s.steps.map((step) => (
            <li key={step.title}>
              <div className="step-body">
                <h3>{step.title}</h3>
                {step.body ? <p><Rich text={step.body} /></p> : null}
                {step.points && step.points.length > 0 ? (
                  <ul className="step-points">
                    {step.points.map((point) => (
                      <li key={point}><Rich text={point} /></li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      {s.table ? <CopyTable table={s.table} language={language} /> : null}
    </>
  );
  if (!s.image) return <section className="prose-section-wrap">{body}</section>;
  // Section with a figure: the kit's sidebar puts the picture beside the prose
  // (no empty right half); below the kit's stack breakpoint it falls back under.
  return (
    <section className="prose-section-wrap prose-media">
      <div className="ss-sidebar" data-direction="rtl" style={{ "--sidebar-target": "26rem" } as CSSProperties}>
        <GuideFigure image={s.image} />
        <div className="prose-media-body">{body}</div>
      </div>
    </section>
  );
}

export default function GuidePage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const chrome = chromeConfigOf(config);
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={chrome} />
      <main id="main" className="article-page">
        <div className="container">
          <div className="page-head">
            <p className="crumb">
              <a href="/scan-guides/">{t.crumbScanGuides}</a>
              <span aria-hidden="true"> / </span>
              <span>{route.navLabel || content.title}</span>
            </p>
            <h1>{content.h1}</h1>
            <p className="lead">
              <Rich text={content.heroText} />
            </p>
            <CtaRow ctas={content.ctas} routes={config.routes} />
            {content.dateModified ? (
              <p className="example-credit">
                <time dateTime={content.dateModified}>{t.lastChecked}: {content.dateModified}</time>
              </p>
            ) : null}
          </div>
          <div className="prose-col">
            {content.sections.map((s) => (
              <Section key={s.id} s={s} language={config.language} />
            ))}
            {content.faq && content.faq.length > 0 ? (
              <section className="prose-section" id="faq">
                <h2>{content.faqTitle || t.faqTitle}</h2>
                <FaqList faq={content.faq} />
              </section>
            ) : null}
            {content.endLinks && content.endLinks.length > 0 ? (
              <div className="tool-return">
                {content.endText ? <p><Rich text={content.endText} /></p> : null}
                <p>
                  {content.endLinks.map((link, index) => (
                    <span key={link.href}>
                      {index > 0 ? " · " : null}
                      <a href={resolveHref(link.href, config.routes)}>{link.label}</a>
                    </span>
                  ))}
                </p>
              </div>
            ) : (
              <p className="tool-return">
                <a href="/#scan-tool">{t.toolReturnGuideLine}</a>
              </p>
            )}
          </div>
        </div>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
