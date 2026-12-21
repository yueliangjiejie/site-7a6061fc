// The three scan-guide articles (/scan-guides/shenfen-zheng/, /fapiao/,
// /zuoye/): one reading-page system for the same kind of page — the answer
// first (拍哪几页、怎么拍), the approved copy's steps and tips in order,
// FAQ, and a last line that hands the reader to the scan tool by name.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";
import { Rich, CtaRow, FaqList, ProseSection, CopyTable } from "./parts";
import { uiStringsFor } from "@/lib/ui-strings";
import { resolveHref } from "@/lib/content";

function Section({ s, language }: { s: PageSection; language?: string }) {
  return (
    <section className="prose-section">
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
