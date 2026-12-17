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
  footerGroups: ChromeFooterGroup[];
  footerNote: string;
};

export function chromeConfigOf(config: SiteConfig): ChromeConfig {
  const raw = config as Partial<SiteConfig> & {
    brandName?: string | null;
    brandLogo?: string | null;
    language?: string | null;
    nav?: ChromeNavLink[];
    footerGroups?: ChromeFooterGroup[];
    footerNote?: string | null;
  };
  return {
    brandName: raw.brandName ?? "Scan PDF Online",
    brandLogo: raw.brandLogo ?? "",
    language: raw.language === "zh" ? "zh" : "en",
    nav: Array.isArray(raw.nav) ? raw.nav : [],
    footerGroups: Array.isArray(raw.footerGroups) ? raw.footerGroups : [],
    footerNote: raw.footerNote ?? "",
  };
}
