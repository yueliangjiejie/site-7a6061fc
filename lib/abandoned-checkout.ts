// Abandoned-checkout recovery (owner request orq_rvt91l01kb): when a visitor
// clicks a buy CTA (a data-shipsite-cta control linking /api/pay/checkout or,
// in the free-first launch, /pricing/) but does not pay, the offer, plan and
// moment they left are written to their own device's localStorage under
// scan-abandoned-checkout. Only the plan information is stored — never any
// personal data — and the record expires on its own after 30 days. Returning
// visitors see a one-line reminder beside the same offer (the recovery card
// carries the funnel's moment=return marks, so 挽回曝光 → 点购买 stays
// readable); it clears when a payment completes (the paid return page removes
// the key) or when the visitor clicks 「不再提醒」. Free tier: zero cost,
// everything stays on the visitor's device.

export const ABANDONED_CHECKOUT_KEY = "scan-abandoned-checkout";

const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const TAG = /^[a-z0-9][a-z0-9_.-]{0,39}$/i;

export type AbandonedCheckout = { offer: string; moment: string; plan: string; at: number };

/** The plan an offer id belongs to (pro-monthly is the pro plan's monthly period). */
export function planForOffer(offer: string): string {
  return offer === "pro-annual" ? "pro-annual" : "pro";
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Writes (or refreshes) the visitor's own abandoned-checkout record. */
export function saveAbandonedCheckout(offer: string, moment: string): void {
  const store = storage();
  if (!store || !TAG.test(offer) || !TAG.test(moment)) return;
  const record: AbandonedCheckout = { offer, moment, plan: planForOffer(offer), at: Date.now() };
  try {
    store.setItem(ABANDONED_CHECKOUT_KEY, JSON.stringify(record));
  } catch {
    /* storage unavailable (private mode): recovery just stays off */
  }
}

/** The visitor's abandoned-checkout record, or null when there is none or it has expired (expired records are removed). */
export function readAbandonedCheckout(): AbandonedCheckout | null {
  const store = storage();
  if (!store) return null;
  let raw: string | null = null;
  try {
    raw = store.getItem(ABANDONED_CHECKOUT_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    clearAbandonedCheckout();
    return null;
  }
  if (!parsed || typeof parsed !== "object") {
    clearAbandonedCheckout();
    return null;
  }
  const rec = parsed as Partial<AbandonedCheckout>;
  const offer = typeof rec.offer === "string" ? rec.offer : "";
  if (!TAG.test(offer)) {
    clearAbandonedCheckout();
    return null;
  }
  const at = typeof rec.at === "number" && Number.isFinite(rec.at) ? rec.at : 0;
  if (!at || Date.now() - at > TTL_MS) {
    // setTtl(30 days): an expired record clears itself on the next visit.
    clearAbandonedCheckout();
    return null;
  }
  const moment = typeof rec.moment === "string" && TAG.test(rec.moment) ? rec.moment : "page";
  return { offer, moment, plan: planForOffer(offer), at };
}

/** Removes the record: after a completed payment or an explicit 「不再提醒」. */
export function clearAbandonedCheckout(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(ABANDONED_CHECKOUT_KEY);
  } catch {
    /* nothing to clear */
  }
}

// Records every buy click the funnel delegate already marks (cta_click on
// [data-shipsite-cta]) that does not pay. The recovery card's own CTA
// (moment=return) is not a new abandonment; it keeps the record until the
// visitor pays or dismisses it.
function installAbandonedCheckoutTracking(): void {
  const w = window as unknown as { __abandonedCheckoutTracking?: boolean };
  if (w.__abandonedCheckoutTracking) return;
  w.__abandonedCheckoutTracking = true;
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target as Element | null;
      const el = target && typeof target.closest === "function" ? target.closest("[data-shipsite-cta]") : null;
      if (!el) return;
      const moment = el.getAttribute("data-shipsite-moment") ?? "";
      if (moment === "return") return;
      const offer = el.getAttribute("data-shipsite-offer") ?? "";
      saveAbandonedCheckout(offer, moment || "page");
    },
    true,
  );
}

// Self-installed once per page load, beside the funnel delegate — guarded
// because this module also evaluates during SSR, where window does not exist.
if (typeof window !== "undefined" && typeof document !== "undefined") installAbandonedCheckoutTracking();
