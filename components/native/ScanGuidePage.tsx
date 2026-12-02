import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/components/site/copy";
import type { PageContent } from "@/lib/content";
import type { Route, SiteConfig } from "@/lib/site-config";

import { PageHead } from "./blocks";

type Props = { route: Route; content: PageContent; config: SiteConfig };

type Item = { title?: string; body?: string };
type Step = { title?: string; body?: string };
type Block = {
  id: string;
  title?: string;
  body?: string;
  items?: Item[];
  steps?: Step[];
};

type Hero = { src?: string; alt?: string; caption?: string };

export default function ScanGuidePage({ route, content, config }: Props) {
  const sections = (content.sections ?? []) as unknown as Block[];
  const faq = content.faq ?? [];
  const ctas = content.ctas ?? [];
  const primary = ctas.find((cta) => cta.primary) ?? ctas[0];
  const toolHref = primary && primary.href !== "/" ? primary.href : "/#scan-tool";
  const hero = (content.hero ?? null) as unknown as Hero | null;

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <div className="page">
          <PageHead title={content.h1} lead={content.heroText} />
        </div>
        <div className="page">
          <article className="reading-col">
            {hero?.src ? (
              <figure className="fig">
                <img src={hero.src} alt={hero.alt ?? ""} />
                {hero.caption ? <figcaption>{hero.caption}</figcaption> : null}
              </figure>
            ) : null}
            {sections.map((section) => {
              const isClosing = section.id === "start-scanning";
              return (
                <section className="prose-section" id={section.id} key={section.id}>
                  {section.title ? <h2>{section.title}</h2> : null}
                  {section.body ? <p className="prose">{renderCopy(section.body)}</p> : null}
                  {section.steps?.length ? (
                    <ol className="step-list">
                      {section.steps.map((step) => (
                        <li key={step.title}>
                          <p className="step-title">{step.title}</p>
                          {step.body ? <p className="step-body">{renderCopy(step.body)}</p> : null}
                        </li>
                      ))}
                    </ol>
                  ) : null}
                  {section.items?.length ? (
                    <ul className="item-list">
                      {section.items.map((item) => (
                        <li key={item.title}>
                          <p className="item-title">{item.title}</p>
                          {item.body ? <p className="item-body">{renderCopy(item.body)}</p> : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {isClosing && primary ? (
                    <p className="guide-cta">
                      <a className="btn btn-primary btn-lg" href={toolHref}>
                        {primary.label}
                      </a>
                    </p>
                  ) : null}
                </section>
              );
            })}
            {faq.length ? (
              <section className="prose-section" id="faq">
                <h2>常见问题</h2>
                <div className="faq">
                  {faq.map((entry) => (
                    <details key={entry.question}>
                      <summary>{entry.question}</summary>
                      <p>{renderCopy(entry.answer)}</p>
                    </details>
                  ))}
                </div>
              </section>
            ) : null}
          </article>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
