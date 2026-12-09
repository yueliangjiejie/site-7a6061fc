// Approved copy carries [label](href) links; renderCopy renders them as real
// anchors. Server-safe: no lib imports, plain string in, ReactNode out.
import type { ReactNode } from "react";

const LINK_RE = /\[([^\]]+)\]\(([^)\s]+)\)/g;

export function renderCopy(text: string): ReactNode {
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
      <a key={`c${key}`} href={match[2]}>
        {match[1]}
      </a>
    );
    last = match.index + match[0].length;
  }
  if (last < source.length) parts.push(source.slice(last));
  return <>{parts}</>;
}
