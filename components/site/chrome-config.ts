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
};

export function chromeConfigOf(config: SiteConfig): ChromeConfig {
  const raw = config as Partial<SiteConfig> & {
    brandName?: string | null;
    brandLogo?: string | null;
    nav?: ChromeNavLink[];
    footerGroups?: ChromeFooterGroup[];
    footerNote?: string | null;
  };
  return {
    brandName: raw.brandName ?? "扫描工具",
    brandLogo: raw.brandLogo ?? "",
    nav: Array.isArray(raw.nav) ? raw.nav : [],
    footerGroups: Array.isArray(raw.footerGroups) ? raw.footerGroups : [],
    footerNote: raw.footerNote ?? "",
  };
}
