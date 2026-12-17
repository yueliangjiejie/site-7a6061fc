// The pricing page: the two tiers' cards (PricingTiers client component)
// first, then the comparison table and the FAQ in content order.
import type { PageContent, PageSection } from "@/lib/content";
import type { Route, SiteConfig } from "@/lib/site-config";

import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { chromeConfigOf } from "../site/chrome-config";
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
  const plans = content.sections.find((s) => s.id === "plans");
  const items = (plans?.items ?? []) as Item[];
  const zh = (config.language || "zh").toLowerCase().startsWith("zh");
  const freeItem = items.find((i) => i.title === "免费" || i.title === "Free");
  const proItem = items.find((i) => i.title === "专业版" || i.title === "Pro");
  const yearPlanItem = items.find(
    (i) => i.title === "专业版 · $3.33 /月（按年计费）" || i.title === "Pro, billed yearly",
  );
  const comparison = content.sections.find((s) => s.id === "comparison");
  const other = content.sections.filter((s) => s.id !== "plans" && s.id !== "comparison");
  const yearItem = ((comparison?.items ?? []) as Item[]).find((i) => i.title === "年付怎么算");

  // Tier views parsed from the approved copy: "…price…，sub。body。" (zh) or
  // "$3.99/month. 300 cloud pages/month. …" (en). English sentences split on
  // ". " only, so "$3.99" and "$39.99/year" never break at their decimal
  // point, and "Pro, billed yearly" matches exactly (never the bare "Pro").
  const freeSub = freeItem
    ? before(freeItem.body, "。")[0].replace(/^\$0[，。]?$/, "").replace(/^\$0，/, "")
    : "";
  const freeBody = freeItem ? before(freeItem.body, "。")[1] : "";
  const proPrice = proItem ? (proItem.body.match(/^\$[\d.]+/) ?? [""])[0] : "";
  const proRest = proItem ? proItem.body.slice(proPrice.length).replace(/^[ /月]*/, "") : "";
  const proSub = before(proRest, "。")[0];
  const proBody = before(proRest, "。")[1];
  const yearSub = yearItem ? yearItem.body.split("；").pop() ?? "" : "";

  const enSentences = (s: string): [string, string] => {
    const parts = s.split(/\. /);
    const first = (parts[0] ?? "").replace(/\.$/, "");
    return [first, parts.slice(1).join(" ")];
  };
  const [freeSubEn, freeBodyEn] = freeItem
    ? enSentences(freeItem.body.replace(/^\$0[\s:—-]*/, ""))
    : ["", ""];
  const proPriceEn = proItem ? (proItem.body.match(/^\$[\d.]+/) ?? [""])[0] : "";
  const proUnitEn = proItem
    ? (proItem.body.slice(proPriceEn.length).match(/^\/\s*(month|year)/) ?? [""])[0]
    : "";
  const [proSubEn, proBodyEn] = enSentences(
    proItem ? proItem.body.slice(proPriceEn.length + proUnitEn.length).replace(/^[.\s]+/, "") : "",
  );
  const yearPriceEn = yearPlanItem ? (yearPlanItem.body.match(/^\$[\d.]+/) ?? [""])[0] : "";
  const yearUnitEn = yearPlanItem
    ? (yearPlanItem.body.slice(yearPriceEn.length).match(/^\/\s*(month|year)/) ?? [""])[0]
    : "";
  const [yearSubEn, yearBodyEn] = enSentences(
    yearPlanItem
      ? yearPlanItem.body.slice(yearPriceEn.length + yearUnitEn.length).replace(/^[.\s]+/, "")
      : "",
  );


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
              free={{
                name: zh ? "免费" : "Free",
                priceBig: "$0",
                unit: "",
                sub: zh ? freeSub : freeSubEn,
                body: zh ? freeBody : freeBodyEn,
              }}
              proMonthly={{
                name: zh ? "专业版" : "Pro",
                priceBig: zh ? proPrice || "$3.99" : proPriceEn || "$3.99",
                unit: zh ? "/月" : proUnitEn || "/month",
                sub: zh ? proSub : proSubEn,
                body: zh ? proBody : proBodyEn,
              }}
              proYearly={{
                name: zh ? "专业版" : "Pro",
                priceBig: zh ? "$39.99" : yearPriceEn || "$39.99",
                unit: zh ? "/年" : yearUnitEn || "/year",
                sub: zh ? yearSub : yearSubEn,
                body: zh
                  ? "权益与月付档完全一致，同样是每月 300 页云端配额。"
                  : yearBodyEn ||
                    "Same quotas as the monthly plan: 300 cloud pages/month, watermark-free.",
              }}
              comingSoonLabel={zh ? "开售后开放购买" : "Available when sales open"}
              salesNote={
                zh
                  ? "免费档无使用次数限制，直接开始；专业版在销售开放后从本页购买。"
                  : "The free tier has no usage limit — start right away; Pro can be bought from this page once sales open."
              }
              freeCtaLabel={content.ctas[0]?.label ?? (zh ? "免费开始扫描" : "Start scanning free")}
              monthlyLabel={zh ? "按月付费" : "Monthly billing"}
              yearlyLabel={zh ? "按年付费" : "Yearly billing"}
              recommendedLabel={zh ? "推荐" : "Recommended"}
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
                  {comparison.table ? (
                    <CopyTable table={comparison.table} language={config.language} />
                  ) : null}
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
                {section.table ? (
                  <CopyTable table={section.table} language={config.language} />
                ) : null}
              </div>
            ))}
            {content.faq && content.faq.length > 0 ? (
              <section id="faq" className="prose-section">
                <h2>{zh ? "常见问题" : "FAQ"}</h2>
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
