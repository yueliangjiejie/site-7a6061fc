"use client";

// The site's shared chrome: header (brand logo, grouped nav, main action,
// phone menu) and footer (groups, note, smallprint). Styled from the design
// tokens in app/globals.css. The site launches free first — free use needs no
// account and nothing is for sale yet, so the chrome carries neither a
// sign-in nor a buy control; a later change turns sign-in and payments on.
// The header also fires the page_view event once per page and mounts the
// owner's analytics tags (production only).

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { uiStringsFor } from "@/lib/ui-strings";
import { trackPageView } from "@/lib/analytics";
import AnalyticsTags, { type AnalyticsTagSet } from "./AnalyticsTags";

export type ChromeLink = { label: string; href: string };
export type ChromeConfig = {
  brandName: string;
  brandLogo?: string;
  language?: string;
  nav: ChromeLink[];
  footerGroups: { label: string; items: ChromeLink[] }[];
  footerNote?: string;
  analyticsTags?: AnalyticsTagSet;
};

export function BrandMark({ size = 26 }: { size?: number }) {
  // The signature: a document inside viewfinder corner brackets.
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 26 26"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2 7V4a2 2 0 0 1 2-2h3M19 2h3a2 2 0 0 1 2 2v3M24 19v3a2 2 0 0 1-2 2h-3M7 24H4a2 2 0 0 1-2-2v-3"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M8.5 8.5h9M8.5 13h9M8.5 17.5h5.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}

export function SiteHeader({
  config,
  currentPath,
}: {
  config: ChromeConfig;
  // The path to mark as current in the nav. Server-rendered callers
  // (FrozenCopy, NativeToolHome) pass it instead of relying on usePathname().
  currentPath?: string;
}) {
  const t = uiStringsFor(config.language ?? "zh");
  const pathname = currentPath ?? (usePathname() || "/");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    trackPageView();
  }, []);

  const isCurrent = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href.replace(/\/$/, ""));

  return (
    <>
      <AnalyticsTags tags={config.analyticsTags ?? {}} enabled={process.env.NEXT_PUBLIC_BUILD_ENV === "production"} />
      <a className="skip-link" href="#main">
        {t.skipToMain}
      </a>
      <header className="site-header">
        <div className="container header-bar">
          <a className="brand" href="/" aria-label={config.brandName}>
            {config.brandLogo ? (
              <img
                className="brand-logo"
                src={config.brandLogo}
                alt=""
                width={26}
                height={26}
              />
            ) : (
              <BrandMark />
            )}
            <span>{config.brandName}</span>
          </a>
          <nav className="site-nav" aria-label="主导航">
            {config.nav.map((link) => (
              <a
                key={link.href}
                href={link.href}
                aria-current={isCurrent(link.href) ? "page" : undefined}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <span className="header-cta">
            <a className="btn btn-primary btn-sm" href="/">
              {t.headerCta}
            </a>
          </span>
          <button
            type="button"
            className="menu-btn"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? t.menuClose : t.menuOpen}
            onClick={() => setOpen((v) => !v)}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
              {open ? (
                <path
                  d="M4 4l12 12M16 4L4 16"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M3 5h14M3 10h14M3 15h14"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>
          <div id="site-menu" className={`menu-panel${open ? " is-open" : ""}`}>
            {config.nav.map((link) => (
              <a
                key={link.href}
                href={link.href}
                aria-current={isCurrent(link.href) ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </header>
    </>
  );
}

export function SiteFooter({ config }: { config: ChromeConfig }) {
  const t = uiStringsFor(config.language ?? "zh");
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-col">
            <p className="footer-brand">
              <BrandMark size={20} />
              {config.brandName}
            </p>
            <p className="footer-note" style={{ marginTop: "var(--sp-3)" }}>
              {config.footerNote}
            </p>
          </div>
          {config.footerGroups.map((group) => (
            <nav className="footer-col" key={group.label} aria-label={group.label}>
              <h3>{group.label}</h3>
              {group.items.map((item) => (
                <a key={item.href} href={item.href}>
                  {item.label}
                </a>
              ))}
            </nav>
          ))}
        </div>
        <div className="footer-small">
          <span>© {year} {config.brandName}</span>
          <span>{t.footerDeviceNote}</span>
        </div>
      </div>
    </footer>
  );
}
