// The home page: the tool in its approved first screen (green band, h1 and
// one sentence beside the tool card, the card overlapping into the light
// band below), then the page's sections in content order.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import ScanStudio from "./ScanStudio";
import OcrCard from "./OcrCard";
import { FaqList, Rich, FlowFigure } from "./parts";
import type { NativeRouteProps } from "./registry";
import type { PageSection } from "@/lib/content";

const CASE_IMAGES: Record<string, { src: string; alt: string }> = {
  "交证件扫描件": { src: "/images/id-photo.jpg", alt: "证件资料页平放在浅色桌面上的照片" },
  "报销票据": { src: "/images/receipts-flatlay.jpg", alt: "几张发票和收据平铺摆放" },
  "作业与笔记": { src: "/images/homework-page.jpg", alt: "手写作业本的一页" },
  "多张图合成 PDF": { src: "/images/paper-stack.jpg", alt: "一叠待合并成 PDF 的纸质页面" },
};

function Section({ s }: { s: PageSection }) {
  return (
    <section id={s.id} className="section">
      <div className="container section-inner">
        <h2>{s.title}</h2>
        {s.body ? <p className="section-body"><Rich text={s.body} /></p> : null}
        {s.flow ? <FlowFigure flow={s.flow} /> : null}
        {s.steps ? (
          <div className="steps-grid">
            {s.steps.map((step, i) => (
              <div className="step" key={step.title}>
                <span className="step-num" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3>{step.title}</h3>
                <p><Rich text={step.body} /></p>
              </div>
            ))}
          </div>
        ) : null}
        {s.items ? (
          s.id === "use-cases" ? (
            <div className="case-grid">
              {s.items.map((item) => {
                const img = CASE_IMAGES[item.title];
                return (
                  <div className="case" key={item.title}>
                    {img ? (
                      <figure>
                        <img src={img.src} alt={img.alt} loading="lazy" />
                      </figure>
                    ) : null}
                    <h3>{item.title}</h3>
                    <p><Rich text={item.body} /></p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="privacy-grid">
              {s.items.map((item) => (
                <div className="step" key={item.title}>
                  <span className="step-mark" aria-hidden="true">✓</span>
                  <h3>{item.title}</h3>
                  <p><Rich text={item.body} /></p>
                </div>
              ))}
            </div>
          )
        ) : null}
      </div>
    </section>
  );
}

export default function HomePage({ content, config }: NativeRouteProps) {
  const chrome = chromeConfigOf(config);
  return (
    <>
      <div className="band">
        <SiteHeader config={chrome} />
        <div className="container hero-col">
          <h1>{content.h1}</h1>
          <div className="hero-tool" id="scan-tool">
            <ScanStudio language={config.language} />
          </div>
          <p className="lede"><Rich text={content.heroText} /></p>
        </div>
      </div>
      <main id="main" className="after home">
        {content.sections.map((s) => (
          <Section key={s.id} s={s} />
        ))}
        <section id="ocr-tool" className="section">
          <div className="container section-inner">
            <h2>文字识别</h2>
            <OcrCard language={config.language} />
          </div>
        </section>
        {content.faq && content.faq.length > 0 ? (
          <section id="faq" className="section">
            <div className="container section-inner narrow">
              <h2>常见问题</h2>
              <FaqList faq={content.faq} />
            </div>
          </section>
        ) : null}
        <section className="section closing" aria-label="开始使用">
          <div className="container closing-inner">
            <h2>现在就拍一张</h2>
            <p className="section-body">
              <Rich text={content.ctas.find((c) => c.primary)?.label ?? "开始扫描"} />
            </p>
            <a className="btn btn-primary btn-lg" href="#scan-tool">
              回到扫描工具
            </a>
            <p className="example-credit">
              <time dateTime={content.dateModified ?? "2026-12-05"}>内容最近核对：{content.dateModified ?? "2026-12-05"}</time>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
