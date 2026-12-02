import { Fragment, type ReactNode } from "react";

const LINK_RE = /\[([^\]]+)\]\(([^)\s]+)\)/g;

// Renders approved copy: [label](url) becomes a link, **text** becomes strong.
export function renderCopy(text: string): ReactNode {
  if (!text) return null;
  const parts: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  LINK_RE.lastIndex = 0;
  while ((match = LINK_RE.exec(text)) !== null) {
    if (match.index > last) parts.push(<Fragment key={`t${key++}`}>{text.slice(last, match.index)}</Fragment>);
    const href = match[2];
    const external = /^https?:\/\//.test(href);
    parts.push(
      <a
        key={`l${key++}`}
        className="inline-link"
        href={href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {match[1]}
      </a>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(<Fragment key={`t${key++}`}>{text.slice(last)}</Fragment>);
  return parts;
}

// Same, but turns **bold** runs into <strong> (used by short labels only).
export function renderEmphasis(text: string): ReactNode {
  const chunks = text.split(/\*\*([^*]+)\*\*/g);
  return chunks.map((chunk, i) =>
    i % 2 === 1 ? <strong key={i}>{chunk}</strong> : <Fragment key={i}>{chunk}</Fragment>,
  );
}
