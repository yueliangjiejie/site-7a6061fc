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
  /** UI language of the chrome itself: "en" on the English home, else zh. */
  lang?: string;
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

/** English chrome for the English home page (draft chg_cf5a): same hrefs as
 *  the site-wide Chinese chrome, English labels over them. Only / uses it —
 *  every other page keeps chromeConfigOf unchanged. */
export function englishChromeOf(config: SiteConfig): ChromeConfig {
  const base = chromeConfigOf(config);
  const enNav: ChromeNavLink[] = [
    { label: "Home", href: "/" },
    { label: "Pro", href: "/pricing/" },
    { label: "About", href: "/about/" },
  ];
  const enFooter: ChromeFooterGroup[] = [
    {
      title: "Tools",
      links: [
        { label: "Online scanner", href: "/" },
        { label: "Image to PDF", href: "/image-to-pdf/" },
        { label: "Pro pricing", href: "/pricing/" },
      ],
    },
    {
      title: "Scan guides",
      links: [
        { label: "All guides", href: "/scan-guides/" },
        { label: "Scan documents with your phone", href: "/shouji-saomiao/" },
        { label: "Free watermark-free scanning", href: "/free-no-watermark/" },
        { label: "OCR text recognition", href: "/ocr/" },
        { label: "ID card scans", href: "/scan-guides/shenfen-zheng/" },
        { label: "Invoice scans", href: "/scan-guides/fapiao/" },
        { label: "Homework scans", href: "/scan-guides/zuoye/" },
        { label: "Contract scans", href: "/scan-guides/hetong/" },
        { label: "Scanner app reviews", href: "/scan-guides/camscanner/" },
      ],
    },
    {
      title: "Compare & support",
      links: [
        { label: "CamScanner comparison", href: "/vs-camscanner/" },
        { label: "About this site", href: "/about/" },
        { label: "Contact us", href: "/contact/" },
        { label: "Privacy policy", href: "/privacy/" },
        { label: "Terms of service", href: "/terms/" },
        { label: "Refund policy", href: "/refund/" },
      ],
    },
  ];
  return {
    lang: "en",
    brandName: "Scan PDF Online",
    brandLogo: base.brandLogo,
    nav: enNav,
    footerGroups: enFooter,
    footerNote:
      "Scan PDF Online is an independently run free web tool, not affiliated with CamScanner, Adobe Scan or similar apps. Free processing happens on your own device; Pro is a subscription you can cancel anytime — the rules are in the refund policy.",
  };
}
