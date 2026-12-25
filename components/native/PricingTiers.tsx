"use client";

import { renderCopy } from "../site/copy";

type TierView = { name: string; priceBig: string; unit: string; sub: string; body: string };
type CheckoutCta = { label: string; plan: string };

export default function PricingTiers({
  free,
  proMonthly,
  proYearly,
  comingSoonLabel,
  salesNote,
  freeCtaLabel,
  checkoutCtaMonthly,
  checkoutCtaYearly,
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
  comingSoonLabel: string;
  checkoutCtaMonthly?: CheckoutCta;
  checkoutCtaYearly?: CheckoutCta;
  salesNote: string;
  freeCtaLabel: string;
  monthlyLabel: string;
  yearlyLabel: string;
  recommendedLabel: string;
  sectionTitle?: string;
  sectionBody?: string;
  id?: string;
}) {
  void monthlyLabel;
  void yearlyLabel;
  void recommendedLabel;

  const card = (view: TierView, featured: boolean, cta: CheckoutCta | undefined, offerTag: string) => (
    <article className={`tier-card${featured ? " tier-featured" : ""}`} id={featured && cta?.plan === "pro" ? "tier-pro" : undefined}>
      <h2>{view.name}</h2>
      <p className="tier-price">
        <span className="price-big">{view.priceBig}</span>
        {view.unit ? <span className="price-unit">{view.unit}</span> : null}
      </p>
      <p className="tier-sub">{renderCopy(view.sub)}</p>
      <p className="tier-body">{renderCopy(view.body)}</p>
      {featured ? (
        cta ? (
          <a
            className="btn btn-primary tier-cta"
            href={`/api/pay/checkout?plan=${cta.plan}`}
            data-shipsite-checkout
            data-product={cta.plan}
            data-shipsite-paywall
            data-shipsite-cta
            data-shipsite-moment="page"
            data-shipsite-offer={offerTag}
          >
            {cta.label}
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
        {card(free, false, undefined, "free")}
        {card(proMonthly, true, checkoutCtaMonthly, "pro-monthly")}
        {card(proYearly, true, checkoutCtaYearly, "pro-annual")}
      </div>
      {salesNote ? <p className="tier-cta-note">{salesNote}</p> : null}
    </div>
  );
}
