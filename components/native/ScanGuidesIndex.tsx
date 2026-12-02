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
  table?: {
    caption?: string;
    columns?: string[];
    headers?: string[];
    rows?: { cells: string[] }[];
  };
};

const GUIDE_LINK = /\]\((\/[^)\s]+)\)/;

function guideHref(body: string | undefined): string | undefined {
  const hit = GUIDE_LINK.exec(body ?? "");
  return hit ? hit[1] : undefined;
}

function GuideSection({ section }: { section: Block }) {
  // The guide picker: three materials, each card carrying the sentence the
  // approved copy writes about it and the link to its own guide page.
  if (section.id === "doc-type-list") {
    return (
      <section id={section.id}>
        <div className="section-head">
          <h2>{section.title}</h2>
          {section.body ? <p className="prose">{renderCopy(section.body)}</p> : null}
        </div>
        <ul className="guide-grid">
          {(section.items ?? []).map((item) => {
            const href = guideHref(item.body);
            return (
              <li className="guide-card" key={item.title}>
                <h3>
                  {href ? (
                    <a className="inline-link" href={href}>
                      {item.title}
                    </a>
                  ) : (
                    item.title
                  )}
                </h3>
                <p>{renderCopy(item.body ?? "")}</p>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  return (
    <section className="prose-section" id={section.id}>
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
        <ul className="item-list item-list--columns">
          {section.items.map((item) => (
            <li key={item.title}>
              <p className="item-title">{item.title}</p>
              {item.body ? <p className="item-body">{renderCopy(item.body)}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {section.table && (section.table.rows ?? []).length ? (
        <div className="table-wrap">
          <table className="table">
            {section.table.caption ? <caption>{section.table.caption}</caption> : null}
            <thead>
              <tr>
                {(section.table.columns ?? section.table.headers ?? []).map((head) => (
                  <th key={head} scope="col">
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(section.table.rows ?? []).map((row) => (
                <tr key={row.cells.join("|")}>
                  {row.cells.map((cell, index) => (
                    <td key={index}>{renderCopy(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

export default function ScanGuidesIndex({ route, content, config }: Props) {
  const sections = (content.sections ?? []) as unknown as Block[];
  const faq = content.faq ?? [];
  const ctas = content.ctas ?? [];
  const primary = ctas.find((cta) => cta.primary) ?? ctas[0];
  const toolHref = primary && primary.href !== "/" ? primary.href : "/#scan-tool";

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <div className="page">
          <PageHead title={content.h1} lead={content.heroText} />
        </div>
        <div className="page section-stack">
          {sections.map((section) =>
            section.id === "scan-now" ? (
              <section className="cta-band" id={section.id} key={section.id}>
                <div>
                  <h2>{section.title}</h2>
                  {section.body ? <p className="prose">{renderCopy(section.body)}</p> : null}
                </div>
                {primary ? (
                  <a className="btn btn-primary btn-lg" href={toolHref}>
                    {primary.label}
                  </a>
                ) : null}
              </section>
            ) : (
              <GuideSection section={section} key={section.id} />
            )
          )}
        </div>
        {faq.length ? (
          <div className="page">
            <div className="faq-block">
              <h2>常见问题</h2>
              <div className="faq">
                {faq.map((entry) => (
                  <details key={entry.question}>
                    <summary>{entry.question}</summary>
                    <p>{renderCopy(entry.answer)}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
