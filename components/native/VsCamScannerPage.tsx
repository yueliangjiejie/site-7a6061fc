// /vs-camscanner/ (compare — SEO second-tier keyword 扫描全能王替代品): renders
// the frozen copy in content/vs-camscanner.json exactly as written — the
// feature table, the rival-strengths and who-chooses-which item lists the
// copy promises — in the same family as /scan-guides/: same chrome, prose
// column, section markup, shared table component and FAQ. Content only: no
// tool, no sign-in, no checkout, no price on this page.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import { renderCopy } from "../site/CopyText";
import { CtaRow, CopyTable } from "./parts";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";

type Props = { route: Route; content: PageContent; config: SiteConfig };

export default function VsCamScannerPage({ content, config }: Props) {
  const chrome = chromeConfigOf(config);
  const t = uiStringsFor(config.language ?? "zh");
  return (
    <>
      <SiteHeader config={chrome} />
      <main id="main" className="container">
        <article className="prose-col">
          <header className="page-head">
            <h1>{content.h1}</h1>
            {content.heroText ? <p className="lead">{renderCopy(content.heroText)}</p> : null}
          </header>
          <CtaRow ctas={content.ctas} routes={config.routes} />
          {content.sections.map((section) => (
            <section key={section.id} id={section.id} className="section">
              <h2>{section.title}</h2>
              {section.body ? <p>{renderCopy(section.body)}</p> : null}
              {section.table ? <CopyTable table={section.table} /> : null}
              {section.note ? <p>{renderCopy(section.note)}</p> : null}
              {section.items && section.items.length > 0 ? (
                <ul className="plain-list">
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <h3>{item.title}</h3>
                      <p>{renderCopy(item.body)}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
          {content.faq && content.faq.length > 0 ? (
            <section className="section">
              <h2>{t.faqTitle}</h2>
              <div className="faq">
                {content.faq.map((item) => (
                  <details key={item.question}>
                    <summary>{item.question}</summary>
                    <p>{renderCopy(item.answer)}</p>
                  </details>
                ))}
              </div>
            </section>
          ) : null}
        </article>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
