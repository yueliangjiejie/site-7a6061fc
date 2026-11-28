// Maps the site's SiteConfig onto the chrome's own config shape. Server pages
// call this and hand the result to <SiteHeader>/<SiteFooter>; the client
// chrome never imports lib/site-config itself.
import type { SiteConfig } from "@/lib/site-config";
import type { ChromeConfig } from "./SiteChrome";

export function chromeConfigOf(config: SiteConfig): ChromeConfig {
  return {
    brandName: config.brandName,
    brandLogo: config.brandLogo ?? undefined,
    language: config.language,
    nav: (config.nav ?? []).map((link) => ({ label: link.label, href: link.href })),
    footerGroups: (config.footerGroups ?? []).map((group) => ({
      label: group.title,
      items: (group.links ?? []).map((link) => ({ label: link.label, href: link.href })),
    })),
    footerNote: config.footerNote ?? undefined,
  };
}
