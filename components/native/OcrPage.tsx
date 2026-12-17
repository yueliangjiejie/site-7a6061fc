// The OCR guide: answers "what is OCR text recognition and how do I extract
// text from photos and scans" and points at the browser tool. Same article
// family as the CamScanner comparison page: header/footer, page-head with
// ctas, prose sections, FAQ, and a closing tool-return link.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";
import { Rich, CtaRow, FaqList } from "./parts";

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

export default function OcrPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const chrome = chromeConfigOf(config);
  const zh = (config.language || "zh").toLowerCase().startsWith("zh");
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
                <h2>{zh ? "常见问题" : "FAQ"}</h2>
                <FaqList faq={content.faq} />
              </section>
            ) : null}
            <p className="tool-return">
              <a href="/#scan-tool">{zh ? "不装 App，直接用网页版识别 →" : "No app needed — recognize text in the browser →"}</a>
            </p>
          </div>
        </div>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
