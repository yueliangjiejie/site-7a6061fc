import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { PageContent } from "@/lib/content";
import type { Route, SiteConfig } from "@/lib/site-config";

import { PageHead, ProseSections } from "./blocks";
import PricingTiers from "./PricingTiers";
import { renderCopy } from "@/components/site/copy";

type Props = { route: Route; content: PageContent; config: SiteConfig };

export default function PricingPage({ route, content, config }: Props) {
  const faq = content.faq ?? [];

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <div className="page page-head-wrap">
          <PageHead title={content.h1} lead={content.heroText} />
          <PricingTiers language={config.language} />
        </div>
        <div className="page prose-block">
          <ProseSections sections={content.sections} />
        </div>
        {faq.length > 0 ? (
          <section className="section" id="faq">
            <div className="page faq-grid">
              <h2 className="faq-title">常见问题</h2>
              <dl className="faq">
                {faq.map((item) => (
                  <div className="faq-item" key={item.question}>
                    <dt>{item.question}</dt>
                    <dd>{renderCopy(item.answer)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
