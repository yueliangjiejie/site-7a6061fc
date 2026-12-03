// 联系页: the form is where the eye lands; beside it the short how-to-write
// notes; the long section and the FAQ run below in the reading column, so
// neither column of the grid is left half empty. Gate repair: every frozen
// prose string renders through the shared copy renderer (bare expressions
// leaked [label](href) brackets) and accent text uses the ink token, never
// the fill hue.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageCta, PageSection } from "@/lib/content";
import { resolveHref } from "@/lib/content";
import { renderCopy } from "../site/CopyText";
import ContactForm from "../site/ContactForm";

type Props = { route: Route; content: PageContent; config: SiteConfig };

function ContactSection({ section, panel }: { section: PageSection; panel?: boolean }) {
  return (
    <section
      id={section.id}
      className={panel ? "contact-note bg-surface rounded-panel p-group" : "contact-note"}
    >
      <h2>{renderCopy(section.title)}</h2>
      <p>{renderCopy(section.body)}</p>
      {section.items && section.items.length > 0 ? (
        <div className="contact-items grid content-start gap-related">
          {section.items.map((item) => (
            <div key={item.title}>
              <h3>{renderCopy(item.title)}</h3>
              <p>{renderCopy(item.body)}</p>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function ContactCtas({ ctas, routes }: { ctas: PageCta[]; routes: Route[] }) {
  return (
    <div className="contact-ctas flex flex-wrap gap-related">
      {ctas.map((cta) => (
        <a
          key={cta.label}
          href={resolveHref(cta.href, routes)}
          className={
            cta.primary
              ? "contact-cta inline-flex min-h-12 items-center rounded-control bg-accent px-5 py-3 text-on-accent hover:opacity-90"
              : "contact-cta inline-flex min-h-12 items-center rounded-control border border-accent-line bg-surface px-5 py-3 text-accent-ink hover:opacity-90"
          }
        >
          {renderCopy(cta.label)}
        </a>
      ))}
    </div>
  );
}

export default function ContactPage({ content, config }: Props) {
  const t = uiStringsFor(config.language ?? "zh");
  const chrome = chromeConfigOf(config);
  const short = content.sections.filter((s) => s.id !== "what-to-write");
  const long = content.sections.filter((s) => s.id === "what-to-write");

  return (
    <>
      <SiteHeader config={chrome} />
      <main id="main" className="container contact-page">
        <article>
          <header className="page-head">
            <h1>{renderCopy(content.h1)}</h1>
            {content.heroText ? <p className="lead">{renderCopy(content.heroText)}</p> : null}
          </header>
          <div className="cols-7-5 contact-grid">
            <div className="contact-form-wrap">
              <ContactForm language={config.language ?? "zh"} />
            </div>
            <aside className="contact-aside grid content-start gap-group">
              {short.map((s) => (
                <ContactSection key={s.id} section={s} panel />
              ))}
              <ContactCtas ctas={content.ctas} routes={config.routes} />
            </aside>
          </div>
          <div className="prose-col contact-rest grid content-start gap-section">
            {long.map((s) => (
              <ContactSection key={s.id} section={s} />
            ))}
          </div>
          {content.faq && content.faq.length > 0 ? (
            <section className="section">
              <h2>{t.faqTitle}</h2>
              <div className="faq-list grid content-start gap-group">
                {content.faq.map((entry) => (
                  <div key={entry.question} className="faq-item">
                    <h3>{renderCopy(entry.question)}</h3>
                    <p>{renderCopy(entry.answer)}</p>
                  </div>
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
