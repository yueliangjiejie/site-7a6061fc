// 联系页: the form is where the eye lands; beside it the short how-to-write
// notes; the long section and the FAQ run below in the reading column, so
// neither column of the grid is left half empty.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";
import ContactForm from "../site/ContactForm";
import { CtaRow, FaqList, ProseSection } from "./parts";

type Props = { route: Route; content: PageContent; config: SiteConfig };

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
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="lead">{content.heroText}</p> : null}
        </header>
        <div className="cols-7-5 contact-grid">
          <div className="contact-form-wrap">
            <ContactForm language={config.language ?? "zh"} />
          </div>
          <aside className="contact-aside">
            {short.map((s) => (
              <ProseSection key={s.id} id={s.id} title={s.title} body={s.body} items={s.items} />
            ))}
            <CtaRow ctas={content.ctas} routes={config.routes} />
          </aside>
        </div>
        <div className="prose-col contact-rest">
          {long.map((s: PageSection) => (
            <ProseSection key={s.id} id={s.id} title={s.title} body={s.body} items={s.items} />
          ))}
        </div>
        {content.faq && content.faq.length > 0 ? (
          <section className="section">
            <h2>{t.faqTitle}</h2>
            <FaqList faq={content.faq} />
          </section>
        ) : null}
        </article>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
