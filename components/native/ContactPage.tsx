import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { PageContent } from "@/lib/content";
import type { Route, SiteConfig } from "@/lib/site-config";

import { PageHead, SectionBody } from "./blocks";
import ContactForm from "./ContactForm";

type Props = { route: Route; content: PageContent; config: SiteConfig };

type Section = { id: string; title?: string; body?: string };

export default function ContactPage({ route, content, config }: Props) {
  const sections = (content.sections ?? []) as unknown as Section[];

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <div className="page page-head-wrap">
          <PageHead title={content.h1} lead={content.heroText} />
        </div>
        <div className="page contact-grid">
          <div className="contact-form-col">
            <ContactForm language={config.language} />
          </div>
          <div className="contact-copy">
            {sections.map((section) => (
              <section key={section.id} id={section.id} className="contact-copy-section">
                <h2>{section.title}</h2>
                <SectionBody section={section as never} />
              </section>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
