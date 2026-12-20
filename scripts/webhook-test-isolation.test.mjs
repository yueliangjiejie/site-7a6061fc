// Offline contract tests for the Waffo TEST webhook isolation
// (owner requests orq_roq7tn61oy / orq_rz5ki4w5sz / orq_r1oegt41s6).
// No network, no key material, no mock data shipped: the SDK verify step is
// bypassed with an in-memory fixture for the grant-logic cases; the unsigned
// and wrong-environment cases exercise the REAL verify path (it fails
// without a valid signature, which is the behavior under test).
// Run: node scripts/webhook-test-isolation.test.mjs
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { handleApi, grantTestEvent } from "../backend/api.mjs";

// grantTestEvent doubles as the route handler, so it returns a Response;
// unwrap its JSON for the plain-object assertions below.
const grant = async (db, event) => {
  const r = await grantTestEvent.call(null, db, event);
  return r instanceof Response ? await r.json() : r;
};

let Database;
try {
  Database = (await import("better-sqlite3")).default;
} catch {
  console.error("better-sqlite3 not available (dev dependency)");
  process.exit(2);
}

const PROD_TABLES =
  /\b(users|pay_orders|webhook_events|sessions|pay_products|usage_counters|shipsite_events|shipsite_sessions|pay_plans|shipsite_contact_messages)\b/;

// An in-memory stand-in for the D1 binding. It REFUSES any query that names
// an unprefixed prod table, so a test-path drift onto users / pay_orders /
// webhook_events / shipsite_events fails loudly instead of passing.
function fakeD1() {
  const s = new Database(":memory:");
  const exec = (stmt, args, method) => {
    if (method === "run") return { meta: { changes: stmt.run(...args).changes } };
    if (method === "first") return stmt.get(...args) ?? null;
    return stmt.all(...args);
  };
  const wrap = (stmt) => ({
    run: async () => exec(stmt, [], "run"),
    first: async () => exec(stmt, [], "first"),
    all: async () => exec(stmt, [], "all"),
    bind: (...args) => ({
      run: async () => exec(stmt, args, "run"),
      first: async () => exec(stmt, args, "first"),
      all: async () => exec(stmt, args, "all"),
    }),
  });
  return {
    prepare(sql) {
      if (PROD_TABLES.test(sql)) {
        throw new Error(`TEST PATH TOUCHED UNPREFIXED TABLE: ${sql}`);
      }
      return wrap(s.prepare(sql));
    },
  };
}

const req = (path, body) =>
  new Request(`https://scanpdfonline-preview.example.workers.dev${path}`, {
    method: "POST",
    body: body ?? JSON.stringify({ eventType: "order.completed" }),
    headers: { "content-type": "application/json" },
  });

const orderCompleted = {
  eventType: "order.completed",
  eventId: "evt_test_001",
  data: {
    storeId: "STO_2Tfc9ulmYlKOBIvtScEx4Q",
    productId: "PROD_46meM1ERykLJdNbMVz8EL7",
    orderId: "ord_waffo_123",
    checkoutSessionId: "cs_test_abc",
    chargedAmount: "3.99",
    currency: "USD",
    buyerEmail: "buyer@example.com",
    orderMetadata: { shipsite_offer: "pro", shipsite_moment: "result" },
    subscription: { currentPeriodEnd: "2030-01-31T00:00:00Z" },
  },
};

let passed = 0;
const ok = (name) => {
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
};

// 1. Production never exposes the test routes (auto-refuse, not fallback).
{
  const env = { PAYMENT_MODE: "prod", SHIPSITE_ENVIRONMENT: "production" };
  const a = await handleApi(req("/api/pay/webhook/test"), env);
  assert.equal(a.status, 404);
  assert.deepEqual(await a.json(), { error: "not_found" });
  const b = await handleApi(req("/api/pay/webhook-test"), env);
  assert.equal(b.status, 404);
  assert.deepEqual(await b.json(), { error: "not_found" });
  ok("production (PAYMENT_MODE=prod) answers 404 on /api/pay/webhook/test and /api/pay/webhook-test");
}

// 2. The generic production webhook refuses in test mode before touching anything.
{
  const env = { PAYMENT_MODE: "test" };
  const a = await handleApi(req("/api/pay/webhook"), env);
  assert.equal(a.status, 404);
  assert.deepEqual(await a.json(), { error: "use_test_webhook" });
  ok("test mode: generic /api/pay/webhook refuses with 404 use_test_webhook");
}

// 3. Unsigned POST to the test webhook → 401 invalid_signature (real verify path).
{
  const { privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }); // throwaway harness key, not a secret
  const env = {
    PAYMENT_MODE: "test",
    PAYMENT_TEST_MERCHANT_ID: "MER_harnessmerchant0123456",
    PAYMENT_TEST_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
  const a = await handleApi(req("/api/pay/webhook-test"), env);
  assert.equal(a.status, 401);
  assert.deepEqual(await a.json(), { error: "invalid_signature" });
  ok("unsigned POST /api/pay/webhook-test → 401 invalid_signature (real Waffo verify)");
}

// 4. Grant logic on the isolated test_ tables only.
{
  const db = fakeD1();
  const res = await grant(db, orderCompleted);
  assert.deepEqual(res, { ok: true, test: true, eventType: "order.completed", plan: "pro" });
  const user = await db.prepare("SELECT id, email, tier FROM test_users").first();
  assert.equal(user.tier, "pro");
  assert.equal(user.email, "buyer@example.com");
  const order = await db.prepare("SELECT plan, amount_usd, status, provider_ref, period_end FROM test_pay_orders").first();
  assert.equal(order.plan, "pro");
  assert.equal(order.amount_usd, 3.99);
  assert.equal(order.status, "active");
  assert.equal(order.provider_ref, "ord_waffo_123");
  assert.equal(order.period_end, "2030-01-31T00:00:00.000Z");
  const evt = await db.prepare("SELECT name, props, path FROM test_shipsites_events").first();
  assert.equal(evt.name, "purchase");
  assert.equal(evt.path, "/api/pay/webhook-test");
  const props = JSON.parse(evt.props);
  assert.equal(props.test, true);
  assert.equal(props.plan, "pro");
  assert.equal(props.offer_id, "pro");
  ok("order.completed → plan pro granted in test_users/test_pay_orders, event carries test:true");
}

// 5. Replay of the same event → dedup, no second grant.
{
  const db = fakeD1();
  await grant(db, orderCompleted);
  const res = await grant(db, orderCompleted);
  assert.deepEqual(res, { ok: true, test: true, dedup: true, eventType: "order.completed" });
  const n = await db.prepare("SELECT COUNT(*) AS n FROM test_pay_orders").first();
  assert.equal(n.n, 1);
  ok("replayed delivery → {dedup:true}, exactly one order row");
}

// 6. Unknown product → ignored, nothing granted, nothing written.
{
  const db = fakeD1();
  const res = await grant(db, {
    ...orderCompleted,
    eventId: "evt_test_002",
    data: { ...orderCompleted.data, productId: "PROD_someone_elses", chargedAmount: "9.99" },
  });
  assert.deepEqual(res, { ok: true, test: true, eventType: "order.completed", ignored: "unknown_product" });
  for (const t of ["test_users", "test_pay_orders", "test_shipsites_events"]) {
    const row = await db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first();
    assert.equal(row.n, 0, `${t} must stay empty`);
  }
  ok("unknown product id → ignored:unknown_product, zero rows anywhere");
}

// 7. Whitelisted product presented by another store → ignored.
{
  const db = fakeD1();
  const res = await grant(db, {
    ...orderCompleted,
    eventId: "evt_test_003",
    data: { ...orderCompleted.data, storeId: "STO_not_ours" },
  });
  assert.equal(res.ignored, "unknown_product");
  ok("foreign store id → ignored, no grant");
}

// 8. Annual product maps to pro-annual with a ~1 year period.
{
  const db = fakeD1();
  const res = await grant(db, {
    ...orderCompleted,
    eventId: "evt_test_004",
    data: {
      ...orderCompleted.data,
      productId: "PROD_2Y9ggzZMWGKw7H9zZo9dFD",
      chargedAmount: "39.99",
      subscription: {},
    },
  });
  assert.equal(res.plan, "pro-annual");
  const order = await db.prepare("SELECT plan, amount_usd, period_end FROM test_pay_orders").first();
  assert.equal(order.plan, "pro-annual");
  assert.equal(order.amount_usd, 39.99);
  const yearAhead = Date.now() + 360 * 24 * 3600 * 1000;
  const periodEnd = new Date(order.period_end).getTime();
  assert.ok(periodEnd > yearAhead, "annual period_end must be about a year out");
  ok("annual product → plan pro-annual, $39.99, period_end ≈ 1 year");
}

// 9. Cancel and refund downgrade only inside the test tables.
{
  const db = fakeD1();
  await grant(db, orderCompleted);
  const cancel = await grant(db, { eventType: "subscription.canceled", eventId: "evt_test_005", data: { ...orderCompleted.data, orderId: "ord_waffo_123" } });
  assert.equal(cancel.eventType, "subscription.canceled");
  const order = await db.prepare("SELECT status FROM test_pay_orders").first();
  assert.equal(order.status, "canceled");
  const user = await db.prepare("SELECT tier FROM test_users").first();
  assert.equal(user.tier, "free");
  const refund = await grant(db, { eventType: "refund.succeeded", eventId: "evt_test_006", data: { ...orderCompleted.data, orderId: "ord_waffo_123", refundedAmount: "3.99" } });
  assert.deepEqual(refund, { ok: true, test: true, eventType: "refund.succeeded", plan: "pro" });
  const refunded = await db.prepare("SELECT status FROM test_pay_orders").first();
  assert.equal(refunded.status, "refunded");
  const refundEvents = await db.prepare("SELECT COUNT(*) AS n FROM test_shipsites_events WHERE name = 'refund'").first();
  assert.equal(refundEvents.n, 1);
  ok("subscription.canceled → tier free + order canceled; refund.succeeded → refunded + refund event");
}

console.log(`\n${passed} contract tests passed (test_-table isolation enforced by query trap).`);
