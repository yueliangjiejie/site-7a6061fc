"use client";

// The pricing page's tier cards with the monthly/yearly toggle. The big
// figure is the price per period: monthly shows $3.99/月; yearly shows the
// $3.33/月 equivalent with the billed-yearly line and the share saved beside
// it. The site launches free first — payments are not connected yet — so the
// paid tier carries a "coming soon" state with nothing to buy today, the
// free tier holds the one strong action, and the note below the cards says
// prices stand for reference. Both paid states carry the selling funnel's
// marks (data-shipsite-cta / data-shipsite-moment / data-shipsite-offer) and
// report cta_click through the funnel delegate; when the frozen copy
// declares the checkout CTA again (sales open), the paid card renders it as
// the link to /api/pay/checkout?plan=…, which the delegate tags with
// ?sfr&offer&moment before the jump — the checkout route then writes
// checkout_started.

import { useState } from "react";

import { renderCopy } from "../site/copy";
import OfferTrust from "./OfferTrust";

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
  refundPre,
  refundLinkLabel,
  weeklyPre,
  weeklyPost,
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
  refundPre: string;
  refundLinkLabel: string;
  weeklyPre: string;
  weeklyPost: string;
}) {
  const [annual, setAnnual] = useState(false);
  const pro = annual ? proYearly : proMonthly;
  // The pro offer on the card right now, and the checkout CTA the frozen
  // copy declares for it (undefined while sales are paused): the funnel's
  // offer_id follows the period the visitor is looking at.
  const offerId = annual ? "pro-annual" : "pro-monthly";
  const checkoutCta = annual ? checkoutCtaYearly : checkoutCtaMonthly;

  const card = (view: TierView, featured: boolean) => (
    <article className={`tier-card${featured ? " tier-featured" : ""}`} id={featured ? "tier-pro" : undefined}>
      <h2>
        {view.name}
        {featured ? <span className="tier-tag">{recommendedLabel}</span> : null}
      </h2>
      <p className="tier-price">
        <span className="price-big">{view.priceBig}</span>
        {view.unit ? <span className="price-unit">{view.unit}</span> : null}
      </p>
      <p className="tier-sub">{renderCopy(view.sub)}</p>
      <p className="tier-body">{renderCopy(view.body)}</p>
      {featured ? (
        checkoutCta ? (
          <a
            className="btn btn-primary tier-cta"
            href={`/api/pay/checkout?plan=${checkoutCta.plan}`}
            data-shipsite-paywall
            data-shipsite-cta
            data-shipsite-moment="page"
            data-shipsite-offer={offerId}
          >
            {checkoutCta.label}
          </a>
        ) : (
          <span
            className="btn btn-secondary tier-cta"
            aria-disabled="true"
            data-shipsite-paywall
            data-shipsite-cta
            data-shipsite-moment="page"
            data-shipsite-offer={offerId}
          >
            {comingSoonLabel}
          </span>
        )
      ) : (
        <a className="btn btn-primary tier-cta" href="/">
          {freeCtaLabel}
        </a>
      )}
      {featured ? (
        <OfferTrust
          refundPre={refundPre}
          refundLinkLabel={refundLinkLabel}
          weeklyPre={weeklyPre}
          weeklyPost={weeklyPost}
        />
      ) : null}
    </article>
  );

  return (
    <div className="pricing-tiers" id={id}>
      {sectionTitle ? <h2 className="tiers-heading">{sectionTitle}</h2> : null}
      {sectionBody ? <p className="tiers-body">{renderCopy(sectionBody)}</p> : null}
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
        {card(pro, true)}
      </div>
      <p className="tier-cta-note">{salesNote}</p>
    </div>
  );
}
