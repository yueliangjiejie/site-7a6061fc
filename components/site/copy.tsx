import type { ReactNode } from "react";

// The one copy renderer every page pipes frozen prose through: each inline
// markdown link "[label](href)" becomes a real <a> whose visible text is the
// label (outbound https links get rel="nofollow noopener"), each "**bold**"
// span becomes <strong>, and every other word stays verbatim frozen copy.
// Pure and client-safe — no hooks, no server imports — so Server Components
// and "use client" components can both call it.
const INLINE_LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const INLINE_BOLD = /\*\*([^*]+)\*\*/g;

function boldSegments(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  INLINE_BOLD.lastIndex = 0;
  while ((match = INLINE_BOLD.exec(text)) !== null) {
    if (match.index > last) out.push(text.slice(last, match.index));
    out.push(<strong key={`${keyBase}-strong-${out.length}`}>{match[1]}</strong>);
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function renderCopy(value: string | undefined | null): ReactNode {
  const text = String(value ?? "");
  if (!text) return null;
  const out: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  INLINE_LINK.lastIndex = 0;
  while ((match = INLINE_LINK.exec(text)) !== null) {
    if (match.index > last) out.push(...boldSegments(text.slice(last, match.index), `pre-${out.length}`));
    const href = match[2];
    const external = /^https?:\/\//i.test(href);
    out.push(
      <a key={`link-${out.length}`} href={href} rel={external ? "nofollow noopener" : undefined}>
        {boldSegments(match[1], `label-${out.length}`)}
      </a>
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push(...boldSegments(text.slice(last), `tail-${out.length}`));
  return out;
}
