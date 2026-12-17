"use client";

// The abandoned-checkout recovery reminder (owner request orq_rvt91l01kb).
// Rendered at the result moment beside the result OfferCard and above the
// pricing page's tier cards, one line: the offer the visitor left, a link to
// the same offer, and a dismiss button, which clears the record on the
// visitor's device. It shows only when the visitor's own localStorage holds a
// scan-abandoned-checkout record (lib/abandoned-checkout.ts); the site stores
// nothing server-side about it. The line carries the selling funnel's marks
// with moment=return and the same offer id, so the exposure (paywall_shown)
// and the buy click (cta_click) stay readable steps.

import { useEffect, useState } from "react";

import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import {
  clearAbandonedCheckout,
  planForOffer,
  readAbandonedCheckout,
  type AbandonedCheckout,
} from "@/lib/abandoned-checkout";

function pageLanguage(): string {
  return typeof document !== "undefined" ? document.documentElement.lang : "en";
}

function offerLabel(offer: string, t: UiStrings): string {
  if (offer === "pro") return t.proName;
  if (offer === "pro-annual") return t.proAnnualName;
  return t.proMonthlyName;
}

/** The same offer's destination: the pricing page, at the pro card when the visitor left from the pricing page itself. */
function hrefFor(record: AbandonedCheckout): string {
  return record.moment === "page" ? "/pricing/#tier-pro" : "/pricing/";
}

export default function AbandonedCheckoutNotice() {
  const [record, setRecord] = useState<AbandonedCheckout | null>(null);
  const [lang, setLang] = useState("en");
  useEffect(() => {
    setRecord(readAbandonedCheckout());
    setLang(pageLanguage());
  }, []);
  if (!record) return null;
  const t = uiStringsFor(lang);
  const label = offerLabel(record.offer, t) ?? offerLabel(planForOffer(record.offer), t);
  const dismiss = () => {
    clearAbandonedCheckout();
    setRecord(null);
  };
  return (
    <p
      className="abandoned-checkout-line"
      role="status"
      data-shipsite-paywall=""
      data-shipsite-moment="return"
      data-shipsite-offer={record.offer}
    >
      <span>{t.noticeReturn(label)}</span>
      <a href={hrefFor(record)} data-shipsite-cta="" data-shipsite-moment="return" data-shipsite-offer={record.offer}>
        {t.noticeContinue(label)}
      </a>
      <button type="button" className="abandoned-checkout-dismiss" onClick={dismiss}>
        {t.noticeDismiss}
      </button>
    </p>
  );
}
