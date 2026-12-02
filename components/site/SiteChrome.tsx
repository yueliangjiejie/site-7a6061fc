"use client";

import { usePathname } from "next/navigation";

import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

// The shared bar and footer every page renders. Brand on the left, the two
// nav links close together beside it, the one primary action on the far right;
// on a phone the links fold into one menu. The header reads the current path
// itself (usePathname) so aria-current never depends on a page remembering to
// pass it; currentPath stays as an optional override for callers that know
// better than the router.

function withSlash(href: string): string {
  if (!href.startsWith("/")) return href;
  if (href.includes("#")) return href;
  if (href === "/" || href.endsWith("/")) return href;
  return `${href}/`;
}

function isHere(href: string, current: string | undefined): boolean {
  if (!current) return false;
  const a = withSlash(href).replace(/#.*$/, "");
  const b = withSlash(current).replace(/#.*$/, "");
  return a === b;
}

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const t = uiStringsFor(config.language || "zh");
  const pathname = usePathname();
  const current = currentPath ?? pathname ?? undefined;
  const nav = config.nav ?? [];
  const footerGroups = config.footerGroups ?? [];
  const altNav = footerGroups.flatMap((group) => group.links ?? []);
  const seen = new Set(nav.map((link) => link.href));
  const extra = altNav.filter((link) => {
    if (seen.has(link.href)) return false;
    seen.add(link.href);
    return true;
  });

  return (
    <>
      <a className="skip-link" href="#main">
        {t.skipToMain}
      </a>
      <header className="site-header">
        <div className="page bar">
          <a className="brand" href="/">
            {config.brandLogo ? <img className="brand-mark" src={config.brandLogo} alt="" width={30} height={30} /> : null}
            <span>{config.brandName}</span>
          </a>
          <nav className="nav-links" aria-label={config.brandName}>
            {nav.map((link) => (
              <a key={link.href} href={withSlash(link.href)} aria-current={isHere(link.href, current) ? "page" : undefined}>
                {link.label}
              </a>
            ))}
          </nav>
          <div className="head-actions">
            <a className="btn btn-primary header-cta" href="/#scan-tool">
              {t.headerCta}
            </a>
            <details className="phone-menu">
              <summary className="phone-menu-summary" aria-label={t.menuOpen}>
                <span className="phone-menu-icon" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="phone-menu-word">{t.menuOpen}</span>
              </summary>
              <nav className="phone-menu-nav" aria-label={config.brandName}>
                {[...nav, ...extra].map((link) => (
                  <a key={link.href} href={withSlash(link.href)}>
                    {link.label}
                  </a>
                ))}
              </nav>
            </details>
          </div>
        </div>
      </header>
    </>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const t = uiStringsFor(config.language || "zh");
  const groups = config.footerGroups ?? [];
  return (
    <footer className="site-footer">
      <div className="page footer-inner">
        <div className="footer-grid">
          {groups.map((group) => (
            <div className="foot-group" key={group.title}>
              <h2 className="foot-title">{group.title}</h2>
              <ul>
                {(group.links ?? []).map((link) => (
                  <li key={link.href}>
                    <a href={withSlash(link.href)}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="fineprint">{config.footerNote}</p>
        <p className="fineprint">
          © 2026 {config.brandName} · {t.footerDeviceNote}
        </p>
      </div>
    </footer>
  );
}
