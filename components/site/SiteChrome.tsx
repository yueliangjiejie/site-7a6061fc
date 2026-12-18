"use client";

// The shared chrome: header (brand mark left, nav links grouped, phone menu)
// and footer (link groups, smallprint). Look lives in recipe-styles.ts
// (.nav, .nav-links, .menu-btn, footer, .foot-grid, .foot-note) and
// app/compositions.css. Chrome wording follows the page language the
// renderer passes in (ChromeConfig.language), never the visitor's browser.
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { ChromeConfig } from "./chrome-config";
import { AccountArea, type AccountAreaLabels } from "../AccountArea";

const CHROME_STRINGS = {
  en: {
    skip: "Skip to main content",
    navAria: "Site navigation",
    homeAria: "Scan PDF Online home",
    menuOpen: "Menu",
    menuClose: "Close",
    langLabel: "中文",
    langHref: "/zh/",
    langTitle: "Switch to Chinese",
    account: {
      signIn: "Sign in",
      comingSoon: "Sign-in coming soon",
      signOut: "Sign out",
      manage: "Manage subscription",
      upgrade: "Upgrade",
      account: "Account",
      plan: (name) => `Plan: ${name}`,
    },
  },
  zh: {
    skip: "跳到正文",
    navAria: "站内导航",
    homeAria: "Scan PDF Online 首页",
    menuOpen: "菜单",
    menuClose: "关闭",
    langLabel: "English",
    langHref: "/",
    langTitle: "切换到英文",
    account: {
      signIn: "登录",
      comingSoon: "登录功能即将开放",
      signOut: "退出登录",
      manage: "管理订阅",
      upgrade: "升级",
      account: "账户",
      plan: (name) => `方案：${name}`,
    },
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
  const s = CHROME_STRINGS[config.language === "zh" ? "zh" : "en"];

  return (
    <>
      <a className="skip-link" href="#main">{s.skip}</a>
      <header className="nav">
      <div className="container nav-inner">
        <a className="brand" href="/" aria-label={s.homeAria}>
          <img src={config.brandLogo} alt="" width={28} height={28} />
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
        <div className="header-account">
          <AccountArea labels={s.account as unknown as AccountAreaLabels} />
        </div>
        <button
          type="button"
          className="menu-btn"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? s.menuClose : s.menuOpen}
        </button>
      </div>
      {open ? (
        <div id="site-menu" className="site-menu">
          {config.nav.map((link) => (
            <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </a>
          ))}
          <a className="lang-link" href={s.langHref} onClick={() => setOpen(false)}>
            {s.langLabel}
          </a>
          <AccountArea layout="list" labels={s.account as unknown as AccountAreaLabels} />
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
