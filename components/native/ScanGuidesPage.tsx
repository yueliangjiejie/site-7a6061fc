// The scan-guides directory: each doc type the site explains as a card that
// links to its guide (the list is the page's subject), the general tips,
// the doc-type reference table and the FAQ.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { Rich, CtaRow, FaqList, CopyTable } from "./parts";
import { uiStringsFor } from "@/lib/ui-strings";

function firstHref(text: string): string | undefined {
  const m = /\[[^\]]*\]\(([^)]+)\)/.exec(String(text ?? ""));
  return m ? m[1] : undefined;
}

export default function ScanGuidesPage({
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
  const docList = content.sections.find((s) => s.id === "doc-type-list");
  const tips = content.sections.find((s) => s.id === "general-tips");
  const directory = content.sections.find((s) => s.id === "doc-types-directory");
  const rest = content.sections.filter((s) => !["doc-type-list", "general-tips", "doc-types-directory"].includes(s.id));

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
            {content.datePublished ? (
              <p className="example-credit">
                <time dateTime={content.datePublished}>{t.published}: {content.datePublished}</time>
              </p>
            ) : null}
          </div>
          {docList ? (
            <section className="guide-cards" id={docList.id}>
              <h2>{docList.title}</h2>
              {docList.body ? <p className="section-intro"><Rich text={docList.body} /></p> : null}
              {docList.steps ? (
                <ol className="steps-list">
                  {docList.steps.map((step) => (
                    <li key={step.title}>
                      <div className="step-body">
                        <h3>{step.title}</h3>
                        {step.body ? <p><Rich text={step.body} /></p> : null}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}
              <ul className="guide-card-grid">
                {docList.items?.map((item) => {
                  const href = firstHref(item.body);
                  // 标题才是链接：外层包 a 会把段落里的 Rich 链接嵌进另一个 a
                  // （React 会告警且点击行为错乱），改为仅 h3 可点，段落同级渲染。
                  return (
                    <li key={item.title} className="guide-card">
                      {href ? (
                        <a href={href}>
                          <h3>{item.title}</h3>
                        </a>
                      ) : (
                        <h3>{item.title}</h3>
                      )}
                      <p>
                        <Rich text={item.body} />
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
          {tips ? (
            <section className="prose-section" id={tips.id}>
              <h2>{tips.title}</h2>
              {tips.body ? <p>{tips.body}</p> : null}
              <ul className="plain-list">
                {tips.items?.map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong>
                    {item.body ? <span> <Rich text={item.body} /></span> : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {directory?.table ? (
            <section className="prose-section" id={directory.id}>
              <h2>{directory.title}</h2>
              {directory.body ? <p>{directory.body}</p> : null}
              <CopyTable table={directory.table} language={config.language} />
            </section>
          ) : null}
          {rest.map((s) => (
            <section className="prose-section" key={s.id} id={s.id}>
              <h2>{s.title}</h2>
              {s.body ? <Rich text={s.body} /> : null}
            </section>
          ))}
          {content.faq && content.faq.length > 0 ? (
            <section className="prose-section" id="faq">
              <h2>{uiStringsFor(config.language).faqTitle}</h2>
              <FaqList faq={content.faq} />
            </section>
          ) : null}
          <p className="tool-return">
            <a href="/#scan-tool">{uiStringsFor(config.language).toolReturnLine}</a>
          </p>
        </div>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
