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
import { handleApi, grantTestEvent, ensureTestTables } from "../backend/api.mjs";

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

// 14. Out-of-order / late subscription.payment_succeeded (orq_r9laa8mmwt /
// orq_rds1l6p16u / orq_rhiem2w1oz). A real Waffo payment_succeeded delivery
// (owner-verified) carries ONLY orderId, productName, currency,
// periodNumber, chargedAmount and listPrice.total — no productId, no
// billingPeriod, no planPrice — and may arrive BEFORE the granting event or
// AFTER the buyer canceled. An eventId an older build already marked as
// processed in test_webhook_events must still back-fill its accounting.
{
  const db = fakeD1();
  const oos = envelope({
    eventType: "subscription.payment_succeeded",
    eventId: "evt_oos_1",
    data: {
      orderId: "ord_test_oos1",
      productName: "Scan PDF Online Pro — Monthly",
      currency: "USD",
      periodNumber: 1,
      chargedAmount: "3.99",
      listPrice: { total: "3.99" },
    },
  });
  // A stale marker from an old run sits there BEFORE delivery; it must not
  // swallow the charge, and it must stay in place afterwards.
  await ensureTestTables(db); // same setup grantTestEvent itself performs
  await db
    .prepare("INSERT INTO test_webhook_events (id, processed_at) VALUES (?, ?)")
    .bind("subscription.payment_succeeded:evt_oos_1", "2026-01-01T00:00:00.000Z")
    .run();
  const first = await grant(db, oos);
  assert.equal(first.ignored, undefined, "payment_succeeded must not come back ignored:unknown_product");
  assert.equal(first.recorded, true);
  assert.equal(first.dedup, false);
  assert.equal(first.plan, "pro");
  assert.equal(first.amountUsd, 3.99);
  assert.equal(first.orderMatched, false, "payment may arrive before the order exists");
  assert.equal(first.orderStatus, null);
  // Exactly one ledger row, keyed by the payment event, with the real charge.
  const ledger = await db
    .prepare("SELECT event_id, order_id, plan, amount_usd, currency FROM test_payment_ledger")
    .all();
  assert.equal(ledger.length, 1);
  assert.deepEqual(ledger[0], {
    event_id: "evt_oos_1",
    order_id: "ord_test_oos1",
    plan: "pro",
    amount_usd: 3.99,
    currency: "USD",
  });
  // Accounting only: no user, no order row, no tier, no grant events.
  assert.equal(await countOf(db, "test_users"), 0);
  assert.equal(await countOf(db, "test_pay_orders"), 0);
  assert.equal(await countWhere(db, "test_shipsites_events", "name = 'purchase'"), 0);
  assert.equal(await countWhere(db, "test_shipsites_events", "name = 'payment'"), 1);
  // The stale marker row is untouched (never deleted, never altered).
  assert.equal(await countOf(db, "test_webhook_events"), 1);
  // Replay of the same eventId → dedup, still exactly one ledger row.
  const replay = await grant(db, oos);
  assert.equal(replay.dedup, true);
  assert.equal(replay.recorded, false);
  assert.equal(await countOf(db, "test_payment_ledger"), 1);
  assert.equal(await countWhere(db, "test_shipsites_events", "name = 'payment'"), 1);

  // Payment BEFORE activation: the later granting event still grants as
  // usual, and the earlier accounting did not pre-grant anything.
  const db2 = fakeD1();
  assert.equal((await grant(db2, oos)).recorded, true);
  assert.equal(await countOf(db2, "test_users"), 0, "payment before activation must not create users");
  const activatedAfter = await grant(db2, {
    ...orderCompleted,
    eventId: "evt_oos_act",
    data: { ...orderCompleted.data, orderId: "ord_test_oos1" },
  });
  assert.equal(activatedAfter.plan, "pro");
  const order2 = await db2.prepare("SELECT status, amount_usd FROM test_pay_orders").first();
  assert.equal(order2.status, "active");
  assert.equal(await countWhere(db2, "test_shipsites_events", "name = 'purchase'"), 1);

  // Payment AFTER cancel: accounting lands, cancel status stays canceled.
  const db3 = fakeD1();
  await grant(db3, orderCompleted); // ord_waffo_123 → active, pro
  await grant(db3, {
    ...envelope({ eventType: "subscription.canceled", eventId: "evt_oos_cancel" }),
    data: { ...orderCompleted.data, orderId: "ord_waffo_123" },
  });
  const late = await grant(db3, { ...oos, eventId: "evt_oos_2", data: { ...oos.data, orderId: "ord_waffo_123" } });
  assert.equal(late.recorded, true);
  assert.equal(late.orderMatched, true);
  assert.equal(late.plan, "pro");
  assert.equal(late.amountUsd, 3.99);
  const order3 = await db3.prepare("SELECT status, amount_usd FROM test_pay_orders").first();
  assert.equal(order3.status, "canceled", "payment after cancel must not reset the cancel status");
  assert.equal(order3.amount_usd, 3.99);
  const user3 = await db3.prepare("SELECT tier FROM test_users").first();
  assert.equal(user3.tier, "free", "payment_succeeded must never change tier");
  assert.equal(await countWhere(db3, "test_shipsites_events", "name = 'purchase'"), 1, "no second grant");

  // Simulated sample / foreign product → ignored, and NOTHING is written
  // anywhere (no ledger row, no dedup marker, no funnel event).
  const db4 = fakeD1();
  const foreign = await grant(db4, {
    ...oos,
    eventId: "evt_oos_foreign",
    data: { ...oos.data, productName: "Mystery Bundle", chargedAmount: "9.99", listPrice: { total: "9.99" } },
  });
  assert.deepEqual(foreign, {
    ok: true,
    test: true,
    eventType: "subscription.payment_succeeded",
    ignored: "unknown_product",
  });
  for (const t of ["test_users", "test_pay_orders", "test_payment_ledger", "test_webhook_events", "test_shipsites_events"]) {
    assert.equal(await countOf(db4, t), 0, `${t} must stay empty for a foreign payment_succeeded`);
  }
  // Full-match discipline: the annual tuple maps only at 39.99/39.99 USD.
  const db4b = fakeD1();
  const annualMiss = await grant(db4b, {
    ...oos,
    eventId: "evt_oos_annual_bad",
    data: {
      ...oos.data,
      productName: "Scan PDF Online Pro — Annual",
      chargedAmount: "39.99",
      listPrice: { total: "39.90" },
    },
  });
  assert.equal(annualMiss.ignored, "unknown_product");
  assert.equal(await countOf(db4b, "test_payment_ledger"), 0);

  // A pending order matched by orderId: marks payment received, still no
  // entitlements, and a distinct renewal eventId accounts separately.
  const db5 = fakeD1();
  await ensureTestTables(db5);
  await db5
    .prepare(
      "INSERT INTO test_pay_orders (id, plan, amount_usd, status, provider_ref, created_at) VALUES (?, 'pro', NULL, 'pending', 'ord_test_oos1', ?)"
    )
    .bind("ord_local_1", new Date().toISOString())
    .run();
  const paid = await grant(db5, oos);
  assert.equal(paid.recorded, true);
  assert.equal(paid.orderMatched, true);
  assert.equal(paid.plan, "pro");
  assert.equal(paid.amountUsd, 3.99);
  assert.equal(paid.orderStatus, "paid");
  const order5 = await db5.prepare("SELECT amount_usd, status FROM test_pay_orders").first();
  assert.equal(order5.amount_usd, 3.99);
  assert.equal(order5.status, "paid");
  assert.equal(await countOf(db5, "test_users"), 0, "payment_succeeded must not create users");
  assert.equal(await countWhere(db5, "test_shipsites_events", "name = 'payment'"), 1);
  const renewal = await grant(db5, { ...oos, eventId: "evt_oos_3" });
  assert.equal(renewal.recorded, true);
  assert.equal(await countWhere(db5, "test_payment_ledger", "order_id = 'ord_test_oos1'"), 2);
  assert.equal(await countWhere(db5, "test_shipsites_events", "name = 'payment'"), 2);
  assert.equal((await db5.prepare("SELECT tier FROM test_users").first())?.tier, undefined, "no user ever created");

  ok("out-of-order/late payment_succeeded: ledger idempotent, stale marker replay back-fills, accounting only, entitlements untouched");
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
  assert.deepEqual(replay, {
    ok: true,
    test: true,
    eventType: "subscription.payment_succeeded",
    recorded: false,
    dedup: true,
    orderMatched: true,
    orderStatus: "active",
    plan: "pro",
    amountUsd: 3.99,
  });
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
