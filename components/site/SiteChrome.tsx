"use client";

// The site's shared chrome: header (brand, grouped nav, main action, sign-in,
// phone menu) and footer (groups, note, smallprint). Styled from the design
// tokens in app/globals.css. The sign-in control talks to the site's own
// Worker (/api/auth/google/start); while sign-in is not connected it answers
// in words here instead of sending the visitor to a raw error page. The
// header also fires the page_view event once per page and mounts the owner's
// analytics tags (production only).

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

export function SiteHeader({ config }: { config: ChromeConfig }) {
  const t = uiStringsFor(config.language ?? "zh");
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [loginNote, setLoginNote] = useState<string | null>(null);

  useEffect(() => {
    trackPageView();
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (alive && data && typeof data.email === "string" && data.email) setEmail(data.email);
      })
      .catch(() => {
        /* not signed in / offline: the Sign in control stays */
      });
    return () => {
      alive = false;
    };
  }, []);

  const isCurrent = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href.replace(/\/$/, ""));

  const start = `/api/auth/google/start?next=${encodeURIComponent(pathname)}`;
  const signIn = async () => {
    setLoginNote(null);
    try {
      const res = await fetch(start, { redirect: "manual" });
      if (res.type === "opaqueredirect" || res.ok) {
        window.location.href = start;
        return;
      }
      setLoginNote(t.loginUnavailable);
    } catch {
      setLoginNote(t.loginUnavailable);
    }
  };

  return (
    <>
      <AnalyticsTags tags={config.analyticsTags ?? {}} enabled={process.env.NEXT_PUBLIC_BUILD_ENV === "production"} />
      <a className="skip-link" href="#main">
        {t.skipToMain}
      </a>
      <header className="site-header">
        <div className="container header-bar">
          <a className="brand" href="/" aria-label={config.brandName}>
            <BrandMark />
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
            {email ? (
              <a className="quiet-link" href="/api/pay/portal">
                {t.managePlan}
              </a>
            ) : (
              <button type="button" className="quiet-link" data-shipsite-google-login="" onClick={signIn}>
                {t.signIn}
              </button>
            )}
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
          {loginNote ? (
            <p className="header-note" role="status">
              {loginNote}
            </p>
          ) : null}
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
