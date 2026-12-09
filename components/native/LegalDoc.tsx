// Shared document-reader layout for the legal pages (privacy, terms, refund):
// a centred reading column, the approved sections in order, then the page's
// CTAs as quiet actions.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import { renderCopy } from "../site/copy";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { CtaRow, ProseSection } from "./parts";

type Props = { route: Route; content: PageContent; config: SiteConfig };

export default function LegalDoc({ content, config }: Props) {
  const chrome = chromeConfigOf(config);
  return (
    <>
      <SiteHeader config={chrome} />
      <main id="main" className="container legal-page">
        <header className="page-head">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="lead">{renderCopy(content.heroText)}</p> : null}
        </header>
        <article className="prose-col">
          {content.sections.map((s) => (
            <ProseSection key={s.id} id={s.id} title={s.title} body={s.body} items={s.items} />
          ))}
          <CtaRow ctas={content.ctas} routes={config.routes} />
        </article>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
