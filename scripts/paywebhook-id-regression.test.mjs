// Regression for owner request orq_res7p8g143 (extends orq_rd5ozba1l0 /
// orq_r1bn6i6012): the LIVE payWebhook status branches (canceling,
// past_due, uncanceled/recovered, canceled, refunded) used to run
// `UPDATE pay_orders ... WHERE provider_ref = ?` while BINDING
// matchedOrder.id — a silent no-op whenever a row's internal id differs
// from its provider_ref. Every branch must target `WHERE id = ?` and gate
// every entitlement write on meta.changes (0 rows = no match = no
// entitlement change).
// Written regression-first: seeded so id='ord_internal' and
// provider_ref='ORD_external' differ. Against the pre-fix code every
// status write below misses (0 rows) and these cases fail.
// Run: node scripts/paywebhook-id-regression.test.mjs
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { handleApi } from "../backend/api.mjs";

let Database;
try {
  Database = (await import("better-sqlite3")).default;
} catch {
  console.error("better-sqlite3 not available (dev dependency)");
  process.exit(2);
}

let passed = 0;
const ok = (label) => {
  passed += 1;
  console.log(`  ok ${passed} - ${label}`);
};

const INT_ID = "ord_internal"; // pay_orders.id
const EXT_REF = "ORD_external"; // pay_orders.provider_ref, what Waffo sends
const PERIOD_END = "2030-06-30T00:00:00Z";

const { publicKey: livePub, privateKey: livePriv } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
process.env.WAFFO_WEBHOOK_PROD_PUBLIC_KEY = livePub.export({ type: "spki", format: "pem" }).toString();
const liveOther = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;

const LIVE_STORE_ID = "STO_live_scanpdfonline_0001";
const LIVE_PRODUCT_ID = "PROD_LIVE_PRO_MONTHLY";
const signLive = (payload, key = livePriv) => {
  const t = Date.now().toString();
  const v1 = crypto.createSign("RSA-SHA256").update(`${t}.${payload}`).sign(key, "base64");
  return `t=${t},v1=${v1}`;
};
const liveReq = (event, key) =>
  new Request("https://scanpdfonline.example.com/api/pay/webhook", {
    method: "POST",
    body: JSON.stringify(event),
    headers: { "content-type": "application/json", "x-waffo-signature": signLive(JSON.stringify(event), key) },
  });
const liveEnvelope = (eventType, eventId, data) => ({ storeId: LIVE_STORE_ID, mode: "live", eventType, eventId, data });
const liveEnv = (over = {}) => ({
  PAYMENT_MODE: "live",
  // Waffo Short ID format: prefix + exactly 22 alphanumerics.
  PAYMENT_MERCHANT_ID: "MER_harnessmerchant0123456",
  // payClient builds a real Waffo SDK client: it needs a parseable RSA PEM (harness-only key).
  PAYMENT_PRIVATE_KEY: livePriv.export({ type: "pkcs8", format: "pem" }).toString(),
  ...over,
});
const identity = { merchantProvidedBuyerIdentity: "buyer-live@example.com" };

// Real SQL, real UPDATE semantics (meta.changes is SQLite's affected-row
// count) — a drift back to WHERE provider_ref bound with id writes 0 rows
// and is caught by the assertions below.
function prodD1() {
  const s = new Database(":memory:");
  s.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, google_sub TEXT UNIQUE, email TEXT, tier TEXT NOT NULL DEFAULT 'free', created_at TEXT NOT NULL);
    CREATE TABLE pay_orders (id TEXT PRIMARY KEY, user_id TEXT, plan TEXT, amount_usd REAL, status TEXT, provider_ref TEXT UNIQUE, period_end TEXT, status_updated_at TEXT, created_at TEXT NOT NULL, funnel TEXT);
    CREATE TABLE pay_products (mode TEXT, plan TEXT, tier TEXT, billing_period TEXT, product_id TEXT, store_id TEXT, webhook_id TEXT, created_at TEXT, PRIMARY KEY (mode, plan));
    CREATE TABLE webhook_events (id TEXT PRIMARY KEY, processed_at TEXT NOT NULL);
    CREATE TABLE payment_ledger (event_id TEXT NOT NULL, order_id TEXT, plan TEXT, amount_usd REAL, currency TEXT, recorded_at TEXT NOT NULL, PRIMARY KEY (event_id, order_id));
    CREATE TABLE shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT, visitor_key TEXT, props TEXT, occurred_at TEXT NOT NULL, sid TEXT);
  `);
  s.prepare("INSERT INTO users VALUES ('u_buyer', 'sub_buyer', 'buyer-live@example.com', 'free', '2029-12-01T00:00:00Z')").run();
  s.prepare("INSERT INTO pay_products VALUES ('prod', 'pro', 'pro', 'month', ?, ?, NULL, '2029-12-01T00:00:00Z')").run(LIVE_PRODUCT_ID, LIVE_STORE_ID);
  // THE regression seed: internal id and provider_ref deliberately differ.
  s.prepare("INSERT INTO pay_orders VALUES (?, 'u_buyer', 'pro', 3.99, 'active', ?, ?, NULL, '2029-12-20T00:00:00Z', 'checkout')").run(INT_ID, EXT_REF, PERIOD_END);
  const wrap = (stmt) => ({
    run: async () => ({ meta: { changes: stmt.run().changes } }),
    first: async () => stmt.get() ?? null,
    all: async () => ({ results: stmt.all() }),
    bind: (...args) => ({
      run: async () => ({ meta: { changes: stmt.run(...args).changes } }),
      first: async () => stmt.get(...args) ?? null,
      all: async () => ({ results: stmt.all(...args) }),
    }),
  });
  return { prepare: (sql) => wrap(s.prepare(sql)) };
}

const order = async (db) => await db.prepare("SELECT id, status, provider_ref, period_end, status_updated_at FROM pay_orders WHERE id = ?").bind(INT_ID).first();
const tier = async (db) => (await db.prepare("SELECT tier FROM users WHERE id = 'u_buyer'").first())?.tier;
const setStatus = async (db, status, userTier) => {
  await db.prepare("UPDATE pay_orders SET status = ? WHERE id = ?").bind(status, INT_ID).run();
  if (userTier) await db.prepare("UPDATE users SET tier = ? WHERE id = 'u_buyer'").bind(userTier).run();
};
const snapshot = async (db) =>
  JSON.stringify([await order(db), await tier(db), await db.prepare("SELECT COUNT(*) c FROM payment_ledger").first().then((r) => r.c)]);

/* 1. canceling: independent status, Pro + current period kept to
   currentPeriodEnd. Pre-fix code bound the internal id into a
   provider_ref WHERE → 0 rows → order stayed 'active'. */
{
  const db = prodD1();
  await setStatus(db, "active", "pro");
  const b = await (
    await handleApi(
      liveReq(liveEnvelope("subscription.canceling", "evt_reg_can_1", { orderId: EXT_REF, orderStatus: "canceling", currency: "USD", ...identity, subscription: { currentPeriodEnd: PERIOD_END } })),
      liveEnv({ DB: db })
    )
  ).json();
  assert.equal(b.ok, true);
  assert.equal(b.orderStatus, "canceling");
  assert.equal(b.periodEnd, PERIOD_END);
  assert.equal(b.tier, "pro");
  const o = await order(db);
  assert.equal(o.id, INT_ID); // the update hit the row by its internal id…
  assert.equal(o.status, "canceling"); // …and actually moved it
  assert.equal(o.provider_ref, EXT_REF); // provider_ref untouched
  assert.equal(o.period_end, PERIOD_END); // current period preserved
  assert.equal(await tier(db), "pro"); // Pro kept to period end
  ok("canceling → row moved by id (id≠provider_ref), independent status, Pro + period_end kept");
}

/* 2. past_due: only genuine arrears (data.orderStatus must agree);
   a disagreeing canceling event never writes past_due. */
{
  const db = prodD1();
  await setStatus(db, "active", "pro");
  const mis = await (
    await handleApi(
      liveReq(liveEnvelope("subscription.canceling", "evt_reg_can_2", { orderId: EXT_REF, orderStatus: "past_due", currency: "USD", ...identity, subscription: { currentPeriodEnd: PERIOD_END } })),
      liveEnv({ DB: db })
    )
  ).json();
  assert.equal(mis.ignored, "order_status_mismatch");
  assert.equal((await order(db)).status, "active");
  const ar = await (
    await handleApi(
      liveReq(liveEnvelope("subscription.past_due", "evt_reg_pd_1", { orderId: EXT_REF, orderStatus: "past_due", currency: "USD", ...identity, subscription: { currentPeriodEnd: PERIOD_END } })),
      liveEnv({ DB: db })
    )
  ).json();
  assert.equal(ar.orderStatus, "past_due");
  assert.equal((await order(db)).status, "past_due");
  assert.equal(await tier(db), "pro"); // arrears alone never drops the tier
  ok("past_due → written by id only when data.orderStatus agrees; tier untouched");
}

/* 3. uncanceled / recovered → active again, tier restored to pro — but
   ONLY because the row actually moved (meta.changes > 0). */
{
  const db = prodD1();
  await setStatus(db, "past_due", "free"); // lapsed state to recover from
  const rec = await (
    await handleApi(
      liveReq(liveEnvelope("subscription.recovered", "evt_reg_rec_1", { orderId: EXT_REF, currency: "USD", ...identity, subscription: { currentPeriodEnd: PERIOD_END } })),
      liveEnv({ DB: db })
    )
  ).json();
  assert.equal(rec.orderStatus, "active");
  assert.equal(rec.tier, "pro");
  assert.equal((await order(db)).status, "active");
  assert.equal(await tier(db), "pro");
  const un = await (
    await handleApi(
      liveReq(liveEnvelope("subscription.uncanceled", "evt_reg_unc_1", { orderId: EXT_REF, orderStatus: "active", currency: "USD", ...identity, subscription: { currentPeriodEnd: PERIOD_END } })),
      liveEnv({ DB: db })
    )
  ).json();
  assert.equal(un.orderStatus, "active");
  assert.equal((await order(db)).status, "active");
  assert.equal(await tier(db), "pro");
  ok("uncanceled/recovered → active + tier pro restored, written by id");
}

/* 4. canceled / refunded: terminal, compatible with canceling; a repeated
   terminal event (new eventId) leaves order and entitlement alone. */
{
  const db = prodD1();
  await setStatus(db, "canceling", "pro"); // canceled straight out of canceling
  const cx = await (
    await handleApi(liveReq(liveEnvelope("subscription.canceled", "evt_reg_cxl_1", { orderId: EXT_REF, currency: "USD", ...identity })), liveEnv({ DB: db }))
  ).json();
  assert.equal(cx.orderStatus, "canceled");
  assert.equal((await order(db)).status, "canceled");
  assert.equal(await tier(db), "free");
  const again = await (
    await handleApi(liveReq(liveEnvelope("subscription.canceled", "evt_reg_cxl_2", { orderId: EXT_REF, currency: "USD", ...identity })), liveEnv({ DB: db }))
  ).json();
  assert.equal(again.orderStatus, "canceled"); // idempotent, no error
  assert.equal(await tier(db), "free");
  const db2 = prodD1();
  const rf = await (
    await handleApi(liveReq(liveEnvelope("refund.succeeded", "evt_reg_rf_1", { orderId: EXT_REF, currency: "USD", ...identity })), liveEnv({ DB: db2 }))
  ).json();
  assert.equal((await order(db2)).status, "refunded");
  assert.equal(await tier(db2), "free");
  ok("canceled (incl. from canceling) and refunded → terminal by id, tier free, replay-safe");
}

/* 5. No matching order → nothing changes anywhere (the id/refs lookup
   misses; no entitlement, no tier, no period write). */
{
  const db = prodD1();
  await setStatus(db, "active", "pro");
  const before = await snapshot(db);
  const nm = await (
    await handleApi(
      liveReq(liveEnvelope("subscription.canceling", "evt_reg_nm_1", { orderId: "ORD_unknown", orderStatus: "canceling", currency: "USD", ...identity, subscription: { currentPeriodEnd: PERIOD_END } })),
      liveEnv({ DB: db })
    )
  ).json();
  assert.equal(nm.ok, true); // acknowledged; nothing claimed as moved
  assert.equal(await snapshot(db), before); // order row, tier, ledger all unchanged
  ok("unmatched orderId → no row moved, no entitlement change (snapshot byte-identical)");
}

/* 6. A late activated never overwrites canceling (status guard keeps the
   newer state) and never moves entitlements across orders. */
{
  const db = prodD1();
  await setStatus(db, "canceling", "pro");
  const late = await (
    await handleApi(
      liveReq(liveEnvelope("subscription.activated", "evt_reg_late_1", { orderId: EXT_REF, productId: LIVE_PRODUCT_ID, currency: "USD", ...identity, subscription: { currentPeriodEnd: "2030-09-30T00:00:00Z" } })),
      liveEnv({ PUBLIC_SALES_ALLOWED: "true", DB: db })
    )
  ).json();
  assert.equal(late.ignored, "order_not_updatable"); // the meta.changes gate: 0 rows → nothing granted
  assert.equal((await order(db)).status, "canceling");
  assert.equal((await order(db)).period_end, PERIOD_END);
  assert.equal(await tier(db), "pro");
  ok("late activated vs canceling → ignored=order_not_updatable, status and period untouched, tier stays pro");
}

/* 7. Signature still enforced on this path: wrong key → 401 before any
   read or write. */
{
  const db = prodD1();
  const before = await snapshot(db);
  const res = await handleApi(liveReq(liveEnvelope("subscription.canceling", "evt_reg_bad_1", { orderId: EXT_REF, orderStatus: "canceling", currency: "USD" }), liveOther), liveEnv({ DB: db }));
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: "invalid_signature" });
  assert.equal(await snapshot(db), before);
  ok("wrong-key canceling → 401 invalid_signature, nothing written");
}

console.log(`\n${passed} id-binding regression tests passed (real SQLite UPDATE semantics; id='ord_internal' ≠ provider_ref='ORD_external').`);
