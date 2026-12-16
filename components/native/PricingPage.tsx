// The pricing page: the two tiers' cards (PricingTiers client component)
// first, then the comparison table and the FAQ in content order.
import type { PageContent, PageSection } from "@/lib/content";
import type { Route, SiteConfig } from "@/lib/site-config";

import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
import PricingTiers from "./PricingTiers";
import AbandonedCheckoutNotice from "../site/AbandonedCheckoutNotice";
import { uiStringsFor } from "@/lib/ui-strings";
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
  const t = uiStringsFor(config.language);
  const plans = content.sections.find((s) => s.id === "plans");
  const items = (plans?.items ?? []) as Item[];
  const freeItem = items.find((i) => i.title === "免费");
  const proItem = items.find((i) => i.title === "专业版");
  const comparison = content.sections.find((s) => s.id === "comparison");
  const other = content.sections.filter((s) => s.id !== "plans" && s.id !== "comparison");
  const yearItem = ((comparison?.items ?? []) as Item[]).find((i) => i.title === "年付怎么算");

  // Tier views parsed from the approved copy: "…price…，sub。body。"
  const freeSub = freeItem
    ? before(freeItem.body, "。")[0].replace(/^\$0[，。]?$/, "").replace(/^\$0，/, "")
    : "";
  const freeBody = freeItem ? before(freeItem.body, "。")[1] : "";
  const proPrice = proItem ? (proItem.body.match(/^\$[\d.]+/) ?? [""])[0] : "";
  const proRest = proItem ? proItem.body.slice(proPrice.length).replace(/^[ /月]*/, "") : "";
  const proSub = before(proRest, "。")[0];
  const proBody = before(proRest, "。")[1];
  const yearSub = yearItem ? yearItem.body.split("；").pop() ?? "" : "";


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
          </div>
        </div>
        <div className="section" id="plans">
          <div className="container">
            {/* 挽回提醒（orq_rvt91l01kb）：回访且离开时点了购买的访客，在专业版卡上方一行提醒。 */}
            <AbandonedCheckoutNotice />
            <PricingTiers
              free={{ name: "免费", priceBig: "$0", unit: "", sub: freeSub, body: freeBody }}
              proMonthly={{
                name: "专业版",
                priceBig: proPrice || "$3.99",
                unit: "/月",
                sub: proSub,
                body: proBody,
              }}
              proYearly={{
                name: "专业版",
                priceBig: "$39.99",
                unit: "/年",
                sub: yearSub,
                body: "权益与月付档完全一致，同样是每月 300 页云端配额。",
              }}
              comingSoonLabel="开售后开放购买"
              salesNote="免费档无使用次数限制，直接开始；专业版在销售开放后从本页购买。"
              freeCtaLabel={content.ctas[0]?.label ?? "免费开始扫描"}
              monthlyLabel="按月付费"
              yearlyLabel="按年付费"
              recommendedLabel="推荐"
              refundPre={t.offerRefundPre}
              refundLinkLabel={t.offerRefundLinkLabel}
              weeklyPre={t.weeklyExportsPre}
              weeklyPost={t.weeklyExportsPost}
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
                  {comparison.table ? <CopyTable table={comparison.table} /> : null}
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
                {section.table ? <CopyTable table={section.table} /> : null}
              </div>
            ))}
            {content.faq && content.faq.length > 0 ? (
              <section id="faq" className="prose-section">
                <h2>常见问题</h2>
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
