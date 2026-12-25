"use client";

import { renderCopy } from "../site/copy";

type TierView = { name: string; priceBig: string; unit: string; sub: string; body: string };

// Free-first product: the paid cards' call to action is a checkout link when
// selling is on (site-config selling fields), otherwise the honest
// "coming soon" state — no checkout control, no /api/pay checkout link. The
// billing-portal link below is not checkout: existing subscribers manage or
// cancel their plan there, at any time.
export default function PricingTiers({
  free,
  proMonthly,
  proYearly,
  comingSoonLabel,
  salesNote,
  portalLabel,
  freeCtaLabel,
  monthlyLabel,
  yearlyLabel,
  recommendedLabel,
  sellingOn,
  buyMonthlyLabel,
  buyYearlyLabel,
  sectionTitle,
  sectionBody,
  id,
}: {
  free: TierView;
  proMonthly: TierView;
  proYearly: TierView;
  comingSoonLabel: string;
  salesNote: string;
  freeCtaLabel: string;
  monthlyLabel: string;
  yearlyLabel: string;
  recommendedLabel: string;
  sellingOn: boolean;
  buyMonthlyLabel: string;
  buyYearlyLabel: string;
  portalLabel?: string;
  sectionTitle?: string;
  sectionBody?: string;
  id?: string;
}) {
  void monthlyLabel;
  void yearlyLabel;
  void recommendedLabel;

  const card = (view: TierView, featured: boolean, offerTag: string, tierId?: string, buyLabel?: string) => (
    <article className={`tier-card${featured ? " tier-featured" : ""}`} id={featured && offerTag === "pro-monthly" ? "tier-pro" : undefined}>
      <h2>{view.name}</h2>
      <p className="tier-price">
        <span className="price-big">{view.priceBig}</span>
        {view.unit ? <span className="price-unit">{view.unit}</span> : null}
      </p>
      <p className="tier-sub">{renderCopy(view.sub)}</p>
      <p className="tier-body">{renderCopy(view.body)}</p>
      {featured ? (
        sellingOn && tierId ? (
          <a
            className="btn btn-primary tier-cta"
            href={`/api/pay/checkout?plan=${tierId}`}
            data-shipsite-checkout
            data-product={tierId}
            data-shipsite-cta
            data-shipsite-moment="page"
            data-shipsite-offer={offerTag}
            rel="nofollow"
          >
            {buyLabel}
          </a>
        ) : (
          <span
            className="btn btn-secondary tier-cta"
            aria-disabled="true"
            data-shipsite-paywall
            data-shipsite-cta
            data-shipsite-moment="page"
            data-shipsite-offer={offerTag}
          >
            {comingSoonLabel}
          </span>
        )
      ) : (
        <a className="btn btn-primary tier-cta" href="/">
          {freeCtaLabel}
        </a>
      )}
    </article>
  );

  return (
    <div className="pricing-tiers" id={id}>
      {sectionTitle ? <h2 className="tiers-heading">{sectionTitle}</h2> : null}
      {sectionBody ? <p className="tiers-body">{renderCopy(sectionBody)}</p> : null}
      <div className="tier-cards">
        {card(free, false, "free")}
        {card(proMonthly, true, "pro-monthly", "pro", buyMonthlyLabel)}
        {card(proYearly, true, "pro-annual", "pro-annual", buyYearlyLabel)}
      </div>
      {salesNote ? <p className="tier-cta-note">{salesNote}</p> : null}
      {portalLabel ? (
        <p className="tier-portal">
          <a href="/api/pay/portal" data-shipsite-billing-portal>
            {portalLabel}
          </a>
        </p>
      ) : null}
    </div>
  );
}
