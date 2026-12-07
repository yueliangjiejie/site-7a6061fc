// The CamScanner comparison page: the visitor is weighing 扫描全能王 against
// a free web tool. The answer leads (哪边更强、哪边不同、谁该用哪边), the
// verified-differences table is the page's proof, and the page ends at the
// home tool.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";
import { Rich, CtaRow, FaqList, CopyTable } from "./parts";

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
      {s.table ? <CopyTable table={s.table} /> : null}
    </section>
  );
}

export default function VsCamScannerPage({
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
                <h2>常见问题</h2>
                <FaqList faq={content.faq} />
              </section>
            ) : null}
            <p className="tool-return">
              <a href="/#scan-tool">不装 App，直接用网页版扫描 →</a>
            </p>
          </div>
        </div>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
