// The one inline-copy renderer every page shares. Frozen copy carries inline
// markdown — [label](href) links and **bold** spans — and printing those
// strings as bare JSX text leaks visible brackets to the visitor
// (content:markdown-link-leak). Every prose string that comes from `content`
// goes through renderCopy(): plain text passes through untouched, inline
// links render as real anchors (rel="nofollow noopener" on other sites), and
// **bold** renders as <strong>.
import type { ReactNode } from "react";

const INLINE_LINK = /\[([^\]]+)\]\(([^()\s]+)\)/;
const INLINE_BOLD = /\*\*([^*]+)\*\*/;

function renderSegments(text: string, keyBase: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let rest = text;
  let index = 0;
  while (rest.length > 0) {
    const link = INLINE_LINK.exec(rest);
    const bold = INLINE_BOLD.exec(rest);
    const preferLink = link !== null && (bold === null || link.index <= bold.index);
    const match = preferLink ? link : bold;
    if (!match) {
      // No complete pattern left: the remainder is verbatim copy.
      nodes.push(rest);
      break;
    }
    if (match.index > 0) nodes.push(rest.slice(0, match.index));
    const inner = renderSegments(match[1], `${keyBase}-${index}`);
    if (preferLink && link) {
      const href = link[2];
      const external = /^https?:\/\//i.test(href);
      nodes.push(
        <a key={`${keyBase}-${index}`} href={href} {...(external ? { rel: "nofollow noopener" } : {})}>
          {inner}
        </a>
      );
    } else {
      nodes.push(<strong key={`${keyBase}-${index}`}>{inner}</strong>);
    }
    rest = rest.slice(match.index + match[0].length);
    index += 1;
  }
  return nodes;
}

export function renderCopy(text: string | undefined | null): ReactNode {
  const value = String(text ?? "");
  if (!value) return null;
  // Fast path: nothing that could be inline markup stays verbatim.
  if (!value.includes("[") && !value.includes("*")) return value;
  return renderSegments(value, "copy");
}
