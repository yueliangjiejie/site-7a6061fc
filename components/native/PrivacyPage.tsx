// 隐私政策: the whole document runs in the site's reading column — the h1,
// then each frozen section in order with its sub-items beneath it. Every
// prose string goes through the shared copy renderer (components/site/copy)
// so an inline [label](href) in the frozen copy renders as an anchor, never
// as visible bracket text.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import { renderCopy } from "../site/copy";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { CtaRow } from "./parts";

type Props = { route: Route; content: PageContent; config: SiteConfig };

export default function PrivacyPage({ content, config }: Props) {
  const chrome = chromeConfigOf(config);

  return (
    <>
      <SiteHeader config={chrome} />
      <main id="main" className="container">
        <article className="prose-col">
          <header className="page-head">
            <h1>{content.h1}</h1>
            {content.heroText ? <p className="lead">{renderCopy(content.heroText)}</p> : null}
          </header>
          {content.sections.map((section) => (
            <section key={section.id} id={section.id} className="section">
              <h2>{section.title}</h2>
              {section.body ? <p>{renderCopy(section.body)}</p> : null}
              {section.items?.map((item) => (
                <div key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{renderCopy(item.body)}</p>
                </div>
              ))}
            </section>
          ))}
          <CtaRow ctas={content.ctas} routes={config.routes} />
        </article>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
