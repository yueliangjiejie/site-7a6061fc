// Offline contract tests for the Waffo TEST webhook isolation
// (owner requests orq_roq7tn61oy / orq_rz5ki4w5sz / orq_r1oegt41s6, extended
// for orq_rykvy281bl / orq_rbn1rbr1rl / orq_rxirp7dy7g / orq_r1vaj0cp13:
// real-envelope validation BEFORE any write, strict TEST-only product
// mapping without a guaranteed productId, payment_succeeded that only
// records, and the process-before-dedup-marker retry fix).
// No network, no key material, no mock data shipped: the SDK verify step is
// bypassed with an in-memory fixture for the grant-logic cases; the unsigned
// and wrong-environment cases exercise the REAL verify path (it fails
// without a valid signature, which is the behavior under test).
// Run: node scripts/webhook-test-isolation.test.mjs
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { handleApi, grantTestEvent } from "../backend/api.mjs";

const TEST_STORE_ID = "STO_2Tfc9ulmYlKOBIvtScEx4Q";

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

const countOf = async (db, table) => (await db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first()).n;
const countWhere = async (db, table, where) =>
  (await db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`).first()).n;

const req = (path, body) =>
  new Request(`https://scanpdfonline-preview.example.workers.dev${path}`, {
    method: "POST",
    body: body ?? JSON.stringify({ eventType: "order.completed" }),
    headers: { "content-type": "application/json" },
  });

// The REAL Waffo envelope: storeId and mode live at the TOP LEVEL of the
// event, eventType and eventId beside them (docs.waffo.ai/zh/api-reference/webhooks).
const envelope = (over) => ({ storeId: TEST_STORE_ID, mode: "test", ...over });

const orderCompleted = envelope({
  eventType: "order.completed",
  eventId: "evt_test_001",
  data: {
    storeId: TEST_STORE_ID,
    productId: "PROD_46meM1ERykLJdNbMVz8EL7",
    orderId: "ord_waffo_123",
    checkoutSessionId: "cs_test_abc",
    chargedAmount: "3.99",
    currency: "USD",
    buyerEmail: "buyer@example.com",
    orderMetadata: { shipsite_offer: "pro", shipsite_moment: "result" },
    subscription: { currentPeriodEnd: "2030-01-31T00:00:00Z" },
  },
});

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
  assert.equal(await countOf(db, "test_pay_orders"), 1);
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
    assert.equal(await countOf(db, t), 0, `${t} must stay empty`);
  }
  ok("unknown product id → ignored:unknown_product, zero rows anywhere");
}

// 7. A foreign store id — top level or in data — is rejected before any write.
{
  const db = fakeD1();
  // data.storeId is NOT a substitute for the top-level envelope storeId.
  const res = await grant(db, {
    ...orderCompleted,
    eventId: "evt_test_003",
    data: { ...orderCompleted.data, storeId: "STO_not_ours" },
  });
  assert.deepEqual(res, { ok: true, test: true, ignored: "wrong_store" });
  for (const t of ["test_users", "test_pay_orders", "test_shipsites_events"]) {
    assert.equal(await countOf(db, t), 0, `${t} must stay empty`);
  }
  ok("foreign data.storeId → ignored:wrong_store, no grant, no rows");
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
  const cancel = await grant(db, {
    ...envelope({ eventType: "subscription.canceled", eventId: "evt_test_005" }),
    data: { ...orderCompleted.data, orderId: "ord_waffo_123" },
  });
  assert.equal(cancel.eventType, "subscription.canceled");
  const order = await db.prepare("SELECT status FROM test_pay_orders").first();
  assert.equal(order.status, "canceled");
  const user = await db.prepare("SELECT tier FROM test_users").first();
  assert.equal(user.tier, "free");
  const refund = await grant(db, {
    ...envelope({ eventType: "refund.succeeded", eventId: "evt_test_006" }),
    data: { ...orderCompleted.data, orderId: "ord_waffo_123", refundedAmount: "3.99" },
  });
  assert.deepEqual(refund, { ok: true, test: true, eventType: "refund.succeeded", plan: "pro" });
  const refunded = await db.prepare("SELECT status FROM test_pay_orders").first();
  assert.equal(refunded.status, "refunded");
  assert.equal(await countWhere(db, "test_shipsites_events", "name = 'refund'"), 1);
  ok("subscription.canceled → tier free + order canceled; refund.succeeded → refunded + refund event");
}

// 10. REAL envelope-shape failures: rejected before ANY write (orq_rykvy281bl).
{
  const db = fakeD1();
  const goodData = { ...orderCompleted.data };
  const wrongStore = [
    ["top-level storeId missing", { eventType: "order.completed", eventId: "evt_env_s1", data: goodData }],
    [
      "top-level storeId foreign",
      { storeId: "STO_other_store_0000000", mode: "test", eventType: "order.completed", eventId: "evt_env_s2", data: goodData },
    ],
    [
      "data.storeId foreign",
      {
        storeId: TEST_STORE_ID,
        mode: "test",
        eventType: "order.completed",
        eventId: "evt_env_s3",
        data: { ...goodData, storeId: "STO_other_store_0000000" },
      },
    ],
  ];
  for (const [name, ev] of wrongStore) {
    const res = await grant(db, ev);
    assert.deepEqual(res, { ok: true, test: true, ignored: "wrong_store" }, name);
  }
  const wrongMode = [
    ["mode missing", { storeId: TEST_STORE_ID, eventType: "order.completed", eventId: "evt_env_m1", data: goodData }],
    ["mode prod", { storeId: TEST_STORE_ID, mode: "prod", eventType: "order.completed", eventId: "evt_env_m2", data: goodData }],
  ];
  for (const [name, ev] of wrongMode) {
    const res = await grant(db, ev);
    assert.deepEqual(res, { ok: true, test: true, ignored: "wrong_mode" }, name);
  }
  const badEnvelope = [
    ["eventType empty string", { storeId: TEST_STORE_ID, mode: "test", eventType: "", eventId: "evt_env_e1", data: goodData }],
    ["eventType missing", { storeId: TEST_STORE_ID, mode: "test", eventId: "evt_env_e2", data: goodData }],
    ["eventId empty string", { storeId: TEST_STORE_ID, mode: "test", eventType: "order.completed", eventId: "", data: goodData }],
    ["eventId missing", { storeId: TEST_STORE_ID, mode: "test", eventType: "order.completed", data: goodData }],
  ];
  for (const [name, ev] of badEnvelope) {
    const res = await grant(db, ev);
    assert.deepEqual(res, { ok: true, test: true, ignored: "bad_envelope" }, name);
  }
  // Not a single row may exist anywhere: envelope validation precedes every write.
  for (const t of ["test_users", "test_pay_orders", "test_shipsites_events", "test_webhook_events"]) {
    assert.equal(await countOf(db, t), 0, `${t} must stay empty after envelope rejections`);
  }
  ok("real-envelope failures (store foreign/missing, mode missing/prod, empty eventType/eventId) → 200 ignored, zero rows");
}

// 11. No productId: strict TEST-only mapping by the FULL tuple (orq_rbn1rbr1rl).
{
  const db = fakeD1();
  const tupleEvent = (eventId, over) =>
    envelope({
      eventType: "subscription.activated",
      eventId,
      data: {
        orderId: `ord_${eventId}`,
        checkoutSessionId: `cs_${eventId}`,
        buyerEmail: "tuple@example.com",
        ...over,
      },
    });
  // Positive: annual name + yearly + USD + 39.99 → pro-annual, period read
  // from data.currentPeriodEnd at the TOP of data.
  const annual = tupleEvent("evt_tuple_y1", {
    currentPeriodEnd: "2030-12-31T00:00:00Z",
    productName: "Scan PDF Online Pro — Annual",
    billingPeriod: "yearly",
    currency: "USD",
    planPrice: { total: 39.99 },
  });
  const resAnnual = await grant(db, annual);
  assert.equal(resAnnual.plan, "pro-annual");
  const annualOrder = await db.prepare("SELECT plan, amount_usd, period_end, status FROM test_pay_orders WHERE plan = 'pro-annual'").first();
  assert.equal(annualOrder.status, "active");
  assert.equal(annualOrder.amount_usd, 39.99);
  assert.equal(annualOrder.period_end, "2030-12-31T00:00:00.000Z");
  // Positive: monthly name + monthly + USD + 3.99 (string total) → pro.
  const monthly = tupleEvent("evt_tuple_m1", {
    currentPeriodEnd: "2030-02-28T00:00:00Z",
    productName: "Scan PDF Online Pro — Monthly",
    billingPeriod: "monthly",
    currency: "USD",
    planPrice: { total: "3.99" },
  });
  const resMonthly = await grant(db, monthly);
  assert.equal(resMonthly.plan, "pro");
  // Rejections: every strict-tuple member must match; the name alone never maps.
  const rejections = [
    ["monthly name with yearly billingPeriod", tupleEvent("evt_tuple_r1", { productName: "Scan PDF Online Pro — Monthly", billingPeriod: "yearly", currency: "USD", planPrice: { total: 3.99 } })],
    ["foreign currency", tupleEvent("evt_tuple_r2", { productName: "Scan PDF Online Pro — Annual", billingPeriod: "yearly", currency: "EUR", planPrice: { total: 39.99 } })],
    ["currency missing", tupleEvent("evt_tuple_r3", { productName: "Scan PDF Online Pro — Annual", billingPeriod: "yearly", planPrice: { total: 39.99 } })],
    ["wrong planPrice.total", tupleEvent("evt_tuple_r4", { productName: "Scan PDF Online Pro — Annual", billingPeriod: "yearly", currency: "USD", planPrice: { total: 3.99 } })],
    ["planPrice missing", tupleEvent("evt_tuple_r5", { productName: "Scan PDF Online Pro — Annual", billingPeriod: "yearly", currency: "USD" })],
    ["billingPeriod missing (name alone)", tupleEvent("evt_tuple_r6", { productName: "Scan PDF Online Pro — Monthly", currency: "USD", planPrice: { total: 3.99 } })],
    ["unknown productName", tupleEvent("evt_tuple_r7", { productName: "Scan PDF Online Pro Lifetime", billingPeriod: "monthly", currency: "USD", planPrice: { total: 3.99 } })],
    ["arbitrary orderMetadata tier must not map", tupleEvent("evt_tuple_r8", { productName: "Mystery Bundle", billingPeriod: "monthly", currency: "USD", planPrice: { total: 3.99 }, orderMetadata: { shipsite_offer: "pro" } })],
  ];
  for (const [name, ev] of rejections) {
    const res = await grant(db, ev);
    assert.deepEqual(res, { ok: true, test: true, eventType: "subscription.activated", ignored: "unknown_product" }, name);
  }
  assert.equal(await countOf(db, "test_pay_orders"), 2, "only the two full-tuple matches may grant");
  const users = await db.prepare("SELECT tier FROM test_users WHERE email = 'tuple@example.com'").first();
  assert.equal(users.tier, "pro");
  ok("productId absent: full strict tuple maps monthly/annual; wrong period, currency, total or name → ignored, no grant");
}

// 12. subscription.payment_succeeded only records — never re-extends or re-grants.
{
  const db = fakeD1();
  const activated = envelope({
    eventType: "subscription.activated",
    eventId: "evt_pay_1",
    data: {
      orderId: "ord_waffo_9",
      checkoutSessionId: "cs_9",
      buyerEmail: "pay@example.com",
      currentPeriodEnd: "2030-06-30T00:00:00Z",
      productName: "Scan PDF Online Pro — Monthly",
      billingPeriod: "monthly",
      currency: "USD",
      planPrice: { total: 3.99 },
    },
  });
  await grant(db, activated);
  const before = await db.prepare("SELECT period_end FROM test_pay_orders").first();
  assert.equal(before.period_end, "2030-06-30T00:00:00.000Z");
  const payment = await grant(db, {
    ...envelope({ eventType: "subscription.payment_succeeded", eventId: "evt_pay_2" }),
    data: { ...activated.data, currentPeriodEnd: "2031-06-30T00:00:00Z" },
  });
  assert.equal(payment.eventType, "subscription.payment_succeeded");
  assert.equal(payment.recorded, true);
  const after = await db.prepare("SELECT period_end, status FROM test_pay_orders").first();
  assert.equal(after.period_end, "2030-06-30T00:00:00.000Z", "payment_succeeded must not extend period_end");
  assert.equal(after.status, "active");
  const user = await db.prepare("SELECT tier FROM test_users").first();
  assert.equal(user.tier, "pro");
  assert.equal(await countWhere(db, "test_shipsites_events", "name = 'purchase'"), 1, "payment_succeeded must not emit a second purchase");
  assert.equal(await countWhere(db, "test_shipsites_events", "name = 'payment'"), 1, "payment_succeeded records exactly one accounting event");
  const replay = await grant(db, {
    ...envelope({ eventType: "subscription.payment_succeeded", eventId: "evt_pay_2" }),
    data: { ...activated.data, currentPeriodEnd: "2031-06-30T00:00:00Z" },
  });
  assert.deepEqual(replay, { ok: true, test: true, dedup: true, eventType: "subscription.payment_succeeded" });
  assert.equal(await countWhere(db, "test_shipsites_events", "name = 'payment'"), 1, "replay is deduped");
  ok("payment_succeeded records the payment only; period_end and tier stay with activated; replay dedups");
}

// 13. A processing failure leaves NO dedup marker, so Waffo's retry re-processes.
{
  const sabotaged = fakeD1();
  const safePrepare = sabotaged.prepare.bind(sabotaged);
  sabotaged.prepare = (sql) => {
    if (sql.includes("SET tier")) throw new Error("simulated processing failure");
    return safePrepare(sql);
  };
  const failing = { ...orderCompleted, eventId: "evt_fail_1" };
  await assert.rejects(() => grant(sabotaged, failing), /simulated processing failure/);
  assert.equal(await countOf(sabotaged, "test_webhook_events"), 0, "a throw must not leave a dedup marker row");
  // The same eventId delivered again (to a healthy worker) processes fully.
  const healthy = fakeD1();
  const retried = await grant(healthy, failing);
  assert.equal(retried.plan, "pro");
  assert.equal(retried.dedup, undefined);
  assert.equal(await countOf(healthy, "test_pay_orders"), 1, "retry after failure is granted, not swallowed by dedup");
  ok("processing failure leaves no dedup marker; provider retry re-processes and grants");
}

console.log(`\n${passed} contract tests passed (test_-table isolation enforced by query trap).`);
