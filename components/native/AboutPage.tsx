// The about page: who runs the tool, how it works, where the data stays.
// Same article family as the OCR guide: header/footer, page-head with ctas,
// prose sections, FAQ, and closing links back to the tool and its neighbours.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";
import { Rich, CtaRow, FaqList } from "./parts";
import { uiStringsFor } from "@/lib/ui-strings";

function Body({ s }: { s: PageSection }) {
  return (
    <section className="prose-section" id={s.id}>
      <h2>{s.title}</h2>
      {s.body ? <Rich text={s.body} /> : null}
      {s.items ? (
        <ul className="plain-list">
          {s.items.map((item) => (
            <li key={item.title}>
              <strong>{item.title}</strong>
              {item.body ? <span> <Rich text={item.body} /></span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export default function AboutPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const chrome = chromeConfigOf(config);
  return (
    <>
      <SiteHeader config={chrome} />
      <main id="main" className="article-page">
        <div className="container">
          <div className="page-head">
            <h1>{content.h1}</h1>
            <p className="lead">
              <Rich text={content.heroText} />
            </p>
            <CtaRow ctas={content.ctas} routes={config.routes} />
          </div>
          <div className="prose-col">
            {content.sections.map((s) => (
              <Body key={s.id} s={s} />
            ))}
            {content.faq && content.faq.length > 0 ? (
              <section className="prose-section" id="faq">
                <h2>{uiStringsFor(config.language).faqTitle}</h2>
                <FaqList faq={content.faq} />
              </section>
            ) : null}
            <nav className="prose-section" aria-label={uiStringsFor(config.language).relatedPagesAria}>
              <ul className="plain-list">
                <li>
                  <a href="/">{uiStringsFor(config.language).aboutLinkTool}</a>
                </li>
                <li>
                  <a href="/pricing/">{uiStringsFor(config.language).aboutLinkPricing}</a>
                </li>
                <li>
                  <a href="/scan-guides/">{uiStringsFor(config.language).aboutLinkGuides}</a>
                </li>
                <li>
                  <a href="/contact/">{uiStringsFor(config.language).aboutLinkContact}</a>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
