// The three scan-guide articles (/scan-guides/shenfen-zheng/, /fapiao/,
// /zuoye/): one reading-page system for the same kind of page — the answer
// first (拍哪几页、怎么拍), the approved copy's steps and tips in order,
// FAQ, and a last line that hands the reader to the scan tool by name.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";
import { Rich, CtaRow, FaqList, ProseSection, CopyTable } from "./parts";

function Section({ s, language }: { s: PageSection; language?: string }) {
  return (
    <section className="prose-section">
      <ProseSection id={s.id} title={s.title} body={s.body} items={s.items} />
      {s.steps ? (
        <ol className="steps-list">
          {s.steps.map((step) => (
            <li key={step.title}>
              <h3>{step.title}</h3>
              <p><Rich text={step.body} /></p>
            </li>
          ))}
        </ol>
      ) : null}
      {s.table ? <CopyTable table={s.table} language={language} /> : null}
    </section>
  );
}

export default function GuidePage({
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
            <p className="crumb">
              <a href="/scan-guides/">{zh ? "扫描指南" : "Scan guides"}</a>
              <span aria-hidden="true"> / </span>
              <span>{content.title}</span>
            </p>
            <h1>{content.h1}</h1>
            <p className="lead">
              <Rich text={content.heroText} />
            </p>
            <CtaRow ctas={content.ctas} routes={config.routes} />
            {content.dateModified ? (
              <p className="example-credit">
                <time dateTime={content.dateModified}>{zh ? `内容最近核对：${content.dateModified}` : `Content last checked: ${content.dateModified}`}</time>
              </p>
            ) : null}
          </div>
          <div className="prose-col">
            {content.sections.map((s) => (
              <Section key={s.id} s={s} language={config.language} />
            ))}
            {content.faq && content.faq.length > 0 ? (
              <section className="prose-section" id="faq">
                <h2>{zh ? "常见问题" : "FAQ"}</h2>
                <FaqList faq={content.faq} />
              </section>
            ) : null}
            <p className="tool-return">
              <a href="/#scan-tool">{zh ? "打开扫描工具，拍完就导出 →" : "Open the scan tool — shoot, then export →"}</a>
            </p>
          </div>
        </div>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
