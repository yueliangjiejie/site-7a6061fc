import type { ReactNode } from "react";

import { renderCopy } from "@/components/site/copy";

export type BlockItem = { title?: string; body?: string; href?: string };
export type BlockTable = {
  caption?: string;
  headers?: string[];
  columns?: unknown;
  rows?: unknown;
  lastCheckedAt?: string;
};
export type BlockImage = { src?: string; alt?: string; caption?: string; credit?: string; width?: number; height?: number };
export type Block = {
  id: string;
  title?: string;
  body?: string;
  items?: BlockItem[];
  steps?: BlockItem[];
  table?: BlockTable;
  image?: BlockImage;
};

export function bullets(section: { items?: BlockItem[] }): string[] {
  return (section.items ?? []).map((item) => item.body ?? "").filter(Boolean);
}

export function Figure({ image, className = "" }: { image?: BlockImage; className?: string }) {
  if (!image?.src) return null;
  return (
    <figure className={`fig ${className}`.trim()}>
      <img
        src={image.src}
        alt={image.alt ?? ""}
        width={image.width}
        height={image.height}
        loading="lazy"
        decoding="async"
      />
      {image.caption || image.credit ? (
        <figcaption>
          {image.caption ? <span>{image.caption}</span> : null}
          {image.credit ? <span className="fig-credit">{image.credit}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}

/** Columns the copy marks as metadata, never a table column. */
const META_KEYS = new Set(["recordkey", "observedat", "lastcheckedat", "sourceurl", "sourcelabel", "id"]);

const columnKey = (column: unknown): string => {
  if (typeof column === "string") return column;
  const record = column as { key?: string; label?: string; id?: string };
  return record.key ?? record.id ?? "";
};

const columnLabel = (column: unknown): string => {
  if (typeof column === "string") return column;
  const record = column as { label?: string; title?: string; key?: string };
  return record.label ?? record.title ?? record.key ?? "";
};

/** A stored date read by a person: 2026-11-28 → 2026 年 11 月 28 日. */
export function humanDate(value: string): string | null {
  const iso = String(value ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const date = new Date(iso.length <= 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getUTCFullYear()} 年 ${date.getUTCMonth() + 1} 月 ${date.getUTCDate()} 日`;
}

export function DataTable({ table }: { table?: BlockTable }) {
  if (!table) return null;
  const cols = Array.isArray(table.columns) ? (table.columns as unknown[]) : [];
  const keys = cols.map(columnKey);
  const head: string[] = table.headers ?? cols.map(columnLabel);
  const raw = Array.isArray(table.rows) ? (table.rows as unknown[]) : [];
  const rows: string[][] = raw.map((r) => {
    if (Array.isArray(r)) return r.map((cell) => String(cell ?? ""));
    const record = r as Record<string, unknown> & { cells?: unknown };
    if (Array.isArray(record.cells)) return (record.cells as unknown[]).map((cell) => String(cell ?? ""));
    const byKeys = keys.filter(Boolean).map((key) => String(record[key] ?? ""));
    if (byKeys.some((cell) => cell !== "")) return byKeys;
    return Object.entries(record)
      .filter(([key]) => !META_KEYS.has(key.toLowerCase()))
      .map(([, cell]) => String(cell ?? ""));
  });
  if (rows.length === 0) return null;
  const width = Math.max(head.length, ...rows.map((row) => row.length));
  const checked = table.lastCheckedAt ? humanDate(table.lastCheckedAt) : null;
  return (
    <div className="table-block">
      <div className="table-wrap">
        <table>
          {table.caption ? <caption>{table.caption}</caption> : null}
          {head.length > 0 ? (
            <thead>
              <tr>
                {head.map((cell, i) => (
                  <th key={i} scope="col">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
          ) : null}
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {Array.from({ length: width }).map((_, j) => {
                  const cell = row[j] ?? "";
                  const label = head[j] ?? "";
                  return j === 0 ? (
                    <th key={j} scope="row">
                      {renderCopy(cell)}
                    </th>
                  ) : (
                    <td key={j} data-label={label}>
                      {renderCopy(cell)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {checked ? (
        <p className="table-note">
          <time dateTime={String(table.lastCheckedAt).slice(0, 10)}>{checked}核对</time>
        </p>
      ) : null}
    </div>
  );
}

export function Steps({ steps, numbered = true }: { steps?: BlockItem[]; numbered?: boolean }) {
  if (!steps || steps.length === 0) return null;
  return (
    <ol className={numbered ? "step-list" : "plain-list"}>
      {steps.map((step, i) => (
        <li key={i}>
          <p className="step-title">{step.title}</p>
          {step.body ? <p className="step-body">{renderCopy(step.body)}</p> : null}
        </li>
      ))}
    </ol>
  );
}

export function Items({ items, columns = false }: { items?: BlockItem[]; columns?: boolean }) {
  if (!items || items.length === 0) return null;
  return (
    <ul className={columns ? "item-list item-list--columns" : "item-list"}>
      {items.map((item, i) => (
        <li key={i}>
          {item.title ? <p className="item-title">{renderCopy(item.title)}</p> : null}
          {item.body ? <p className="item-body">{renderCopy(item.body)}</p> : null}
          {item.href ? (
            <a className="inline-link" href={item.href}>
              {item.title ?? item.href}
            </a>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

// Everything a section carries, in the order the copy states it.
export function SectionBody({ section }: { section: Block }) {
  return (
    <>
      {section.body ? <p className="prose">{renderCopy(section.body)}</p> : null}
      <Steps steps={section.steps} />
      <Items items={section.items} />
      <DataTable table={section.table} />
      <Figure image={section.image} />
    </>
  );
}

export function FaqBlock({
  faq,
  title,
  id = "faq",
}: {
  faq?: { question: string; answer: string }[];
  title: string;
  id?: string;
}) {
  if (!faq || faq.length === 0) return null;
  return (
    <section className="faq-block" id={id} aria-label={title}>
      <h2>{title}</h2>
      <div className="faq">
        {faq.map((entry, i) => (
          <details key={i} open={i === 0}>
            <summary>{entry.question}</summary>
            <p>{renderCopy(entry.answer)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function PageHead({ title, lead }: { title: string; lead?: string }) {
  return (
    <header className="page-head">
      <h1 className="page-title">{title}</h1>
      {lead ? <p className="page-lede">{renderCopy(lead)}</p> : null}
    </header>
  );
}

export function ProseSections({
  sections,
  className = "",
}: {
  sections: Block[];
  className?: string;
}): ReactNode {
  return (
    <div className={`section-stack ${className}`.trim()}>
      {sections.map((section) => (
        <section className="prose-section" id={section.id} key={section.id}>
          {section.title ? <h2>{section.title}</h2> : null}
          <SectionBody section={section} />
        </section>
      ))}
    </div>
  );
}
