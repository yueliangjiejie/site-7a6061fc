// The subset of lib/site-config.json the shared chrome renders, extracted
// server-side so the client SiteChrome never imports lib/site-config itself.
import type { SiteConfig } from "@/lib/site-config";

export type ChromeNavLink = { label: string; href: string };
export type ChromeFooterGroup = { title: string; links: ChromeNavLink[] };

export type ChromeConfig = {
  brandName: string;
  brandLogo: string;
  nav: ChromeNavLink[];
  footerGroups: ChromeFooterGroup[];
  footerNote: string;
  language: string;
};

/** What one route may override for its own chrome (the English home page
 * carries English brand, nav and footer while the rest of the site stays
 * zh). Lives on the route in lib/site-config.json. */
export type RouteChromeOverride = Partial<Omit<ChromeConfig, "language">> & {
  language?: string;
};

export function chromeConfigOf(
  config: SiteConfig,
  override?: RouteChromeOverride,
): ChromeConfig {
  const raw = config as Partial<SiteConfig> & {
    brandName?: string | null;
    brandLogo?: string | null;
    nav?: ChromeNavLink[];
    footerGroups?: ChromeFooterGroup[];
    footerNote?: string | null;
  };
  const chrome: ChromeConfig = {
    brandName: raw.brandName ?? "扫描工具",
    brandLogo: raw.brandLogo ?? "",
    nav: Array.isArray(raw.nav) ? raw.nav : [],
    footerGroups: Array.isArray(raw.footerGroups) ? raw.footerGroups : [],
    footerNote: raw.footerNote ?? "",
    language: raw.language ?? "zh",
  };
  return override ? { ...chrome, ...override } : chrome;
}
