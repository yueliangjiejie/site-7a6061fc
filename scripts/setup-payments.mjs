#!/usr/bin/env node
// scripts/setup-payments.mjs — payment setup on the owner's Waffo account,
// idempotent: it lists first and reuses anything already tagged for this
// project (shipsite_project_id / shipsite_tier_id metadata), creates only
// what is missing, registers the purchase webhook for this host, and writes
// the pay_products rows as SQL for `wrangler d1 execute`.
//
//   TEST_MODE=1 \
//   SHIPSITE_MERCHANT_ID=… SHIPSITE_PRIVATE_KEY=… \
//   WEBHOOK_URL=https://<worker-host>/api/pay/webhook \
//   OUT=scripts/pay-products-test.sql node scripts/setup-payments.mjs

import { WaffoPancake } from "@waffo/pancake-ts";
import { writeFileSync } from "node:fs";

const merchantId = process.env.SHIPSITE_MERCHANT_ID;
const privateKey = process.env.SHIPSITE_PRIVATE_KEY;
const webhookUrl = process.env.WEBHOOK_URL;
const projectId = process.env.SHIPSITE_PROJECT_ID || "prj_340fb799-35e";
const testMode = process.env.TEST_MODE === "1";
const outFile = process.env.OUT || (testMode ? "scripts/pay-products-test.sql" : "scripts/pay-products-live.sql");
if (!merchantId || !privateKey || !webhookUrl) {
  console.error("need SHIPSITE_MERCHANT_ID, SHIPSITE_PRIVATE_KEY, WEBHOOK_URL");
  process.exit(1);
}

const client = new WaffoPancake({ merchantId, privateKey, environment: testMode ? "test" : "prod" });

// ---- store: reuse the account's first store, create one if none ----
let store;
try {
  const listed = await client.stores.list();
  const arr = listed?.stores || listed?.data || [];
  store = arr[0];
} catch (e) {
  console.log("stores.list:", e?.message || e);
}
if (!store) {
  const made = await client.stores.create({ name: "扫描工具" });
  store = made.store;
}
console.log("store:", store.id);

const tiers = [
  { plan: "pro", name: "扫描工具专业版（月付）", amount: "3.99", billingPeriod: "monthly", period: "month" },
  { plan: "pro-annual", name: "扫描工具专业版（年付）", amount: "39.99", billingPeriod: "yearly", period: "year" },
];

let existing = [];
try {
  const listed = await client.subscriptionProducts.list?.();
  existing = listed?.products || listed?.data || [];
} catch (e) {
  console.log("products.list unavailable:", e?.message || e);
}

const rows = [];
for (const t of tiers) {
  let product = existing.find((p) => p?.metadata?.shipsite_tier_id === t.plan);
  if (!product) {
    const made = await client.subscriptionProducts.create({
      storeId: store.id,
      name: t.name,
      description: "浏览器端文档扫描、增强与导出",
      billingPeriod: t.billingPeriod,
      prices: { USD: { amount: t.amount, taxCategory: "standard" } },
      metadata: { shipsite_project_id: projectId, shipsite_tier_id: t.plan },
    });
    product = made.product;
    console.log("created product:", t.plan, product.id);
  } else {
    console.log("reused product:", t.plan, product.id);
  }
  rows.push({ mode: testMode ? "test" : "prod", plan: t.plan, tier: "pro", period: t.period, productId: product.id, storeId: store.id });
}

// ---- webhook: reuse one pointing at this URL, else create ----
let webhookId = null;
try {
  const listed = await client.webhooks.list?.();
  const arr = listed?.webhooks || listed?.data || [];
  const mine = arr.find((w) => w.url === webhookUrl);
  if (mine) webhookId = mine.id;
} catch (e) {
  console.log("webhooks.list unavailable:", e?.message || e);
}
if (!webhookId) {
  const events = [
    "order.completed",
    "subscription.activated",
    "subscription.renewed",
    "subscription.recovered",
    "subscription.plan_changed",
    "subscription.plan_change_failed",
    "subscription.canceling",
    "subscription.uncanceled",
    "subscription.canceled",
    "subscription.past_due",
    "refund.succeeded",
    "refund.failed",
  ];
  const added = await client.webhooks.add({ storeId: store.id, channel: "http", url: webhookUrl, events, testMode });
  webhookId = added?.webhook?.id || added?.id || null;
  console.log("webhook added:", webhookId);
} else {
  console.log("webhook reused:", webhookId);
}

const sql = rows
  .map(
    (r) =>
      `INSERT INTO pay_products (mode, plan, tier, billing_period, product_id, store_id, webhook_id, created_at) VALUES ('${r.mode}', '${r.plan}', '${r.tier}', '${r.period}', '${r.productId}', '${r.storeId}', ${r.webhookId ? `'${r.webhookId}'` : "NULL"}, datetime('now')) ON CONFLICT (mode, plan) DO UPDATE SET product_id=excluded.product_id, store_id=excluded.store_id, webhook_id=excluded.webhook_id;`
  )
  .join("\n");
writeFileSync(outFile, sql + "\n");
console.log("wrote", outFile);
console.log(sql);
