// 定价页: tier cards with the billing toggle, the comparison table from the
// approved copy, and the FAQ. The site launches free first — payments are
// not connected yet — so the paid tier carries a coming-soon state with
// nothing to buy today; /api/pay/plan keeps each tier's entitlements for
// when checkout turns on.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import PricingTiers from "./PricingTiers";
import { CtaRow, CopyTable, FaqList } from "./parts";

type Props = { route: Route; content: PageContent; config: SiteConfig };

const MONTHLY_USD = 3.99;
const ANNUAL_USD = 39.99;

export default function PricingPage({ content, config }: Props) {
  const t = uiStringsFor(config.language ?? "zh");
  const chrome = chromeConfigOf(config);
  const plans = content.sections.find((s) => s.id === "plans");
  const comparison = content.sections.find((s) => s.id === "comparison");
  const freeItem = plans?.items?.find((i) => i.title.includes("免费"));
  const annualItem = plans?.items?.find((i) => i.title.includes("年付"));
  const proItem = plans?.items?.find((i) => !i.title.includes("年付") && !i.title.includes("免费"));
  const faqSection = content.sections.find((s) => s.id === "faq");

  return (
    <>
      <SiteHeader config={chrome} />
      <main id="main" className="container pricing-page">
        <header className="page-head">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="lead">{content.heroText}</p> : null}
        </header>

        <PricingTiers
          sectionTitle={plans?.title}
          sectionBody={plans?.body}
          free={{
            name: freeItem?.title ?? "免费",
            priceBig: "$0",
            unit: "",
            sub: t.tierFreeSub,
            body: freeItem?.body ?? "",
          }}
          proMonthly={{
            name: proItem?.title ?? "专业版",
            priceBig: `$${MONTHLY_USD.toFixed(2)}`,
            unit: "/月",
            sub: t.tierProSub,
            body: proItem?.body ?? "",
          }}
          proYearly={{
            name: proItem?.title ?? "专业版",
            priceBig: `$${(ANNUAL_USD / 12).toFixed(2)}`,
            unit: "/月",
            sub: `${t.billedYearly(ANNUAL_USD)} · ${t.saveYearly}`,
            body: annualItem?.body ?? "",
          }}
          comingSoonLabel={t.comingSoon}
          salesNote={t.salesPaused}
          freeCtaLabel={t.freeCta}
          monthlyLabel={t.billingMonthly}
          yearlyLabel={t.billingYearly}
          recommendedLabel={t.recommended}
          id="plans"
        />

        {comparison ? (
          <section id={comparison.id} className="section">
            <h2>{comparison.title}</h2>
            {comparison.body ? <p>{comparison.body}</p> : null}
            {comparison.table ? <CopyTable table={comparison.table} /> : null}
            {comparison.items && comparison.items.length > 0 ? (
              <ul className="plain-list">
                {comparison.items.map((item) => (
                  <li key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{item.body}</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        {content.faq && content.faq.length > 0 ? (
          <section id="faq" className="section">
            {faqSection ? (
              <>
                <h2>{faqSection.title}</h2>
                {faqSection.body ? <p>{faqSection.body}</p> : null}
              </>
            ) : (
              <h2>{t.faqTitle}</h2>
            )}
            <FaqList faq={content.faq} />
          </section>
        ) : null}

        <CtaRow ctas={content.ctas} routes={config.routes} />
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
