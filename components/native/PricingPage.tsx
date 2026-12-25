// The pricing page: the two tiers' cards (PricingTiers client component)
// first, then the comparison table and the FAQ in content order.
import type { PageContent, PageSection } from "@/lib/content";
import type { Route, SiteConfig } from "@/lib/site-config";

import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import { uiStringsFor } from "@/lib/ui-strings";
import PricingTiers from "./PricingTiers";
import AbandonedCheckoutNotice from "../site/AbandonedCheckoutNotice";
import { CopyTable, CtaRow, FaqList, ProseSection, Rich } from "./parts";

type Item = { title: string; body: string };

function before(s: string, mark: string): [string, string] {
  const i = s.indexOf(mark);
  if (i < 0) return [s, ""];
  return [s.slice(0, i), s.slice(i + mark.length)];
}

export default function PricingPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const chrome = chromeConfigOf(config);
  const t = uiStringsFor(chrome.language);
  const zh = chrome.language.toLowerCase().startsWith("zh");
  // Selling is on only when the owner's selling fields say so; the cards
  // otherwise keep the honest "coming soon" state.
  const sellingOn = Boolean(config.publicSalesAllowed && config.runtimeRequirements?.requiresBilling);
  const sentMark = zh ? "。" : ". ";
  const plans = content.sections.find((s) => s.id === "plans");
  const items = (plans?.items ?? []) as Item[];
  const freeItem = items.find((i) => i.title === (zh ? "免费" : "Free"));
  const proItem = items.find((i) => i.title === (zh ? "专业版" : "Pro"));
  const comparison = content.sections.find((s) => s.id === "comparison");
  const other = content.sections.filter((s) => s.id !== "plans" && s.id !== "comparison");
  const yearItem =
    ((comparison?.items ?? []) as Item[]).find((i) => i.title === (zh ? "年付怎么算" : "How yearly billing works")) ??
    items.find((i) => (zh ? false : i.title === "Pro, billed yearly"));

  // Tier views parsed from the approved copy: "…price…，sub。body。"
  const freeSub = freeItem
    ? before(freeItem.body, sentMark)[0].replace(zh ? /^\$0[，。]?$/ : /^\$0[,.]? ?$/, "").replace(/^\$0，/, "")
    : "";
  const freeBody = freeItem ? before(freeItem.body, sentMark)[1] : "";
  const proPrice = proItem ? (proItem.body.match(/^\$[\d.]+/) ?? [""])[0] : "";
  const proRest = proItem
    ? proItem.body.slice(proPrice.length).replace(zh ? /^[ /月]*/ : /^[ /]*month[,.]?\s*/, "")
    : "";
  const proSub = before(proRest, sentMark)[0];
  const proBody = before(proRest, sentMark)[1];
  const yearSub = yearItem ? yearItem.body.split(zh ? "；" : "—").pop() ?? "" : "";


  return (
    <>
      <SiteHeader config={chrome} />
      <main id="main" className="pricing-page">
        <div className="page-head">
          <div className="container">
            <h1>{content.h1}</h1>
            <p className="lead">
              <Rich text={content.heroText} />
            </p>
            <CtaRow ctas={content.ctas} routes={config.routes} />
            {content.dateModified ? (
              <p className="example-credit">
                <time dateTime={content.dateModified}>{t.lastChecked}: {content.dateModified}</time>
              </p>
            ) : null}
          </div>
        </div>
        <div className="section" id="plans">
          <div className="container">
            {/* 挽回提醒（orq_rvt91l01kb）：回访且离开时点了购买的访客，在专业版卡上方一行提醒。 */}
            <AbandonedCheckoutNotice />
            <PricingTiers
              free={{ name: t.tierFreeName, priceBig: "$0", unit: "", sub: freeSub, body: freeBody }}
              proMonthly={{
                name: t.tierProName,
                priceBig: proPrice || "$3.99",
                unit: t.unitMonth,
                sub: proSub,
                body: proBody,
              }}
              proYearly={{
                name: t.tierProName,
                priceBig: "$39.99",
                unit: t.unitYear,
                sub: yearSub,
                body: t.yearlyProBody,
              }}
              comingSoonLabel={t.tierComingSoon}
              salesNote={sellingOn ? "" : t.salesPaused}
              freeCtaLabel={content.ctas[0]?.label ?? t.freeCta}
              monthlyLabel={t.billingMonthly}
              yearlyLabel={t.billingYearly}
              recommendedLabel={t.recommended}
              sellingOn={sellingOn}
              buyMonthlyLabel={t.buyMonthly}
              buyYearlyLabel={t.buyYearly}
              portalLabel={zh ? "管理或取消订阅" : "Manage or cancel your plan"}
            />
          </div>
        </div>
        <div className="section section-alt">
          <div className="container narrow">
            <div id="comparison" className="prose-section-wrap">
              {comparison ? (
                <>
                  <ProseSection
                    title={comparison.title}
                    body={comparison.body}
                    items={comparison.items}
                  />
                  {comparison.table ? <CopyTable table={comparison.table} language={config.language} /> : null}
                </>
              ) : null}
            </div>
            {other.map((section: PageSection) => (
              <div key={section.id} id={section.id} className="prose-section-wrap">
                <ProseSection
                  title={section.title}
                  body={section.body}
                  items={section.items}
                />
                {section.table ? <CopyTable table={section.table} language={config.language} /> : null}
              </div>
            ))}
            {content.faq && content.faq.length > 0 ? (
              <section id="faq" className="prose-section">
                <h2>{t.faqTitle}</h2>
                <FaqList faq={content.faq} />
              </section>
            ) : null}
          </div>
        </div>
      </main>
      <SiteFooter config={chrome} />
    </>
  );
}
