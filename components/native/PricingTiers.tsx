"use client";

// The pricing page's tier cards with the monthly/yearly toggle. The big
// figure is always what the buyer pays today: monthly shows $3.99/月; yearly
// shows the $3.33/月 equivalent with the billed-yearly line and the share
// saved beside it. Every paid card carries its own checkout link
// (data-shipsite-checkout, one per tier), and plan management sits below the
// cards (data-shipsite-billing-portal).

import { useState } from "react";
import { track, landingPath } from "@/lib/analytics";

type TierView = { name: string; priceBig: string; unit: string; sub: string; body: string };

export default function PricingTiers({
  free,
  proMonthly,
  proYearly,
  buyMonthly,
  buyYearly,
  freeCtaLabel,
  portalLabel,
  monthlyLabel,
  yearlyLabel,
  recommendedLabel,
  sectionTitle,
  sectionBody,
  id,
}: {
  free: TierView;
  proMonthly: TierView;
  proYearly: TierView;
  buyMonthly: string;
  buyYearly: string;
  freeCtaLabel: string;
  portalLabel: string;
  monthlyLabel: string;
  yearlyLabel: string;
  recommendedLabel: string;
  sectionTitle?: string;
  sectionBody?: string;
  id?: string;
}) {
  const [annual, setAnnual] = useState(false);
  const pro = annual ? proYearly : proMonthly;

  const checkout = (plan: string) => () => {
    track("checkout", { plan, landing: landingPath() });
  };

  const card = (
    view: TierView,
    featured: boolean,
    cta?: { href: string; label: string; plan: string }
  ) => (
    <article className={`tier-card${featured ? " tier-featured" : ""}`}>
      <h2>
        {view.name}
        {featured ? <span className="tier-tag">{recommendedLabel}</span> : null}
      </h2>
      <p className="tier-price">
        <span className="price-big">{view.priceBig}</span>
        {view.unit ? <span className="price-unit">{view.unit}</span> : null}
      </p>
      <p className="tier-sub">{view.sub}</p>
      <p className="tier-body">{view.body}</p>
      {cta ? (
        <a
          className={featured ? "btn btn-primary tier-cta" : "btn btn-secondary tier-cta"}
          href={cta.href}
          data-shipsite-checkout=""
          data-product={cta.plan}
          onClick={checkout(cta.plan)}
        >
          {cta.label}
        </a>
      ) : (
        <a className="btn btn-secondary tier-cta" href="/">
          {freeCtaLabel}
        </a>
      )}
    </article>
  );

  return (
    <div className="pricing-tiers" id={id}>
      {sectionTitle ? <h2 className="tiers-heading">{sectionTitle}</h2> : null}
      {sectionBody ? <p className="tiers-body">{sectionBody}</p> : null}
      <div className="billing-toggle" role="group" aria-label={`${monthlyLabel} / ${yearlyLabel}`}>
        <button type="button" className={annual ? "" : "is-active"} aria-pressed={!annual} onClick={() => setAnnual(false)}>
          {monthlyLabel}
        </button>
        <button type="button" className={annual ? "is-active" : ""} aria-pressed={annual} onClick={() => setAnnual(true)}>
          {yearlyLabel}
        </button>
      </div>
      <div className="tier-cards">
        {card(free, false)}
        {card(
          pro,
          true,
          annual
            ? { href: "/api/pay/checkout?plan=pro-annual", label: buyYearly, plan: "pro-annual" }
            : { href: "/api/pay/checkout?plan=pro", label: buyMonthly, plan: "pro" }
        )}
      </div>
      <p className="portal-row">
        <a className="quiet-link" href="/api/pay/portal" data-shipsite-billing-portal="">
          {portalLabel}
        </a>
      </p>
    </div>
  );
}
