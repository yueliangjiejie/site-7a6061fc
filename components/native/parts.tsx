// Shared server-side page parts: markdown-link rendering for approved prose,
// CTA rows, FAQ. Pages compose these into their own layouts.
import { Fragment, type ReactNode } from "react";
import type { PageCta } from "@/lib/content";
import type { Route } from "@/lib/site-config";
import { resolveHref } from "@/lib/content";

const LINK_RE = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Renders approved prose with its [label](href) links intact. */
export function Rich({ text }: { text: string }): ReactNode {
  const source = String(text ?? "");
  const parts: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  LINK_RE.lastIndex = 0;
  while ((match = LINK_RE.exec(source))) {
    if (match.index > last) parts.push(source.slice(last, match.index));
    key += 1;
    parts.push(
      <a key={`l${key}`} href={match[2]}>
        {match[1]}
      </a>
    );
    last = match.index + match[0].length;
  }
  if (last < source.length) parts.push(source.slice(last));
  return <>{parts}</>;
}

export function CtaRow({
  ctas,
  routes,
  onDark = false,
}: {
  ctas: PageCta[];
  routes: Route[];
  onDark?: boolean;
}) {
  const list = ctas.filter((cta) => cta.action !== "checkout");
  if (list.length === 0) return null;
  return (
    <div className={`cta-row${onDark ? " cta-row-on-dark" : ""}`}>
      {list.map((cta, i) => (
        <a
          key={`${cta.href}-${cta.label}`}
          className={cta.primary ? "btn btn-primary" : onDark ? "quiet-link-dark" : "btn btn-secondary"}
          href={resolveHref(cta.href, routes)}
        >
          {cta.label}
        </a>
      ))}
    </div>
  );
}

export function FaqList({ faq }: { faq: { question: string; answer: string }[] }) {
  return (
    <div className="faq">
      {faq.map((item) => (
        <details key={item.question}>
          <summary>{item.question}</summary>
          <p>
            <Rich text={item.answer} />
          </p>
        </details>
      ))}
    </div>
  );
}

/** A reading section: title, prose body, optional item list. */
export function ProseSection({
  id,
  title,
  body,
  items,
  level = 2,
  children,
}: {
  id?: string;
  title: string;
  body?: string;
  items?: { title: string; body: string }[];
  level?: 2 | 3;
  children?: ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section id={id} className="prose-section">
      <Heading>{title}</Heading>
      {body ? (
        <p>
          <Rich text={body} />
        </p>
      ) : null}
      {items && items.length > 0 ? (
        <ul className="plain-list">
          {items.map((item) => (
            <li key={item.title}>
              <h3>{item.title}</h3>
              <p>
                <Rich text={item.body} />
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      {children}
    </section>
  );
}

/** A process drawn in code: chained chips under a caption, inside a figure
 *  so a screen of prose gets somewhere to land. */
export function FlowFigure({ flow }: { flow: NonNullable<import("@/lib/content").PageSection["flow"]> }) {
  return (
    <figure className="flow-figure">
      <div className="flow-strip">
        {flow.steps.map((step, i) => (
          <Fragment key={step}>
            {i > 0 ? <span className="flow-arrow" aria-hidden="true">→</span> : null}
            <span className="flow-chip">{step}</span>
          </Fragment>
        ))}
      </div>
      <figcaption>{flow.label}</figcaption>
    </figure>
  );
}

/** A data table from approved copy, with its lastCheckedAt stated once. */
export function CopyTable({ table }: { table: NonNullable<import("@/lib/content").PageSection["table"]> }) {
  return (
    <div className="table-wrap">
      <table className="table">
        {table.caption ? (
          <caption>
            {table.caption}
            {table.lastCheckedAt ? (
              <>
                {" "}
                <time dateTime={table.lastCheckedAt}>（核对于 {table.lastCheckedAt.slice(0, 10)}）</time>
              </>
            ) : null}
          </caption>
        ) : null}
        <thead>
          <tr>
            {table.columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i}>
              {row.cells.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
