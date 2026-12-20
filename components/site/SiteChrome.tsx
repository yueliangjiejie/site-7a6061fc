"use client";

// The shared chrome: header (brand mark left, nav links grouped, phone menu)
// and footer (link groups, smallprint). Look lives in recipe-styles.ts
// (.nav, .nav-links, .menu-btn, footer, .foot-grid, .foot-note) and
// app/compositions.css. Chrome wording follows the page language the
// renderer passes in (ChromeConfig.language), never the visitor's browser.
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ChromeConfig } from "./chrome-config";

const CHROME_STRINGS = {
  en: {
    skip: "Skip to main content",
    navAria: "Site navigation",
    homeAria: "Scan PDF Online home",
    menuOpen: "Menu",
    menuClose: "Close",
    menuNavAria: "All pages",
    otherHeading: "Chinese pages",
    langLabel: "中文",
    langHref: "/zh/",
    langTitle: "Switch to Chinese",
  },
  zh: {
    skip: "跳到正文",
    navAria: "站内导航",
    homeAria: "Scan PDF Online 首页",
    menuOpen: "菜单",
    menuClose: "关闭",
    menuNavAria: "全部页面",
    otherHeading: "英文页面",
    langLabel: "English",
    langHref: "/",
    langTitle: "切换到英文",
  },
} as const;

function normalize(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith("/") ? pathname : `${pathname}/`;
}

export function SiteHeader({
  config,
  currentPath,
}: {
  config: ChromeConfig;
  currentPath?: string;
}) {
  const routePathname = usePathname();
  const pathname = currentPath ?? routePathname ?? "/";
  const current = normalize(pathname);
  const [open, setOpen] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLElement | null>(null);
  const s = CHROME_STRINGS[config.language === "zh" ? "zh" : "en"];

  // Focus management: opening moves focus to the first menu link, Escape
  // closes and returns focus to the menu button, a route change closes it.
  useEffect(() => {
    setOpen(false);
  }, [current]);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector("a")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // The phone menu lists every page of the site's current language (nav
  // links first), price link included — owner 2026-12.
  const norm = (href: string) => (href.length > 1 && !href.endsWith("/") ? `${href}/` : href);
  const menuLinks = config.pages ?? [
    ...config.nav,
    ...config.footerGroups.flatMap((group) => group.links),
  ];
  const seen = new Set(menuLinks.map((link) => norm(link.href)));
  // otherPages may repeat a link the full page list already shows (nav links,
  // the language switch) — the menu lists every page exactly once.
  const otherPages = (config.otherPages ?? []).filter(
    (link) => !seen.has(norm(link.href)),
  );

  return (
    <>
      <a className="skip-link" href="#main">{s.skip}</a>
      <header className="nav">
      <div className="container nav-inner">
        <a className="brand" href="/" aria-label={s.homeAria}>
          <img src={`${config.brandLogo}?v=20261220blue`} alt="" width={28} height={28} />
          <span>{config.brandName}</span>
        </a>
        <nav className="nav-links" aria-label={s.navAria}>
          {config.nav.map((link) => {
            const href = link.href.length > 1 && !link.href.endsWith("/") ? `${link.href}/` : link.href;
            const isCurrent = current === href;
            return (
              <a key={href} href={href} aria-current={isCurrent ? "page" : undefined}>
                {link.label}
              </a>
            );
          })}
          <a
            className="lang-link"
            href={s.langHref}
            title={s.langTitle}
          >
            {s.langLabel}
          </a>
        </nav>
        <button
          type="button"
          ref={menuBtnRef}
          className="menu-btn"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? s.menuClose : s.menuOpen}
        </button>
      </div>
      {open ? (
        <nav id="site-menu" ref={menuRef} className="site-menu" aria-label={s.menuNavAria}>
          {menuLinks.map((link) => {
            const href = link.href.length > 1 && !link.href.endsWith("/") ? `${link.href}/` : link.href;
            const isCurrent = current === href;
            return (
              <a key={href} href={href} aria-current={isCurrent ? "page" : undefined} onClick={() => setOpen(false)}>
                {link.label}
              </a>
            );
          })}
          <a className="lang-link" href={s.langHref} onClick={() => setOpen(false)}>
            {s.langLabel}
          </a>
          {otherPages.length > 0 ? (
            <>
              <p className="site-menu-heading">{s.otherHeading}</p>
              {otherPages.map((link) => {
                const href = link.href.length > 1 && !link.href.endsWith("/") ? `${link.href}/` : link.href;
                return (
                  <a key={href} href={href} onClick={() => setOpen(false)}>
                    {link.label}
                  </a>
                );
              })}
            </>
          ) : null}
        </nav>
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
