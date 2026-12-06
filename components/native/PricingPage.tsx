// 定价页: tier cards with the billing toggle, the comparison table from the
// approved copy, and the FAQ. The site launches free first — payments are
// not connected yet — so the paid tier carries a coming-soon state with
// nothing to buy today, and the frozen copy's checkout CTAs are withheld
// from the page (the tier cards' coming-soon state carries the paid
// messaging) until payments turn on. Every frozen prose string renders
// through the shared copy renderer, so its inline links become anchors
// instead of visible brackets.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { renderCopy } from "../site/copy";
import PricingTiers from "./PricingTiers";
import { CtaRow, CopyTable } from "./parts";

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
  // Free-first launch: only plain-link CTAs render in the CTA row; the
  // checkout CTAs from the frozen copy stay withheld until payments are
  // connected. The action field's semantics are unchanged — when the copy
  // declares action "checkout" again, the paid tier card renders it as the
  // checkout link, so the purchase moment keeps the funnel's data-shipsite
  // marks.
  const linkCtas = content.ctas.filter((cta) => cta.action !== "checkout");
  const checkoutCtaFor = (plan: string) => {
    const cta = content.ctas.find((c) => c.action === "checkout" && c.product === plan);
    return cta ? { label: cta.label, plan } : undefined;
  };

  return (
    <>
      <SiteHeader config={chrome} />
      <main id="main" className="container pricing-page">
        <header className="page-head">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="lead">{renderCopy(content.heroText)}</p> : null}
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
          checkoutCtaMonthly={checkoutCtaFor("pro")}
          checkoutCtaYearly={checkoutCtaFor("pro-annual")}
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
            {comparison.body ? <p>{renderCopy(comparison.body)}</p> : null}
            {comparison.table ? <CopyTable table={comparison.table} /> : null}
            {comparison.items && comparison.items.length > 0 ? (
              <ul className="plain-list">
                {comparison.items.map((item) => (
                  <li key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{renderCopy(item.body)}</p>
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
                {faqSection.body ? <p>{renderCopy(faqSection.body)}</p> : null}
              </>
            ) : (
              <h2>{t.faqTitle}</h2>
            )}
            <div className="faq-list">
              {content.faq.map((entry) => (
                <div key={entry.question} className="faq-item">
                  <h3>{entry.question}</h3>
                  <p>{renderCopy(entry.answer)}</p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {linkCtas.length > 0 ? <CtaRow ctas={linkCtas} routes={config.routes} /> : null}
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
