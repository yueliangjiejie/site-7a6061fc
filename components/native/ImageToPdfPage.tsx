// /image-to-pdf/: the images-to-pdf tool standalone, first screen, with the
// approved copy's sections answering how to use it below.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";
import { Rich, CtaRow, ProseSection, CopyTable } from "./parts";
import ImagesToPdfTool from "./ImagesToPdfTool";

function Section({ s }: { s: PageSection }) {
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
      {s.table ? <CopyTable table={s.table} /> : null}
    </section>
  );
}

export default function ImageToPdfPage({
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
      <main id="main" className="tool-page">
        <div className="container">
          <div className="page-head">
            <h1>{content.h1}</h1>
            <div className="tool-stage" id="images-to-pdf-tool">
              <ImagesToPdfTool language={config.language} />
            </div>
            <p className="lead">
              <Rich text={content.heroText} />
            </p>
            <p className="example-credit">
              <time dateTime={content.dateModified}>内容最近核对：{content.dateModified}</time>
            </p>
          </div>
          <CtaRow ctas={content.ctas} routes={config.routes} />
          <div className="prose-col">
            {content.sections.map((s) => (
              <Section key={s.id} s={s} />
            ))}
            <p className="tool-return">
              <a href="/#scan-tool">手机拍照直接转 PDF？用首页的扫描工具 →</a>
            </p>
          </div>
        </div>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
