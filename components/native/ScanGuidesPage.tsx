// 扫描指南 (PRD sp-4/sp-5, built by the maker decision in this repair): the
// directory route and the per-doc-type detail routes share this component.
// Both render the frozen copy in content/*.json through the shared copy
// renderer, cross-link each other (directory cards ↔ sibling cards) and hand
// the visitor to the tool in one click. Schema comes from each content file
// (CollectionPage+ItemList for the directory, Article per detail); FAQPage and
// the breadcrumb are added by PageRenderer.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import { renderCopy } from "../site/CopyText";
import { CtaRow } from "./parts";
import { SCAN_GUIDES, scanGuideHref } from "@/lib/scan-guides";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";

type Props = { route: Route; content: PageContent; config: SiteConfig };

export default function ScanGuidesPage({ route, content, config }: Props) {
  const chrome = chromeConfigOf(config);
  const t = uiStringsFor(config.language ?? "zh");
  const isDirectory = route.path === "/scan-guides/";
  const slug = route.path.split("/").filter(Boolean)[1] ?? "";
  const guides = isDirectory ? SCAN_GUIDES : SCAN_GUIDES.filter((guide) => guide.slug !== slug);
  const listHeading = isDirectory ? "按文档类型选你的指南" : "其他提交场景";

  return (
    <>
      <SiteHeader config={chrome} />
      <main id="main" className="container">
        <article className="prose-col">
          <header className="page-head">
            {!isDirectory ? (
              <p className="crumb">
                <a href="/scan-guides/">扫描件制作指南</a>
                {" · "}
                {content.h1}
              </p>
            ) : null}
            <h1>{content.h1}</h1>
            {content.heroText ? <p className="lead">{renderCopy(content.heroText)}</p> : null}
          </header>
          <CtaRow ctas={content.ctas} routes={config.routes} />
          {content.sections.map((section) => (
            <section key={section.id} id={section.id} className="section">
              <h2>{section.title}</h2>
              {section.body ? <p>{renderCopy(section.body)}</p> : null}
              {section.items && section.items.length > 0 ? (
                <ul className="plain-list">
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <h3>{item.title}</h3>
                      <p>{renderCopy(item.body)}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
          <section className="section" id={isDirectory ? "guide-list" : "other-guides"}>
            <h2>{listHeading}</h2>
            <div className="guide-cards">
              {guides.map((guide) => (
                <a key={guide.slug} className="guide-card" href={scanGuideHref(guide.slug)}>
                  <span className="guide-card-type">{guide.docType}扫描件</span>
                  <h3>{guide.keyword}怎么做</h3>
                  <p>{guide.blurb}</p>
                  <span className="guide-card-go">{isDirectory ? "查看做法" : "看这一篇"}</span>
                </a>
              ))}
            </div>
          </section>
          {content.faq && content.faq.length > 0 ? (
            <section className="section">
              <h2>{t.faqTitle}</h2>
              <div className="faq">
                {content.faq.map((item) => (
                  <details key={item.question}>
                    <summary>{item.question}</summary>
                    <p>{renderCopy(item.answer)}</p>
                  </details>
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
