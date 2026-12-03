// 图片转PDF (PRD page inventory, tool_adjacent): the batch-photo → PDF task
// page, built in the scan-guide family — the same chrome, type, palette and
// section parts as /scan-guides/. The working tool behind it is the site's
// existing scan tool on /, which the frozen copy's CTA and inline links point
// at; nothing new runs here, the words in content/image-to-pdf.json are
// rendered as written.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import { renderCopy } from "../site/CopyText";
import { CtaRow } from "./parts";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";

type Props = { route: Route; content: PageContent; config: SiteConfig };

export default function ImageToPdfPage({ content, config }: Props) {
  const chrome = chromeConfigOf(config);
  const t = uiStringsFor(config.language ?? "zh");
  const faq = content.faq ?? [];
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

          {faq.length > 0 ? (
            <section className="section">
              <h2>{t.faqTitle}</h2>
              <div className="faq">
                {faq.map((item) => (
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
