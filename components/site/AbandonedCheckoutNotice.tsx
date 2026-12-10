"use client";

// The abandoned-checkout recovery reminder (owner request orq_rvt91l01kb).
// Rendered at the result moment beside the result OfferCard and above the
// pricing page's tier cards, one line: the offer the visitor left, a link to
// the same offer, and 「不再提醒」, which clears the record on the visitor's
// device. It shows only when the visitor's own localStorage holds a
// scan-abandoned-checkout record (lib/abandoned-checkout.ts); the site stores
// nothing server-side about it. The line carries the selling funnel's marks
// with moment=return and the same offer id, so 挽回曝光 (paywall_shown) and
// 点购买 (cta_click) stay readable steps.

import { useEffect, useState } from "react";

import {
  clearAbandonedCheckout,
  planForOffer,
  readAbandonedCheckout,
  type AbandonedCheckout,
} from "@/lib/abandoned-checkout";

const OFFER_LABELS: Record<string, string> = {
  pro: "专业版",
  "pro-monthly": "专业版（月付）",
  "pro-annual": "专业版（年付）",
};

/** The same offer's destination: the pricing page, at the pro card when the visitor left from the pricing page itself. */
function hrefFor(record: AbandonedCheckout): string {
  return record.moment === "page" ? "/pricing/#tier-pro" : "/pricing/";
}

export default function AbandonedCheckoutNotice() {
  const [record, setRecord] = useState<AbandonedCheckout | null>(null);
  useEffect(() => {
    setRecord(readAbandonedCheckout());
  }, []);
  if (!record) return null;
  const label = OFFER_LABELS[record.offer] ?? OFFER_LABELS[planForOffer(record.offer)];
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
      <span>上次你正准备购买{label}，可以继续。</span>
      <a href={hrefFor(record)} data-shipsite-cta="" data-shipsite-moment="return" data-shipsite-offer={record.offer}>
        继续购买{label}
      </a>
      <button type="button" className="abandoned-checkout-dismiss" onClick={dismiss}>
        不再提醒
      </button>
    </p>
  );
}
