import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import LegalDoc from "./LegalDoc";

export default function PrivacyPage({ route, content, config }: { route: Route; content: PageContent; config: SiteConfig }) {
  return <LegalDoc route={route} content={content} config={config} />;
}
