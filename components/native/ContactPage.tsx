// The contact page: the way to reach us lands where the eye does — the form
// is the page's first content, the approved copy answers around it.
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import ContactForm from "../site/ContactForm";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { Rich, CtaRow } from "./parts";

export default function ContactPage({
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
          </div>
          <div className="contact-grid">
            <div className="contact-form-card">
              <h2>{uiStringsFor(config.language).contactFormHeading}</h2>
              <ContactForm language={config.language} />
            </div>
            <div className="prose-col contact-aside">
              {content.sections.map((s) => (
                <section className="prose-section" key={s.id} id={s.id}>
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
              ))}
              <CtaRow ctas={content.ctas} routes={config.routes} />
            </div>
          </div>
        </div>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
