// The CamScanner comparison page: the visitor is weighing 扫描全能王 against
// a free web tool. The answer leads (哪边更强、哪边不同、谁该用哪边), the
// verified-differences table is the page's proof, and the page ends at the
// home tool.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";
import { Rich, CtaRow, FaqList, CopyTable } from "./parts";
import { uiStringsFor } from "@/lib/ui-strings";

function Body({ s, language }: { s: PageSection; language?: string }) {
  return (
    <section className="prose-section" id={s.id}>
      <h2>{s.title}</h2>
      {s.body ? <Rich text={s.body} /> : null}
      {s.items ? (
        s.id === "who-chooses-which" ? (
          // 这节是三类读者对号入座：用本站自己的表格样式逐行给出
          // 「选它 → 适合的情况」，给视线一个落点（行头与正文都是原稿文字）。
          <div className="table-wrap">
            <table className="table">
              <tbody>
                {s.items.map((item) => (
                  <tr key={item.title}>
                    <th scope="row">{item.title}</th>
                    <td>{item.body ? <Rich text={item.body} /> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="plain-list">
            {s.items.map((item) => (
              <li key={item.title}>
                <strong>{item.title}</strong>
                {item.body ? <span> <Rich text={item.body} /></span> : null}
              </li>
            ))}
          </ul>
        )
      ) : null}
      {s.table ? <CopyTable table={s.table} language={language} /> : null}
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
  const t = uiStringsFor(config.language);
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
            {content.dateModified ? (
              <p className="example-credit">
                <time dateTime={content.dateModified}>{t.lastChecked}: {content.dateModified}</time>
              </p>
            ) : null}
          </div>
          <div className="prose-col">
            {content.sections.map((s) => (
              <Body key={s.id} s={s} language={config.language} />
            ))}
            {content.faq && content.faq.length > 0 ? (
              <section className="prose-section" id="faq">
                <h2>{t.faqTitle}</h2>
                <FaqList faq={content.faq} />
              </section>
            ) : null}
            <p className="tool-return">
              <a href="/#scan-tool">{t.toolReturnLine}</a>
            </p>
          </div>
        </div>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
