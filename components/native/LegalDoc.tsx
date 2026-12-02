import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { PageContent } from "@/lib/content";
import type { Route, SiteConfig } from "@/lib/site-config";

import { PageHead, ProseSections } from "./blocks";

type Props = { route: Route; content: PageContent; config: SiteConfig };

export default function LegalDoc({ route, content, config }: Props) {
  const ctas = (content.ctas ?? []) as { label: string; href: string; primary?: boolean }[];

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main" className="legal-page">
        <div className="page">
          <PageHead title={content.h1} lead={content.heroText} />
          <div className="legal-body">
            <ProseSections sections={content.sections} />
            {ctas.length > 0 ? (
              <p className="legal-ctas">
                {ctas.map((cta) => (
                  <a
                    key={cta.href}
                    className={cta.primary ? "btn btn-primary" : "quiet-link"}
                    href={cta.href}
                  >
                    {cta.label}
                  </a>
                ))}
              </p>
            ) : null}
          </div>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
