// Shared server-side page parts: markdown-link rendering for approved prose,
// CTA rows, FAQ. Pages compose these into their own layouts.
import type { ReactNode } from "react";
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
      {faq.map((item, i) => (
        <details key={item.question} id={`faq-${i + 1}`}>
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
  anchors,
  title,
  body,
  items,
  level = 2,
  children,
}: {
  id?: string;
  /** Extra anchor ids the same section answers (old inbound links stay). */
  anchors?: string[];
  title: string;
  body?: string;
  items?: { title: string; body: string }[];
  level?: 2 | 3;
  children?: ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section id={id} className="prose-section">
      {anchors?.map((a) => (
        <span key={a} id={a} aria-hidden="true" />
      ))}
      <Heading>{title}</Heading>
      {body ? (
        <p>
          <Rich text={body} />
        </p>
      ) : null}
      {items && items.length > 0 ? (
        <ul className="plain-list">
          {items.map((item, i) => (
            <li key={item.title}>
              <h3 id={id ? `${id}-item-${i + 1}` : undefined}>{item.title}</h3>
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

/** A data table from approved copy, with its lastCheckedAt stated once. */
export function CopyTable({
  table,
  language,
}: {
  table: NonNullable<import("@/lib/content").PageSection["table"]>;
  language?: string;
}) {
  const zh = (language ?? "").toLowerCase().startsWith("zh");
  // 对照类表格（≥3 列）在手机上按行重排为带可见字段名的纵向列表（table.compare），
  // 表格语义与原始数据不变；两列规格表保持整表横滑。
  const compare = table.columns.length >= 3;
  return (
    <div className="table-wrap">
      <table className={compare ? "table compare" : "table"}>
        {table.caption ? (
          <caption>
            {table.caption}
            {table.lastCheckedAt ? (
              <>
                {" "}
                <time dateTime={table.lastCheckedAt}>
                  {zh
                    ? `（核对于 ${table.lastCheckedAt.slice(0, 10)}）`
                    : `(reviewed ${table.lastCheckedAt.slice(0, 10)})`}
                </time>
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
          {table.rows.map((row, i) => {
            // The approved copy carries each row's verification source as a
            // plain https URL; render it as a real anchor beside the fact it
            // backs (never dropped, never a bare string).
            const rawSource = typeof row.sourceUrl === "string" ? row.sourceUrl.trim() : "";
            const source = /^https:\/\//i.test(rawSource) ? rawSource : undefined;
            return (
              <tr key={i}>
                {row.cells.map((cell, j) => (
                  <td key={j} data-label={compare ? table.columns[j] : undefined}>
                    <Rich text={cell} />
                    {j === row.cells.length - 1 && source ? (
                      <span className="row-source">
                        {" "}
                        <a href={source} rel="noopener noreferrer">
                          {zh ? "来源" : "source"}
                        </a>
                      </span>
                    ) : null}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
