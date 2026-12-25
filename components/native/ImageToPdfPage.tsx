// /image-to-pdf/: the images-to-pdf tool standalone, first screen, with the
// approved copy's sections answering how to use it below.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";
import { Rich, CtaRow, ProseSection, CopyTable } from "./parts";
import { uiStringsFor } from "@/lib/ui-strings";
import ImagesToPdfTool from "./ImagesToPdfTool";

function Section({ s, language }: { s: PageSection; language?: string }) {
  return (
    <ProseSection id={s.id} title={s.title} body={s.body}>
      {s.items && s.items.length > 0 ? (
        /* Feature notes as a card grid, not one long list: each item scans
           on its own (plain-list wall). */
        <div className="privacy-grid">
          {s.items.map((item) => (
            <div className="step" key={item.title}>
              <h3>{item.title}</h3>
              <p><Rich text={item.body} /></p>
            </div>
          ))}
        </div>
      ) : null}
      {s.table ? <CopyTable table={s.table} language={language} /> : null}
    </ProseSection>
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
  const t = uiStringsFor(config.language);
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
              <time dateTime={content.dateModified}>{t.lastChecked}: {content.dateModified}</time>
            </p>
          </div>
          <CtaRow ctas={content.ctas} routes={config.routes} />
          <div className="prose-col">
            {content.sections.map((s) => (
              <Section key={s.id} s={s} language={config.language} />
            ))}
            <p className="tool-return">
              <a href="/#scan-tool">{t.itpReturnLine}</a>
            </p>
          </div>
        </div>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
