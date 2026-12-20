// The subset of lib/site-config.json the shared chrome renders, extracted
// server-side so the client SiteChrome never imports lib/site-config itself.
import type { SiteConfig } from "@/lib/site-config";

export type ChromeNavLink = { label: string; href: string };
export type ChromeFooterGroup = { title: string; links: ChromeNavLink[] };

export type ChromeConfig = {
  brandName: string;
  brandLogo: string;
  language: "en" | "zh";
  nav: ChromeNavLink[];
  /** Every page of the chrome's language, nav links first: the phone menu
   * lists all of them (owner 2026-12: at 375 the menu must reach every page
   * of the site, the price link visible, with real nav/button semantics). */
  pages?: ChromeNavLink[];
  footerGroups: ChromeFooterGroup[];
  footerNote: string;
};

function withTrailingSlash(href: string): string {
  return href.length > 1 && !href.endsWith("/") ? `${href}/` : href;
}

/** Every page of the current language as menu links, the nav's own links
 * first and the rest after. The primary language lists its routes; a locale
 * lists its own routes under the locale prefix — one language per chrome,
 * the language switch link covers the other side. */
function pagesOf(config: SiteConfig, language: "en" | "zh"): ChromeNavLink[] {
  const raw = config as Partial<SiteConfig> & {
    locales?: { code: string; routes?: { path: string; navLabel: string }[] }[];
  };
  const locale = raw.locales?.find((entry) => entry.code === language);
  const routeList = language === "en" ? raw.routes ?? [] : locale?.routes ?? [];
  const prefix = language === "en" ? "" : `/${language}`;
  const links = routeList.map((route) => ({
    label: route.navLabel || route.path,
    href: withTrailingSlash(`${prefix}${route.path === "/" ? "" : route.path}` || "/"),
  }));
  const seen = new Set<string>();
  const ordered: ChromeNavLink[] = [];
  for (const item of [...(Array.isArray(raw.nav) ? raw.nav : []), ...links]) {
    if (seen.has(item.href)) continue;
    seen.add(item.href);
    ordered.push(item);
  }
  // The phone menu leads with the tools and the price (owner 2026-12, Dot 1):
  // scan tool, images-to-PDF, OCR, pricing — then guides and policy pages in
  // route order. A stable sort keeps that rest in its route order.
  const MENU_PRIORITY = ["/", "/image-to-pdf/", "/ocr/", "/pricing/"];
  const menuRank = (href: string) => {
    const at = MENU_PRIORITY.indexOf(href);
    return at === -1 ? MENU_PRIORITY.length : at;
  };
  return ordered
    .map((link, index) => ({ link, index }))
    .sort((a, b) => menuRank(a.link.href) - menuRank(b.link.href) || a.index - b.index)
    .map((entry) => entry.link);
}

export function chromeConfigOf(config: SiteConfig): ChromeConfig {
  const raw = config as Partial<SiteConfig> & {
    brandName?: string | null;
    brandLogo?: string | null;
    language?: string | null;
    nav?: ChromeNavLink[];
    footerGroups?: ChromeFooterGroup[];
    footerNote?: string | null;
  };
  const language: "en" | "zh" = raw.language === "zh" ? "zh" : "en";
  return {
    brandName: raw.brandName ?? "Scan PDF Online",
    brandLogo: raw.brandLogo ?? "",
    language,
    nav: Array.isArray(raw.nav) ? raw.nav : [],
    pages: pagesOf(config, language),
    footerGroups: Array.isArray(raw.footerGroups) ? raw.footerGroups : [],
    footerNote: raw.footerNote ?? "",
  };
}
