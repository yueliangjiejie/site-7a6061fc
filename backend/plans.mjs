// The site's plan catalog: one source for the checkout's amount snapshot,
// the pay_products mapping and the offline contract tests
// (scripts/offline-checkout-test.mjs, against .shipsite/plan/offline-checkout.json).
// No network, no bindings — pure data and functions.

export const PLANS = {
  pro: { planId: "pro", interval: "month", amountUsd: 3.99 },
  "pro-annual": { planId: "pro-annual", interval: "year", amountUsd: 39.99 },
};

/** The plan's spec, or null for a plan the catalog does not sell. */
export function resolvePlan(plan) {
  const spec = PLANS[String(plan || "")];
  return spec ? { ...spec, plan: String(plan) } : null;
}

/** The SDK's environment ("prod" | "test") for a PAYMENT_MODE value. */
export function environmentFor(env) {
  const raw = String(env?.PAYMENT_MODE || "").toLowerCase();
  return raw === "prod" || raw === "live" || raw === "production" ? "prod" : "test";
}

/**
 * The pay_products row for a plan in one environment's mode. Mirrors the
 * checkout's SQL (WHERE plan = ? AND mode = ?): test and prod can never
 * charge with each other's product.
 */
export function selectProduct(rows, plan, mode) {
  const row = rows.find((r) => r && r.plan === plan && r.mode === mode);
  return row ? { product_id: row.product_id, store_id: row.store_id, plan: row.plan, mode: row.mode } : null;
}

/**
 * The authenticated-checkout request the site sends, from the catalog spec
 * and the selected product. Pure, so the offline harness can assert the
 * exact mapping (amount, currency, tier binding, buyer identity) with a
 * captured mock call before anything real is charged.
 */
export function buildCheckoutRequest(spec, product, opts = {}) {
  // A spec without a real price (or a plan/mode with no product) can never
  // build a chargeable request — rejection tests, never a crash.
  if (!spec || !product || typeof spec.amountUsd !== "number" || !Number.isFinite(spec.amountUsd)) return null;
  // Legal metadata fields only; the object is built first, then any key whose
  // value is empty is dropped (owner orq_rbwqk8slc6: 只发送合法非空 metadata 字段).
  const metadata = {
    shipsite_tier_id: spec.planId,
    shipsite_project_id: opts.projectId || "",
    shipsite_plan: spec.planId,
    ...(opts.metadata || {}),
  };
  for (const key of Object.keys(metadata)) {
    const value = metadata[key];
    if (value === undefined || value === null || (typeof value === "string" && value.trim() === "")) delete metadata[key];
  }
  return {
    productId: product.product_id,
    currency: "USD",
    // No priceSnapshot, ever: our products have fixed prices in the store, so
    // Waffo reads the price and the tax category from the trusted productId
    // (the real SDK only requires priceSnapshot.taxCategory when a snapshot
    // is sent — we never send one and never guess a tax category).
    buyerEmail: opts.buyerEmail,
    buyerIdentity: opts.buyerIdentity,
    successUrl: `${opts.origin || ""}/api/pay/return`,
    metadata,
    language: opts.language || "zh-CN",
    expiresInSeconds: 60 * 60 * 24,
  };
}
