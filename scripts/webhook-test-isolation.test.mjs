// Offline contract tests for the Waffo TEST webhook isolation
// (owner requests orq_roq7tn61oy / orq_rz5ki4w5sz / orq_r1oegt41s6, extended
// for orq_rykvy281bl / orq_rbn1rbr1rl / orq_rxirp7dy7g / orq_r1vaj0cp13:
// real-envelope validation BEFORE any write, strict TEST-only product
// mapping without a guaranteed productId, payment_succeeded that only
// records, and the process-before-dedup-marker retry fix).
// No network, no key material, no mock data shipped: the SDK verify step is
// bypassed with an in-memory fixture for the grant-logic cases; the unsigned
// and wrong-environment cases exercise the REAL verify path (it fails
// without a valid signature, which is the behavior under test). The
// production-path section at the end runs the REAL verify for EVERY LIVE
// delivery (throwaway harness RSA keypair injected via
// WAFFO_WEBHOOK_PROD_PUBLIC_KEY).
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
    // Real D1 `.all()` returns { success, meta, results } — the fake must
    // match, so backend code that reads `.results` stays honest here.
    return { success: true, meta: {}, results: stmt.all(...args) };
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

// Mirror exactly what testBillingCheckout writes on a real preview checkout:
// a test_users row created at checkout time plus a pending test_pay_orders row
// bound to that user and keyed by provider_ref (the Waffo order id).
// grantTestEvent may only bind a webhook to a user THROUGH such a
// checkout-created order — never through buyerEmail — so every fixture that
// expects a grant must seed these rows first; fixtures without a seed stay
// zero-row on purpose (rejection and response-only cases).
const seedCheckout = async (
  db,
  {
    plan = "pro",
    amount = 3.99,
    providerRef = "ord_waffo_123",
    periodEnd = null,
    userId = "usr_test_1",
    email = "buyer@example.com",
  } = {}
) => {
  // grantTestTables is idempotent; grantTestEvent creates the test_ tables
  // itself, but a fixture that seeds rows BEFORE calling it needs them to
  // exist already.
  await ensureTestTables(db);
  const now = new Date().toISOString();
  await db
    .prepare("INSERT OR IGNORE INTO test_users (id, email, tier, created_at) VALUES (?, ?, 'free', ?)")
    .bind(userId, email, now)
    .run();
  await db
    .prepare(
      "INSERT INTO test_pay_orders (id, user_id, plan, amount_usd, status, provider_ref, period_end, created_at, funnel) VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, 'checkout')"
    )
    .bind(providerRef, userId, plan, amount, providerRef, periodEnd, now)
    .run();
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
  await seedCheckout(db);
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
  await seedCheckout(db);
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
  await seedCheckout(db, { plan: "pro-annual", amount: 39.99 });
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
  await seedCheckout(db);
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
  assert.deepEqual(refund, {
    ok: true,
    test: true,
    eventType: "refund.succeeded",
    plan: "pro",
    orderMatched: true,
    orderStatus: "refunded",
    periodEnd: "2030-01-31T00:00:00.000Z",
    tier: "free",
  });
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
  const ledgerRes = await db
    .prepare("SELECT event_id, order_id, plan, amount_usd, currency FROM test_payment_ledger")
    .all();
  const ledger = ledgerRes.results ?? [];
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
  // A real checkout creates the user + pending order first; the webhook
  // binds entitlements through that order, never from the buyer email.
  await seedCheckout(db2, { providerRef: "ord_test_oos1" });
  assert.equal((await grant(db2, oos)).recorded, true);
  assert.equal(await countOf(db2, "test_users"), 1, "payment before activation must not create users");
  assert.equal((await db2.prepare("SELECT tier FROM test_users").first()).tier, "free", "payment alone must not change the tier");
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
  await seedCheckout(db3);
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
  // Grants bind through checkout-created orders (never the buyer email):
  // seed the two checkouts the tuple events settle.
  await seedCheckout(db, { plan: "pro-annual", amount: 39.99, providerRef: "ord_evt_tuple_y1", userId: "usr_tuple_1", email: "tuple@example.com" });
  await seedCheckout(db, { providerRef: "ord_evt_tuple_m1", userId: "usr_tuple_1", email: "tuple@example.com" });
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
  await seedCheckout(db, { providerRef: "ord_waffo_9" });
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
  await seedCheckout(sabotaged);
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
  await seedCheckout(healthy);
  const retried = await grant(healthy, failing);
  assert.equal(retried.plan, "pro");
  assert.equal(retried.dedup, undefined);
  assert.equal(await countOf(healthy, "test_pay_orders"), 1, "retry after failure is granted, not swallowed by dedup");
  ok("processing failure leaves no dedup marker; provider retry re-processes and grants");
}

// 14. Independent canceling state machine (orq_rd5ozba1l0). A real Waffo
// subscription.canceling envelope carries data.orderStatus = "canceling" and
// data.currentPeriodEnd on the matched test order: the order becomes
// canceling — NOT past_due — with the current Pro tier and period_end
// preserved; past_due only for actual arrears; uncanceled/recovered return
// to active; canceled/refund.succeeded are terminal, reachable from
// canceling too; and no status event ever changes another order of the same
// user.
{
  const db = fakeD1();
  await seedCheckout(db);
  await seedCheckout(db, { providerRef: "ord_waffo_456" });
  await grant(db, orderCompleted); // ord_waffo_123 → active / pro / 2030-01-31
  await grant(db, {
    ...orderCompleted,
    eventId: "evt_second_order",
    data: { ...orderCompleted.data, orderId: "ord_waffo_456", checkoutSessionId: "cs_test_456" },
  });
  const canceling = await grant(db, {
    ...envelope({ eventType: "subscription.canceling", eventId: "evt_cancel_real" }),
    data: {
      ...orderCompleted.data,
      orderId: "ord_waffo_123",
      orderStatus: "canceling",
      currentPeriodEnd: "2027-01-20",
    },
  });
  assert.equal(canceling.orderStatus, "canceling", "canceling must not be merged into past_due");
  assert.equal(canceling.orderMatched, true);
  assert.equal(canceling.periodEnd, "2030-01-31T00:00:00.000Z", "period_end preserved");
  assert.equal(canceling.tier, "pro", "canceling keeps the current tier");
  let row = await db.prepare("SELECT status, period_end FROM test_pay_orders WHERE provider_ref = 'ord_waffo_123'").first();
  assert.equal(row.status, "canceling");
  assert.equal(row.period_end, "2030-01-31T00:00:00.000Z");
  row = await db.prepare("SELECT status FROM test_pay_orders WHERE provider_ref = 'ord_waffo_456'").first();
  assert.equal(row.status, "active", "no cross-order change by user");
  assert.equal((await db.prepare("SELECT tier FROM test_users").first()).tier, "pro");

  // past_due only for actual arrears; tier untouched.
  const arrears = await grant(db, {
    ...envelope({ eventType: "subscription.past_due", eventId: "evt_pd_real" }),
    data: {
      ...orderCompleted.data,
      orderId: "ord_waffo_123",
      orderStatus: "past_due",
      currentPeriodEnd: "2027-01-20",
    },
  });
  assert.equal(arrears.orderStatus, "past_due");
  assert.equal(arrears.tier, "pro", "past_due does not change the tier");
  assert.equal((await db.prepare("SELECT tier FROM test_users").first()).tier, "pro");

  // uncanceled → active, tier pro.
  const uncancel = await grant(db, {
    ...envelope({ eventType: "subscription.uncanceled", eventId: "evt_uncancel" }),
    data: { ...orderCompleted.data, orderId: "ord_waffo_123" },
  });
  assert.equal(uncancel.orderStatus, "active");
  assert.equal(uncancel.tier, "pro");

  // recovered from past_due → active.
  await grant(db, {
    ...envelope({ eventType: "subscription.past_due", eventId: "evt_pd_2" }),
    data: { ...orderCompleted.data, orderId: "ord_waffo_123", orderStatus: "past_due" },
  });
  const recovered = await grant(db, {
    ...envelope({ eventType: "subscription.recovered", eventId: "evt_recovered" }),
    data: { ...orderCompleted.data, orderId: "ord_waffo_123" },
  });
  assert.equal(recovered.orderStatus, "active");

  // canceled finalizes a canceling order (compat with the canceling state).
  await grant(db, {
    ...envelope({ eventType: "subscription.canceling", eventId: "evt_cancel_2" }),
    data: { ...orderCompleted.data, orderId: "ord_waffo_123", orderStatus: "canceling" },
  });
  const canceledFromCanceling = await grant(db, {
    ...envelope({ eventType: "subscription.canceled", eventId: "evt_canceled_2" }),
    data: { ...orderCompleted.data, orderId: "ord_waffo_123" },
  });
  assert.equal(canceledFromCanceling.orderStatus, "canceled");
  assert.equal((await db.prepare("SELECT tier FROM test_users").first()).tier, "free");
  assert.equal(
    (await db.prepare("SELECT status FROM test_pay_orders WHERE provider_ref = 'ord_waffo_456'").first()).status,
    "active",
    "second order never touched by the same user's status events"
  );

  // refund.succeeded from canceling → refunded.
  const dbR = fakeD1();
  await seedCheckout(dbR);
  await grant(dbR, orderCompleted);
  await grant(dbR, {
    ...envelope({ eventType: "subscription.canceling", eventId: "evt_cancel_r0" }),
    data: { ...orderCompleted.data, orderId: "ord_waffo_123", orderStatus: "canceling" },
  });
  const refundFromCanceling = await grant(dbR, {
    ...envelope({ eventType: "refund.succeeded", eventId: "evt_refund_canceling" }),
    data: { ...orderCompleted.data, orderId: "ord_waffo_123", refundedAmount: "3.99" },
  });
  assert.equal(refundFromCanceling.orderStatus, "refunded");
  assert.equal((await dbR.prepare("SELECT status FROM test_pay_orders").first()).status, "refunded");

  // An envelope whose data contradicts the event type is not trusted: no
  // status is written from it.
  const dbG = fakeD1();
  await seedCheckout(dbG);
  await grant(dbG, orderCompleted);
  const mismatch = await grant(dbG, {
    ...envelope({ eventType: "subscription.canceling", eventId: "evt_cancel_guard" }),
    data: { ...orderCompleted.data, orderId: "ord_waffo_123", orderStatus: "past_due" },
  });
  assert.equal(mismatch.ignored, "order_status_mismatch");
  assert.equal((await dbG.prepare("SELECT status FROM test_pay_orders").first()).status, "active");

  ok("canceling state machine: canceling independent (tier+period preserved), past_due arrears only, recovered/uncanceled → active, canceled/refunded terminal incl. from canceling, never cross-order");
}

// 15. Replay correction of the old misrecord (orq_rug6r4zkqq). An older build
// merged subscription.canceling into past_due; when the SAME verified
// canceling delivery replays, the matched order's wrongly recorded past_due
// for the SAME period is corrected to canceling — guarded (data.orderStatus,
// period consistency with the order's current period, no newer status
// change), idempotent (no re-grant, no ledger/order counter change), and the
// original dedup marker is never deleted or altered.
{
  const T0 = "2026-12-25T10:00:00.000Z";
  const seedMisrecord = async (db2, eventId, updatedAt = T0) => {
    await seedCheckout(db2); // user + pending checkout order for ord_waffo_123
    await grant(db2, orderCompleted); // active / pro / period_end 2030-01-31
    await db2
      .prepare("UPDATE test_pay_orders SET status = 'past_due', status_updated_at = ? WHERE provider_ref = 'ord_waffo_123'")
      .bind(updatedAt)
      .run();
    await db2
      .prepare("INSERT INTO test_webhook_events (id, processed_at) VALUES (?, ?)")
      .bind(`subscription.canceling:${eventId}`, T0)
      .run();
  };
  const replayEvent = (eventId, over = {}) => ({
    ...envelope({ eventType: "subscription.canceling", eventId }),
    data: {
      ...orderCompleted.data,
      orderId: "ord_waffo_123",
      orderStatus: "canceling",
      currentPeriodEnd: "2030-01-31T00:00:00Z",
      ...over,
    },
  });

  // The corrected replay itself.
  const db = fakeD1();
  await seedMisrecord(db, "evt_replay_fix");
  const markerBefore = await db
    .prepare("SELECT processed_at FROM test_webhook_events WHERE id = 'subscription.canceling:evt_replay_fix'")
    .first();
  const corrected = await grant(db, replayEvent("evt_replay_fix"));
  assert.equal(corrected.dedup, true);
  assert.equal(corrected.corrected, true);
  assert.equal(corrected.orderMatched, true);
  assert.equal(corrected.orderStatus, "canceling");
  assert.equal(corrected.periodEnd, "2030-01-31T00:00:00.000Z");
  assert.equal(corrected.tier, "pro", "correction neither re-grants nor downgrades");
  const fixedRow = await db.prepare("SELECT status, period_end FROM test_pay_orders WHERE provider_ref = 'ord_waffo_123'").first();
  assert.equal(fixedRow.status, "canceling");
  assert.equal(fixedRow.period_end, "2030-01-31T00:00:00.000Z", "period preserved");
  // Idempotent: no ledger row, no second grant, no funnel/counter change,
  // exactly the original dedup marker with its original processed_at.
  assert.equal(await countOf(db, "test_payment_ledger"), 0);
  assert.equal(await countOf(db, "test_users"), 1);
  assert.equal(await countWhere(db, "test_shipsites_events", "name = 'purchase'"), 1);
  assert.equal(await countOf(db, "test_webhook_events"), 2, "exactly the two original markers (order.completed + canceling), never deleted or duplicated");
  const markerAfter = await db
    .prepare("SELECT processed_at FROM test_webhook_events WHERE id = 'subscription.canceling:evt_replay_fix'")
    .first();
  assert.equal(markerAfter.processed_at, markerBefore.processed_at);
  // Replaying again now the order is canceling → idempotent no-op.
  const again = await grant(db, replayEvent("evt_replay_fix"));
  assert.equal(again.corrected, false);
  assert.equal(again.reason, "already_canceling");
  assert.equal((await db.prepare("SELECT status FROM test_pay_orders WHERE provider_ref = 'ord_waffo_123'").first()).status, "canceling");

  // Guards, each on a fresh misrecord: every failure leaves the status
  // unchanged, touches no ledger and leaves the dedup marker untouched.
  const guards = [
    ["envelope does not claim canceling", replayEvent("evt_replay_g1", { orderStatus: "past_due" }), "order_status_mismatch"],
    ["period inconsistent with the order", replayEvent("evt_replay_g2", { currentPeriodEnd: "2029-01-20" }), "period_mismatch"],
    [
      "period missing",
      replayEvent("evt_replay_g3", { currentPeriodEnd: undefined, subscription: undefined }),
      "period_unverified",
    ],
    ["newer status change recorded", replayEvent("evt_replay_g4"), "newer_status_change"],
  ];
  for (const [name, ev, reason] of guards) {
    const dbG = fakeD1();
    const updatedAt = reason === "newer_status_change" ? "2026-12-25T11:00:00.000Z" : T0;
    await seedMisrecord(dbG, ev.eventId, updatedAt);
    const res = await grant(dbG, ev);
    assert.equal(res.corrected, false, name);
    assert.equal(res.reason, reason, name);
    const row = await dbG.prepare("SELECT status FROM test_pay_orders WHERE provider_ref = 'ord_waffo_123'").first();
    assert.equal(row.status, "past_due", `${name}: status left unchanged`);
    assert.equal(await countWhere(dbG, "test_webhook_events", "id LIKE 'subscription.canceling:%'"), 1, `${name}: canceling marker untouched`);
    assert.equal(await countOf(dbG, "test_payment_ledger"), 0, `${name}: no ledger write`);
    assert.equal(await countOf(dbG, "test_users"), 1, `${name}: no user created`);
  }

  // A later legitimate state is never overwritten by the replay.
  const dbA = fakeD1();
  await seedMisrecord(dbA, "evt_replay_g5");
  await dbA.prepare("UPDATE test_pay_orders SET status = 'active' WHERE provider_ref = 'ord_waffo_123'").run();
  const laterState = await grant(dbA, replayEvent("evt_replay_g5"));
  assert.equal(laterState.corrected, false);
  assert.equal(laterState.reason, "status_not_misrecorded");
  assert.equal((await dbA.prepare("SELECT status FROM test_pay_orders WHERE provider_ref = 'ord_waffo_123'").first()).status, "active");

  // Unknown orderId → reported unmatched, nothing written.
  const dbU = fakeD1();
  await seedMisrecord(dbU, "evt_replay_g6");
  const unmatched = await grant(dbU, replayEvent("evt_replay_g6", { orderId: "ord_unknown_1" }));
  assert.equal(unmatched.orderMatched, false);
  assert.equal(unmatched.corrected, false);
  assert.equal(unmatched.reason, "order_not_found");
  assert.equal(await countWhere(dbU, "test_webhook_events", "id LIKE 'subscription.canceling:%'"), 1);

  ok("replay correction: same verified canceling corrects a same-period misrecorded past_due to canceling, idempotent, guards report, marker untouched");
}

/* ────────────────────────────────────────────────────────────────────────
   Production-path cases (orq_rtzghdqijr / orq_r1bn6i6012): the LIVE
   /api/pay/webhook must enforce the same envelope, signature, dedup,
   canceling and sales-switch contract as the proven TEST path. Every LIVE
   delivery below goes through the REAL Waffo verify. */

const { publicKey: livePub, privateKey: livePriv } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
process.env.WAFFO_WEBHOOK_PROD_PUBLIC_KEY = livePub.export({ type: "spki", format: "pem" }).toString();
const liveOther = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey; // wrong-key signer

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
  PAYMENT_MERCHANT_ID: "MER_harnessLiveMerchant012",
  PAYMENT_PRIVATE_KEY: livePriv.export({ type: "pkcs8", format: "pem" }), // throwaway offline key generated above; the real SDK parses it at construction, verify uses the webhook public key
  ...over,
});

// The LIVE path's own (unprefixed) tables; no trap: queries here are
// SUPPOSED to name users / pay_orders / pay_products.
function prodD1({ seed = true, failOnce } = {}) {
  const s = new Database(":memory:");
  s.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, google_sub TEXT UNIQUE, email TEXT, tier TEXT NOT NULL DEFAULT 'free', created_at TEXT NOT NULL);
    CREATE TABLE pay_orders (id TEXT PRIMARY KEY, user_id TEXT, plan TEXT, amount_usd REAL, status TEXT, provider_ref TEXT UNIQUE, period_end TEXT, status_updated_at TEXT, created_at TEXT NOT NULL, funnel TEXT);
    CREATE TABLE pay_products (mode TEXT, plan TEXT, tier TEXT, billing_period TEXT, product_id TEXT, store_id TEXT, webhook_id TEXT, created_at TEXT, PRIMARY KEY (mode, plan));
    CREATE TABLE webhook_events (id TEXT PRIMARY KEY, processed_at TEXT NOT NULL);
    CREATE TABLE payment_ledger (event_id TEXT NOT NULL, order_id TEXT, plan TEXT, amount_usd REAL, currency TEXT, recorded_at TEXT NOT NULL, PRIMARY KEY (event_id, order_id));
    CREATE TABLE shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT, visitor_key TEXT, props TEXT, occurred_at TEXT NOT NULL, sid TEXT);
  `);
  if (seed) {
    s.prepare("INSERT INTO users VALUES ('u_buyer', 'sub_buyer', 'buyer-live@example.com', 'free', '2029-12-01T00:00:00Z')").run();
    s.prepare("INSERT INTO users VALUES ('u_other', 'sub_other', 'other-live@example.com', 'free', '2029-12-01T00:00:00Z')").run();
    s.prepare("INSERT INTO pay_products VALUES ('prod', 'pro', 'pro', 'month', ?, ?, NULL, '2029-12-01T00:00:00Z')").run(LIVE_PRODUCT_ID, LIVE_STORE_ID);
    s.prepare("INSERT INTO pay_orders VALUES ('ord_live_1', 'u_buyer', 'pro', NULL, 'pending', 'ord_waffo_live_1', '2030-01-31T00:00:00Z', NULL, '2029-12-20T00:00:00Z', 'checkout')").run();
    s.prepare("INSERT INTO pay_orders VALUES ('ord_live_2', 'u_other', 'pro', 3.99, 'active', 'ord_waffo_live_2', '2030-02-28T00:00:00Z', NULL, '2029-12-20T00:00:00Z', 'checkout')").run();
    s.prepare("INSERT INTO pay_orders VALUES ('ord_live_3', 'u_ghost', 'pro', NULL, 'pending', 'ord_waffo_live_3', '2030-01-31T00:00:00Z', NULL, '2029-12-20T00:00:00Z', 'checkout')").run();
  }
  let failed = false;
  const exec = (stmt, args, method) => {
    if (method === "run") return { meta: { changes: stmt.run(...args).changes } };
    if (method === "first") return stmt.get(...args) ?? null;
    // Official D1 interface: `.all()` returns { success, meta, results }.
    return { success: true, meta: {}, results: stmt.all(...args) };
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
      if (failOnce && !failed && failOnce.test(sql)) {
        failed = true;
        throw new Error("harness injected one-off storage failure");
      }
      return wrap(s.prepare(sql));
    },
  };
}

const liveUser = async (db, id) => (await db.prepare("SELECT tier FROM users WHERE id = ?").bind(id).first())?.tier ?? null;
const liveOrder = async (db, id) => await db.prepare("SELECT status, period_end, amount_usd FROM pay_orders WHERE id = ?").bind(id).first();
const liveSnap = async (db) =>
  JSON.stringify([
    await countOf(db, "users"),
    await countOf(db, "pay_orders"),
    await countOf(db, "webhook_events"),
    await countOf(db, "payment_ledger"),
  ]);
const identity = { merchantProvidedBuyerIdentity: "buyer-live@example.com" };

// P1. No server-side LIVE store binding → every event refused before any write.
{
  const db = prodD1({ seed: false });
  const before = await liveSnap(db);
  const res = await handleApi(
    liveReq(liveEnvelope("subscription.activated", "evt_live_e1", { orderId: "ord_waffo_live_1", currency: "USD" })),
    liveEnv({ DB: db })
  );
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ignored, "store_not_bound");
  assert.equal(await liveSnap(db), before);
  ok("LIVE: store not bound server-side → store_not_bound, nothing written");
}

// P2. The TEST store, a foreign store and a disagreeing data.storeId refused.
{
  const db = prodD1();
  const before = await liveSnap(db);
  const testStore = liveEnvelope("subscription.activated", "evt_live_e2", { storeId: TEST_STORE_ID, orderId: "ord_waffo_live_1", currency: "USD" });
  assert.equal((await (await handleApi(liveReq(testStore), liveEnv({ DB: db }))).json()).ignored, "wrong_store");
  const foreign = liveEnvelope("subscription.activated", "evt_live_e3", { orderId: "ord_waffo_live_1", currency: "USD" });
  foreign.storeId = "STO_foreign_1";
  assert.equal((await (await handleApi(liveReq(foreign), liveEnv({ DB: db }))).json()).ignored, "wrong_store");
  const disagree = liveEnvelope("subscription.activated", "evt_live_e4", { storeId: TEST_STORE_ID, orderId: "ord_waffo_live_1", currency: "USD" });
  assert.equal((await (await handleApi(liveReq(disagree), liveEnv({ DB: db }))).json()).ignored, "wrong_store");
  assert.equal(await liveSnap(db), before);
  ok("LIVE: TEST store, foreign store and disagreeing data.storeId → wrong_store, nothing written");
}

// P3. Wrong mode and missing envelope fields refused before any write.
{
  const db = prodD1();
  const before = JSON.stringify([await countOf(db, "webhook_events"), await countOf(db, "payment_ledger"), await countOf(db, "shipsite_events")]);
  const wrongMode = liveEnvelope("subscription.activated", "evt_live_e5", { orderId: "ord_waffo_live_1", currency: "USD" });
  wrongMode.mode = "test";
  assert.equal((await (await handleApi(liveReq(wrongMode), liveEnv({ DB: db }))).json()).ignored, "wrong_mode");
  assert.equal((await (await handleApi(liveReq(liveEnvelope("", "evt_live_e6", {})), liveEnv({ DB: db }))).json()).ignored, "bad_envelope");
  assert.equal((await (await handleApi(liveReq(liveEnvelope("subscription.activated", "  ", { orderId: "ord_waffo_live_1", currency: "USD" })), liveEnv({ DB: db }))).json()).ignored, "bad_envelope");
  assert.equal(JSON.stringify([await countOf(db, "webhook_events"), await countOf(db, "payment_ledger"), await countOf(db, "shipsite_events")]), before);
  ok("LIVE: mode≠live and missing eventType/eventId → wrong_mode / bad_envelope, nothing written");
}

// P4. Unsigned and wrong-key deliveries → 401 before any read/write.
{
  const db = prodD1();
  const before = await liveSnap(db);
  const unsigned = new Request("https://scanpdfonline.example.com/api/pay/webhook", {
    method: "POST",
    body: JSON.stringify(liveEnvelope("subscription.activated", "evt_live_e7", { orderId: "ord_waffo_live_1", currency: "USD" })),
    headers: { "content-type": "application/json" },
  });
  const a = await handleApi(unsigned, liveEnv({ DB: db }));
  assert.equal(a.status, 401);
  assert.deepEqual(await a.json(), { error: "invalid_signature" });
  const b = await handleApi(
    liveReq(liveEnvelope("subscription.activated", "evt_live_e8", { orderId: "ord_waffo_live_1", currency: "USD" }), liveOther),
    liveEnv({ DB: db })
  );
  assert.equal(b.status, 401);
  assert.deepEqual(await b.json(), { error: "invalid_signature" });
  assert.equal(await liveSnap(db), before);
  ok("LIVE: unsigned and wrong-key deliveries → 401 invalid_signature before any read/write");
}

// P5. payment_succeeded may arrive before activated: charge recorded only,
// then activated grants for the bound user + order + period.
{
  const db = prodD1();
  const pay = liveEnvelope("subscription.payment_succeeded", "evt_live_pay_1", {
    orderId: "ord_waffo_live_1",
    productId: LIVE_PRODUCT_ID,
    chargedAmount: "3.99",
    currency: "USD",
    subscription: { currentPeriodEnd: "2030-01-31T00:00:00Z" },
  });
  const b1 = await (await handleApi(liveReq(pay), liveEnv({ PUBLIC_SALES_ALLOWED: "true", DB: db }))).json();
  assert.equal(b1.recorded, true);
  assert.equal(b1.dedup, false);
  assert.equal(b1.orderMatched, true);
  assert.equal(b1.orderStatus, "paid");
  assert.equal(b1.plan, "pro");
  const ledger = await db
    .prepare("SELECT amount_usd, currency, plan FROM payment_ledger WHERE event_id = 'evt_live_pay_1' AND order_id = 'ord_waffo_live_1'")
    .first();
  assert.equal(ledger.amount_usd, 3.99);
  assert.equal(await liveUser(db, "u_buyer"), "free"); // accounting only: no entitlement
  const ord = await liveOrder(db, "ord_live_1");
  assert.equal(ord.status, "paid");
  assert.equal(ord.period_end, "2030-01-31T00:00:00Z"); // never re-extends
  const act = liveEnvelope("subscription.activated", "evt_live_act_1", {
    orderId: "ord_waffo_live_1",
    productId: LIVE_PRODUCT_ID,
    currency: "USD",
    ...identity,
    subscription: { currentPeriodEnd: "2030-02-28T00:00:00Z" },
  });
  const b2 = await (await handleApi(liveReq(act), liveEnv({ PUBLIC_SALES_ALLOWED: "true", DB: db }))).json();
  assert.equal(b2.ok, true);
  assert.equal(b2.plan, "pro");
  assert.equal(b2.periodEnd, "2030-02-28T00:00:00Z");
  assert.equal(b2.tier, "pro");
  assert.equal(await liveUser(db, "u_buyer"), "pro");
  const ord2 = await liveOrder(db, "ord_live_1");
  assert.equal(ord2.status, "active");
  assert.equal(ord2.period_end, "2030-02-28T00:00:00Z");
  ok("LIVE: payment_succeeded before activated → charge recorded (chargedAmount 3.99), then activated grants bound user+order+period");
}

// P6. Replay of the same charge → dedup, no second ledger row or funnel event.
{
  const db = prodD1();
  const pay = liveEnvelope("subscription.payment_succeeded", "evt_live_pay_2", {
    orderId: "ord_waffo_live_1",
    chargedAmount: "3.99",
    currency: "USD",
  });
  await handleApi(liveReq(pay), liveEnv({ DB: db }));
  const b = await (await handleApi(liveReq(pay), liveEnv({ DB: db }))).json();
  assert.equal(b.recorded, false);
  assert.equal(b.dedup, true);
  assert.equal(b.orderMatched, true);
  assert.equal(await countOf(db, "payment_ledger"), 1);
  assert.equal(await countWhere(db, "shipsite_events", "name = 'payment'"), 1);
  ok("LIVE: charge replay → dedup, ledger and funnel unchanged");
}

// P7. Processing failure → no ledger row, no swallowed dedup marker; the
// Waffo retry records it; the third delivery dedups.
{
  const db = prodD1({ failOnce: /INSERT OR IGNORE INTO payment_ledger/ });
  const pay = liveEnvelope("subscription.payment_succeeded", "evt_live_pay_3", {
    orderId: "ord_waffo_live_1",
    chargedAmount: "3.99",
    currency: "USD",
  });
  const a = await handleApi(liveReq(pay), liveEnv({ DB: db }));
  assert.equal(a.status, 500); // surfaced, not swallowed
  assert.equal(await countOf(db, "payment_ledger"), 0);
  const b = await (await handleApi(liveReq(pay), liveEnv({ DB: db }))).json();
  assert.equal(b.recorded, true);
  assert.equal(await countOf(db, "payment_ledger"), 1);
  const c = await (await handleApi(liveReq(pay), liveEnv({ DB: db }))).json();
  assert.equal(c.dedup, true);
  ok("LIVE: charge failure → 500 with nothing written; retry records; third delivery dedups");
}

// P8. Canceling is an independent status: Pro and the current period kept.
{
  const db = prodD1();
  await db.prepare("UPDATE pay_orders SET status = 'active', amount_usd = 3.99 WHERE id = 'ord_live_1'").run();
  await db.prepare("UPDATE users SET tier = 'pro' WHERE id = 'u_buyer'").run();
  const cancel = liveEnvelope("subscription.canceling", "evt_live_can_1", {
    orderId: "ord_waffo_live_1",
    orderStatus: "canceling",
    currency: "USD",
    ...identity,
    subscription: { currentPeriodEnd: "2030-01-31T00:00:00Z" },
  });
  const b = await (await handleApi(liveReq(cancel), liveEnv({ DB: db }))).json();
  assert.equal(b.ok, true);
  assert.equal(b.orderStatus, "canceling");
  assert.equal(b.periodEnd, "2030-01-31T00:00:00Z");
  assert.equal(b.tier, "pro");
  const ord = await liveOrder(db, "ord_live_1");
  assert.equal(ord.status, "canceling");
  assert.equal(ord.period_end, "2030-01-31T00:00:00Z");
  assert.equal(await liveUser(db, "u_buyer"), "pro");
  ok("LIVE: canceling → independent status, tier pro and period_end kept to currentPeriodEnd");
}

// P9. past_due only for genuine arrears; recovered → active.
{
  const db = prodD1();
  await db.prepare("UPDATE pay_orders SET status = 'active', amount_usd = 3.99 WHERE id = 'ord_live_1'").run();
  await db.prepare("UPDATE users SET tier = 'pro' WHERE id = 'u_buyer'").run();
  const mis = liveEnvelope("subscription.canceling", "evt_live_can_2", {
    orderId: "ord_waffo_live_1",
    orderStatus: "past_due",
    currency: "USD",
    ...identity,
    subscription: { currentPeriodEnd: "2030-01-31T00:00:00Z" },
  });
  assert.equal((await (await handleApi(liveReq(mis), liveEnv({ DB: db }))).json()).ignored, "order_status_mismatch");
  assert.equal((await liveOrder(db, "ord_live_1")).status, "active");
  const arrears = liveEnvelope("subscription.past_due", "evt_live_pd_1", {
    orderId: "ord_waffo_live_1",
    orderStatus: "past_due",
    currency: "USD",
    ...identity,
    subscription: { currentPeriodEnd: "2030-01-31T00:00:00Z" },
  });
  assert.equal((await (await handleApi(liveReq(arrears), liveEnv({ DB: db }))).json()).orderStatus, "past_due");
  assert.equal((await liveOrder(db, "ord_live_1")).status, "past_due");
  assert.equal(await liveUser(db, "u_buyer"), "pro"); // arrears alone never drops the tier
  const rec = liveEnvelope("subscription.recovered", "evt_live_rec_1", {
    orderId: "ord_waffo_live_1",
    currency: "USD",
    ...identity,
    subscription: { currentPeriodEnd: "2030-01-31T00:00:00Z" },
  });
  const br = await (await handleApi(liveReq(rec), liveEnv({ DB: db }))).json();
  assert.equal(br.orderStatus, "active");
  assert.equal(br.tier, "pro");
  assert.equal((await liveOrder(db, "ord_live_1")).status, "active");
  ok("LIVE: past_due only for genuine arrears (orderStatus must agree); canceling never mislabeled; recovered → active + pro");
}

// P10. Out-of-order events never overwrite a newer state and never change
// entitlements across orders.
{
  const db = prodD1();
  await db.prepare("UPDATE pay_orders SET status = 'active', amount_usd = 3.99 WHERE id = 'ord_live_1'").run();
  await db.prepare("UPDATE users SET tier = 'pro' WHERE id = 'u_buyer'").run();
  const term = liveEnvelope("subscription.canceled", "evt_live_cxl_1", { orderId: "ord_waffo_live_1", currency: "USD", ...identity });
  assert.equal((await (await handleApi(liveReq(term), liveEnv({ DB: db }))).json()).orderStatus, "canceled");
  assert.equal(await liveUser(db, "u_buyer"), "free");
  const late = liveEnvelope("subscription.activated", "evt_live_late_1", {
    orderId: "ord_waffo_live_1",
    productId: LIVE_PRODUCT_ID,
    currency: "USD",
    ...identity,
    subscription: { currentPeriodEnd: "2030-03-31T00:00:00Z" },
  });
  const bl = await (await handleApi(liveReq(late), liveEnv({ PUBLIC_SALES_ALLOWED: "true", DB: db }))).json();
  assert.equal(bl.ignored, "order_terminal");
  assert.equal((await liveOrder(db, "ord_live_1")).status, "canceled");
  assert.equal(await liveUser(db, "u_buyer"), "free");
  const cross = liveEnvelope("subscription.activated", "evt_live_cross_1", {
    orderId: "ord_waffo_live_2",
    productId: LIVE_PRODUCT_ID,
    currency: "USD",
    ...identity,
    subscription: { currentPeriodEnd: "2030-03-31T00:00:00Z" },
  });
  // Trusted-order semantics (orq_rtzghdqijr): the grant goes to the user the
  // matched order belongs to; an email in merchantProvidedBuyerIdentity is
  // never authorization, so the cross event never moves entitlements to the
  // email's account.
  const crossResp = await (await handleApi(liveReq(cross), liveEnv({ PUBLIC_SALES_ALLOWED: "true", DB: db }))).json();
  assert.equal(crossResp.ok, true);
  assert.equal(crossResp.plan, "pro");
  assert.equal(crossResp.periodEnd, "2030-03-31T00:00:00Z");
  assert.equal(await liveUser(db, "u_buyer"), "free"); // the email identity never grants
  assert.equal(await liveUser(db, "u_other"), "pro"); // the order's own bound user is granted
  assert.equal((await liveOrder(db, "ord_live_2")).status, "active");
  assert.equal((await liveOrder(db, "ord_live_2")).period_end, "2030-03-31T00:00:00Z");
  // A verifiable identity id that names a DIFFERENT account than the order's
  // bound user is refused outright when the order's own user does not
  // resolve — entitlements never cross accounts.
  const orphan = liveEnvelope("subscription.activated", "evt_live_orphan_1", {
    orderId: "ord_waffo_live_3",
    productId: LIVE_PRODUCT_ID,
    currency: "USD",
    merchantProvidedBuyerIdentity: "u_buyer",
    subscription: { currentPeriodEnd: "2030-04-30T00:00:00Z" },
  });
  const orphanResp = await (await handleApi(liveReq(orphan), liveEnv({ PUBLIC_SALES_ALLOWED: "true", DB: db }))).json();
  assert.equal(orphanResp.ignored, "user_order_mismatch");
  assert.equal(await liveUser(db, "u_buyer"), "free");
  assert.equal((await liveOrder(db, "ord_live_3")).status, "pending"); // untouched
  ok("LIVE: out-of-order activated never overwrites a terminal state; entitlements never move across orders");
}

// P11. Sales switch forced off → no entitlement grant, no LIVE checkout session.
{
  const db = prodD1();
  const env = liveEnv({ PUBLIC_SALES_ALLOWED: "false", DB: db });
  const act = liveEnvelope("subscription.activated", "evt_live_salesoff_1", {
    orderId: "ord_waffo_live_1",
    productId: LIVE_PRODUCT_ID,
    currency: "USD",
    ...identity,
    subscription: { currentPeriodEnd: "2030-02-28T00:00:00Z" },
  });
  assert.equal((await (await handleApi(liveReq(act), env)).json()).ignored, "sales_disabled");
  // accounting for an already-made charge still happens (never a grant)
  const charge = liveEnvelope("subscription.payment_succeeded", "evt_live_salesoff_2", {
    orderId: "ord_waffo_live_1",
    chargedAmount: "3.99",
    currency: "USD",
  });
  assert.equal((await (await handleApi(liveReq(charge), env)).json()).recorded, true);
  assert.equal(await liveUser(db, "u_buyer"), "free");
  const co = await handleApi(new Request("https://scanpdfonline.example.com/api/pay/checkout?plan=pro", { method: "GET" }), env);
  assert.equal(co.status, 403);
  assert.deepEqual(await co.json(), { error: "sales_paused" });
  ok("LIVE: PUBLIC_SALES_ALLOWED=false blocks grants (sales_disabled) and refuses LIVE checkout session creation (403 sales_paused)");
}

console.log(`\n${passed} contract tests passed (test_-table isolation enforced by query trap; LIVE path verified through the real Waffo verify).`);
