// 首页: the scan tool owns the first screen (dark band + instrument card
// crossing its edge, one real photo as proof), then the OCR card, the four
// steps, the local-processing argument, use cases and the FAQ — in the
// approved copy's order.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";
import ScanStudio from "./ScanStudio";
import OcrCard from "./OcrCard";
import { CtaRow, FaqList, Rich } from "./parts";

type Props = { route: Route; content: PageContent; config: SiteConfig };

export default function HomePage({ content, config }: Props) {
  const t = uiStringsFor(config.language ?? "zh");
  const chrome = chromeConfigOf(config);
  const section = (id: string): PageSection | undefined =>
    content.sections.find((s) => s.id === id);
  const hiw = section("how-it-works");
  const local = section("local-processing");
  const cases = section("use-cases");

  return (
    <>
      <SiteHeader config={chrome} />
      <main id="main">
        <section className="hero-band">
          <div className="container">
            <h1>{content.h1}</h1>
            <p className="hero-lead"><Rich text={content.heroText} /></p>
            <CtaRow ctas={content.ctas} routes={config.routes} onDark />
          </div>
        </section>

        <section className="container home-top">
          <div className="tool-wrap">
            <ScanStudio language={config.language ?? "zh"} />
          </div>
          <div className="home-side">
            <figure className="photo-frame vf">
              <img
                src="/images/derived/hero-scan-desk.w960.webp"
                alt="手机正对着桌面上的一叠纸质文件拍摄"
                width={960}
                height={720}
                loading="eager"
              />
              <figcaption>拍摄阶段：镜头对准纸面，边缘交给工具</figcaption>
            </figure>
            <p className="status-strip">{t.trustLine}</p>
          </div>
        </section>

        <section className="container section ocr-row">
          <OcrCard language={config.language ?? "zh"} />
        </section>

        {hiw ? (
          <section id={hiw.id} className="container section">
            <h2>{hiw.title}</h2>
            {hiw.body ? <p className="section-lead">{hiw.body}</p> : null}
            {hiw.steps && hiw.steps.length > 0 ? (
              <ol className="steps">
                {hiw.steps.map((step, i) => (
                  <li key={step.title}>
                    <span className="step-num" aria-hidden="true">
                      {i + 1}
                    </span>
                    <h3>{step.title}</h3>
                    <p>
                      <Rich text={step.body} />
                    </p>
                  </li>
                ))}
              </ol>
            ) : null}
          </section>
        ) : null}

        {local ? (
          <section id={local.id} className="section-panel">
            <div className="container cols-7-5">
              <div>
                <h2>{local.title}</h2>
                {local.body ? (
                  <p>
                    <Rich text={local.body} />
                  </p>
                ) : null}
                {local.items && local.items.length > 0 ? (
                  <ul className="plain-list">
                    {local.items.map((item) => (
                      <li key={item.title}>
                        <h3>{item.title}</h3>
                        <p>
                          <Rich text={item.body} />
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <figure className="photo-frame media-col">
                <img
                  src="/images/derived/browser-workspace.w960.webp"
                  alt="浏览器里的扫描工作台：左侧页面列表，右侧增强后的页面"
                  width={960}
                  height={720}
                  loading="lazy"
                />
                <figcaption>免费层处理全程在浏览器里完成，文件不上传</figcaption>
              </figure>
            </div>
          </section>
        ) : null}

        {cases && cases.items && cases.items.length > 0 ? (
          <section id={cases.id} className="container section">
            <h2>{cases.title}</h2>
            {cases.body ? <p className="section-lead">{cases.body}</p> : null}
            <div className="case-cards">
              {cases.items.map((item) => (
                <div className="case-card" key={item.title}>
                  <h3>{item.title}</h3>
                  <p>
                    <Rich text={item.body} />
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {content.faq && content.faq.length > 0 ? (
          <section className="container section">
            <h2>{t.faqTitle}</h2>
            <FaqList faq={content.faq} />
          </section>
        ) : null}
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
