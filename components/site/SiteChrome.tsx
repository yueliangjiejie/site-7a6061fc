"use client";

// The shared chrome: header (brand mark left, nav links grouped, phone menu)
// and footer (link groups, smallprint). Look lives in recipe-styles.ts
// (.nav, .nav-links, .menu-btn, footer, .foot-grid, .foot-note) and
// app/compositions.css.
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { ChromeConfig } from "./chrome-config";

function normalize(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith("/") ? pathname : `${pathname}/`;
}

export type ChromeLabels = {
  skip: string;
  brandHome: string;
  navAria: string;
  menuOpen: string;
  menuClose: string;
};

const defaultChromeLabels: ChromeLabels = {
  skip: "跳到正文",
  brandHome: "首页",
  navAria: "站内导航",
  menuOpen: "打开菜单",
  menuClose: "关闭菜单",
};

export function SiteHeader({
  config,
  currentPath,
  labels,
}: {
  config: ChromeConfig;
  currentPath?: string;
  labels?: Partial<ChromeLabels>;
}) {
  const t = { ...defaultChromeLabels, ...labels };
  const routePathname = usePathname();
  const pathname = currentPath ?? routePathname ?? "/";
  const current = normalize(pathname);
  const [open, setOpen] = useState(false);

  return (
    <>
      <a className="skip-link" href="#main">{t.skip}</a>
      <header className="nav">
      <div className="container nav-inner">
        <a className="brand" href="/" aria-label={`${config.brandName} ${t.brandHome}`}>
          <img src={config.brandLogo} alt="" width={28} height={28} />
          <span>{config.brandName}</span>
        </a>
        <nav className="nav-links" aria-label={t.navAria}>
          {config.nav.map((link) => {
            const href = link.href.length > 1 && !link.href.endsWith("/") ? `${link.href}/` : link.href;
            const isCurrent = current === href;
            return (
              <a key={href} href={href} aria-current={isCurrent ? "page" : undefined}>
                {link.label}
              </a>
            );
          })}
        </nav>
        <button
          type="button"
          className="menu-btn"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? t.menuClose : t.menuOpen}
        </button>
      </div>
      {open ? (
        <div id="site-menu" className="site-menu">
          {config.nav.map((link) => (
            <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </a>
          ))}
          {config.footerGroups.flatMap((group) =>
            group.links
              .filter((link) => !config.nav.some((n) => n.href === link.href))
              .map((link) => (
                <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
                  {link.label}
                </a>
              ))
          )}
        </div>
      ) : null}
    </header>
    </>
  );
}

export function SiteFooter({ config }: { config: ChromeConfig }) {
  return (
    <footer>
      <div className="container">
        <div className="foot-grid">
          {config.footerGroups.map((group) => (
            <div key={group.title} className="foot-group">
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {config.footerNote ? <p className="foot-note">{config.footerNote}</p> : null}
      </div>
    </footer>
  );
}
