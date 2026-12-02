import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/components/site/copy";
import type { PageContent } from "@/lib/content";
import type { Route, SiteConfig } from "@/lib/site-config";

import ImagesToPdf from "./ImagesToPdf";
import OcrCard from "./OcrCard";
import ScanStudio from "./ScanStudio";

type Item = { title?: string; body?: string };
type Step = { title?: string; body?: string };
type Img = { src?: string; alt?: string; caption?: string };
type Section = {
  id: string;
  title?: string;
  body?: string;
  items?: Item[];
  steps?: Step[];
  image?: Img | null;
};

type Props = { route: Route; content: PageContent; config: SiteConfig };

export default function HomePage({ content, config, route }: Props) {
  const sections = (content.sections ?? []) as unknown as Section[];
  const faq = (content.faq ?? []) as { question: string; answer: string }[];
  const last = sections.length - 1;

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="stage">
          <div className="page stage-grid">
            <div className="stage-copy">
              <h1>{content.h1}</h1>
              <p className="stage-lede">{renderCopy(content.heroText)}</p>
              <p className="stage-links">
                <a href="#how-it-works">先看怎么扫</a>
                <a href="/pricing/">专业版价格</a>
              </p>
            </div>
            <ScanStudio language={config.language} />
          </div>
        </section>

        <section className="page tool-row" aria-label="另外两种扫描件">
          <div className="tool-slot tool-card">
            <div className="tool-slot-head">
              <h2>图片转 PDF</h2>
              <p>几张现成的照片，按选中的顺序排进 A4 页面，页边距留白自己选。</p>
            </div>
            <ImagesToPdf language={config.language} />
          </div>
          <div className="tool-slot tool-card">
            <div className="tool-slot-head">
              <h2>文字识别</h2>
              <p>把拍到的纸页识别成可编辑的文字，中文和英文都能认，识别在本页完成。</p>
            </div>
            <OcrCard language={config.language} />
          </div>
        </section>

        {sections.map((section, i) => (
          <section
            key={section.id}
            id={section.id}
            className={`section${i % 2 === 1 ? " section-tint" : ""}`}
          >
            <div className={`page section-grid${section.image?.src ? "" : " section-grid-solo"}`}>
              <div className="section-copy">
                <h2>{section.title}</h2>
                {section.body ? (
                  <div className="prose">
                    <p>{renderCopy(section.body)}</p>
                  </div>
                ) : null}
                {section.steps && section.steps.length > 0 ? (
                  <ol className="steps">
                    {section.steps.map((step, n) => (
                      <li key={step.title ?? n}>
                        <span className="step-num" aria-hidden="true">
                          {n + 1}
                        </span>
                        <h3>{step.title}</h3>
                        <p>{renderCopy(step.body ?? "")}</p>
                      </li>
                    ))}
                  </ol>
                ) : null}
                {section.items && section.items.length > 0 ? (
                  <ul className="cards">
                    {section.items.map((item, n) => (
                      <li className="item" key={item.title ?? n}>
                        <h3>{item.title}</h3>
                        <p>{renderCopy(item.body ?? "")}</p>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {i === last ? (
                  <p className="section-action">
                    <a className="btn btn-primary btn-lg" href="#scan-tool">
                      现在扫一份
                    </a>
                  </p>
                ) : null}
              </div>
              {section.image?.src ? (
                <figure className="media-col">
                  <img src={section.image.src} alt={section.image.alt ?? ""} loading="lazy" />
                  {section.image.caption ? <figcaption>{section.image.caption}</figcaption> : null}
                </figure>
              ) : null}
            </div>
          </section>
        ))}

        {faq.length > 0 ? (
          <section className="section section-tint" id="faq">
            <div className="page faq-grid">
              <h2>常见问题</h2>
              <dl className="faq">
                {faq.map((entry) => (
                  <div key={entry.question}>
                    <dt>{entry.question}</dt>
                    <dd>{renderCopy(entry.answer)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
