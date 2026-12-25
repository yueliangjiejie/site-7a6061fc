// Offline contract tests for the preview-only TEST billing entry page
// (/api/test-billing and its google/start | google/callback | checkout |
// logout routes, owner request orq_r7itovmbht).
//
// Run: node --import ./scripts/waffo-mock-loader.mjs scripts/test-billing.test.mjs
// The loader keeps the REAL @waffo/pancake-ts SDK and stubs ONLY its HTTP
// transport, so the captured checkout call still goes through the real SDK
// validation — no network, no real order, no charge.
//
// The D1 below is a trap: ANY unprefixed production table (users, sessions,
// pay_orders, …) touched by these routes throws, so test_-table isolation is
// proven per statement, not asserted at the end.

import { register } from "node:module";

let Database;
try {
  Database = (await import("better-sqlite3")).default;
} catch {
  console.error("better-sqlite3 not available (dev dependency)");
  process.exit(2);
}

register("./waffo-mock-loader.mjs", import.meta.url);
const { handleApi, grantTestEvent, ensureTestTables } = await import("../backend/api.mjs");
// Under the loader hook this is the patched real SDK (real validation,
// stubbed transport) — used by the 6b regression below.
const { WaffoPancake } = await import("@waffo/pancake-ts");
const { buildCheckoutRequest, resolvePlan } = await import("../backend/plans.mjs");

const PROD_TABLES =
  /\b(users|sessions|pay_orders|pay_products|payment_ledger|contact_messages|events|webhook_events)\b/;

const TEST_STORE_ID = "STO_2Tfc9ulmYlKOBIvtScEx4Q";
const PRO_MONTHLY = "PROD_46meM1ERykLJdNbMVz8EL7";

function fakeD1() {
  const s = new Database(":memory:");
  const exec = (stmt, args, method) => {
    if (method === "run") return { meta: { changes: stmt.run(...args).changes } };
    if (method === "first") return stmt.get(...args) ?? null;
    // Real D1 `.all()` returns the envelope { success, meta, results }, never
    // a bare array — the fake must match the official interface or every test
    // here hides the exact class of bug this suite exists to catch (1101).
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

const db = fakeD1();
await ensureTestTables(db);
await db
  .prepare(
    "INSERT INTO test_users (id, google_sub, email, tier, created_at) VALUES ('tusr_1','sub_test_1','tester@example.com','free','2026-01-01T00:00:00Z')",
  )
  .run();
await db
  .prepare(
    "INSERT INTO test_sessions (id, user_id, expires_at, created_at) VALUES ('sid_1','tusr_1','2030-01-01T00:00:00Z','2026-01-01T00:00:00Z')",
  )
  .run();

const ORIGIN = "https://scanpdfonline-preview.example.workers.dev";
// A throwaway RSA key generated offline (never a credential, never shipped):
// the REAL SDK's HttpClient parses the private key and signs the stubbed
// transport calls with it, so the placeholder PEM is no longer accepted at
// construction.
const TEST_RSA_PRIVATE_KEY = (
  await import("node:crypto")
).generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
}).privateKey;
const req = (path, { method = "GET", body, headers = {}, env } = {}) =>
  new Request(`${ORIGIN}${path}`, {
    method,
    body,
    headers,
  });
const json = (o) => JSON.stringify(o);
const cookie = (name, value) => ({ cookie: `${name}=${value}` });

const baseEnv = () => ({
  DB: db,
  PAYMENT_MODE: "test",
  // Valid Waffo short id (MER_ + exactly 22 chars): the REAL SDK constructor
  // validates it now that the loader keeps the real module.
  PAYMENT_TEST_MERCHANT_ID: "MER_Ab1cd2Ef3Gh4Ij5Kl6Mn7O",
  PAYMENT_MERCHANT_ID: "MER_Ab1cd2Ef3Gh4Ij5Kl6Mn7O",
  PAYMENT_TEST_PRIVATE_KEY: TEST_RSA_PRIVATE_KEY,
  GOOGLE_CLIENT_ID: "test-client-id.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "test-client-secret",
});

let passed = 0;
const ok = (name) => {
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
};
const fail = (name, extra) => {
  console.error(`NOT OK - ${name}${extra ? ` :: ${extra}` : ""}`);
  process.exitCode = 1;
};
const expect = (cond, name, extra) => (cond ? ok(name) : fail(name, extra));

// ── 1. Production never exposes any test-billing route. ─────────────────────
{
  const env = { ...baseEnv(), DB: fakeD1(), PAYMENT_MODE: "prod", SHIPSITE_ENVIRONMENT: "production" };
  const page = await handleApi(req("/api/test-billing"), env);
  const start = await handleApi(req("/api/test-billing/google/start"), env);
  const checkout = await handleApi(
    req("/api/test-billing/checkout?plan=pro", { method: "POST", body: json({}), env }),
    env,
  );
  const all404 = [page, start, checkout].every((r) => r.status === 404);
  const body = page.headers.get("content-type")?.includes("html") ? await page.text() : await page.clone?.text?.().catch?.(() => "");
  expect(all404, "production (PAYMENT_MODE=prod) refuses page, google/start and checkout with 404", `${page.status}/${start.status}/${checkout.status}`);
}

// ── 2. Test mode, anonymous: the page renders, noindex, no buy button. ──────
{
  const r = await handleApi(req("/api/test-billing"), baseEnv());
  const html = await r.text();
  expect(
    r.status === 200 && html.includes("noindex") && html.includes("/api/test-billing/google/start") && !html.includes("/api/test-billing/checkout"),
    "test-mode page 200 + noindex + login link, no checkout control while signed out",
    `status=${r.status}`,
  );
}

// ── 3. google/start redirects to Google with the in-site callback. ─────────
{
  const r = await handleApi(req("/api/test-billing/google/start"), baseEnv());
  const loc = r.headers.get("location") || "";
  const setCookie = r.headers.get("set-cookie") || "";
  expect(
    r.status === 302 &&
      loc.startsWith("https://accounts.google.com") &&
      loc.includes(encodeURIComponent(`${ORIGIN}/api/test-billing/google/callback`)) &&
      setCookie.includes("tb_bp="),
    "google/start 302 → accounts.google.com with callback redirect_uri + tb_bp proof cookie",
    `${r.status} ${loc.slice(0, 80)}`,
  );
}

// ── 4. google/callback refuses a state that is not ours. ────────────────────
{
  const r = await handleApi(
    req("/api/test-billing/google/callback?state=attacker&code=x"),
    baseEnv(),
  );
  expect(r.status === 400, "google/callback with forged state → 400", `status=${r.status}`);
}

// ── 5. Signed-in page shows the test account. ───────────────────────────────
{
  const r = await handleApi(req("/api/test-billing", { headers: cookie("test_session", "sid_1") }), baseEnv());
  const html = await r.text();
  expect(
    r.status === 200 &&
      html.includes("tester@example.com") &&
      html.includes("月付 $3.99（TEST）") &&
      html.includes("/api/test-billing/checkout") &&
      html.includes("暂无订单"),
    "signed-in page with ZERO orders renders 200 with the empty-state row (real-D1 `.results` envelope, no throw)",
    `status=${r.status}`,
  );
}

// ── 6. Monthly button → 200 same-origin interstitial (never a cross-origin
// 302: the site CSP keeps form-action 'self', so the browser blocked the old
// redirect after the POST). The anchor trusts ONLY the checkout URL the real
// SDK just returned (https + pancake.waffo.ai, the host the SDK documents),
// href-escaped, #token fragment preserved; no script, no form, no auto
// redirect, no third-party resource; the token never leaves the href.
{
  const r = await handleApi(
    req("/api/test-billing/checkout?plan=pro", {
      method: "POST",
      headers: { ...cookie("test_session", "sid_1"), "content-type": "application/x-www-form-urlencoded" },
    }),
    baseEnv(),
  );
  const html = await r.text();
  const captured = globalThis.__WAFFO_MOCK_LAST_CREATE;
  const order = await db.prepare("SELECT * FROM test_pay_orders WHERE provider_ref = 'cs_mock_1'").first();
  const HREF = 'href="https://pancake.waffo.ai/store/mock-slug/checkout/cs_mock_1?v=1&amp;src=mock#token=tok_mock_1"';
  const headersOk =
    r.status === 200 &&
    (r.headers.get("content-type") || "").startsWith("text/html") &&
    (r.headers.get("cache-control") || "").includes("no-store") &&
    (r.headers.get("x-robots-tag") || "").includes("noindex") &&
    (r.headers.get("referrer-policy") || "") === "no-referrer" &&
    !r.headers.get("location");
  const htmlOk =
    html.includes(HREF) &&
    html.includes(">Continue to Waffo TEST — $3.99 monthly</a>") &&
    html.includes('content="noindex"') &&
    !html.includes("<script") &&
    !html.includes("<form") &&
    !html.includes("<link") &&
    !html.includes("<img") &&
    !html.toLowerCase().includes("http-equiv") &&
    !html.includes("&src=mock") &&
    (html.match(/tok_mock_1/g) || []).length === 1;
  const okAll =
    headersOk &&
    htmlOk &&
    captured &&
    captured.req.productId === PRO_MONTHLY &&
    captured.req.buyerIdentity === "tusr_1" &&
    !("priceSnapshot" in captured.req) &&
    captured.req.currency === "USD" &&
    captured.req.language === "en" &&
    Object.values(captured.req.metadata ?? {}).every((v) => typeof v === "string" && v.trim() !== "") &&
    captured.req.successUrl === `${ORIGIN}/api/test-billing?returned=1` &&
    captured.req.metadata?.shipsite_tier_id === "pro" &&
    order &&
    order.user_id === "tusr_1" &&
    order.plan === "pro" &&
    Number(order.amount_usd) === 3.99 &&
    order.status === "pending" &&
    !JSON.stringify(order).includes("tok_mock_1");
  expect(
    okAll,
    "checkout → 200 text/html interstitial (no-store/noindex/no-referrer) with an escaped same-host anchor keeping #token; captured req binds PRO_MONTHLY/buyer/successUrl; pending test_pay_orders row without the token",
    JSON.stringify({ status: r.status, order: order && { status: order.status, amt: order.amount_usd } }),
  );
}

// ── 6c. A non-https checkout URL from the provider is rejected on the
// sanitized error path: no raw URL or token echoed, no pending order left. ───
{
  globalThis.__WAFFO_MOCK_CHECKOUT_URL = "http://pancake.waffo.ai/store/mock-slug/checkout/cs_badproto";
  const r = await handleApi(
    req("/api/test-billing/checkout?plan=pro", { method: "POST", headers: cookie("test_session", "sid_1") }),
    baseEnv(),
  );
  const html = await r.text();
  const pending = await db.prepare("SELECT COUNT(*) AS n FROM test_pay_orders WHERE provider_ref = 'cs_badproto'").first();
  const okAll =
    r.status === 200 &&
    html.includes("Waffo TEST 错误类型") &&
    !html.includes("cs_badproto") &&
    !html.includes("tok_mock_1") &&
    !r.headers.get("location") &&
    pending.n === 0;
  globalThis.__WAFFO_MOCK_CHECKOUT_URL = undefined;
  expect(okAll, "non-https checkout URL → sanitized error page, no raw URL/token, no pending order", `status=${r.status} pending=${pending.n}`);
}

// ── 6d. A wrong-host checkout URL is rejected the same way. ─────────────────
{
  globalThis.__WAFFO_MOCK_CHECKOUT_URL = "https://evil.example/checkout/cs_badhost";
  const r = await handleApi(
    req("/api/test-billing/checkout?plan=pro", { method: "POST", headers: cookie("test_session", "sid_1") }),
    baseEnv(),
  );
  const html = await r.text();
  const pending = await db.prepare("SELECT COUNT(*) AS n FROM test_pay_orders WHERE provider_ref = 'cs_badhost'").first();
  const okAll =
    r.status === 200 &&
    html.includes("Waffo TEST 错误类型") &&
    !html.includes("evil.example") &&
    !html.includes("cs_badhost") &&
    !html.includes("tok_mock_1") &&
    !r.headers.get("location") &&
    pending.n === 0;
  globalThis.__WAFFO_MOCK_CHECKOUT_URL = undefined;
  expect(okAll, "wrong-host checkout URL → sanitized error page, no raw URL/token, no pending order", `status=${r.status} pending=${pending.n}`);
}

// ── 6b. Regression: BOTH plans pass the REAL SDK's authenticated create()
// with NO priceSnapshot — Waffo must read the fixed store price and tax
// category from the trusted productId, never from a client snapshot. A
// request built without a projectId carries no empty shipsite_project_id
// metadata key. This create() is the real SDK's (only its transport is
// stubbed), so a missing required field would throw offline instead of
// faking a success.
{
  const PROD_ANNUAL = "PROD_2Y9ggzZMWGKw7H9zZo9dFD";
  const client = new WaffoPancake(globalThis.__WAFFO_MOCK_OPTS);
  const cases = [
    { plan: "pro", product: PRO_MONTHLY },
    { plan: "pro-annual", product: PROD_ANNUAL },
  ];
  for (const c of cases) {
    const spec = resolvePlan(c.plan);
    const built = buildCheckoutRequest(spec, { product_id: c.product }, {
      buyerIdentity: "tusr_1",
      origin: ORIGIN,
      // projectId deliberately omitted: an empty shipsite_project_id key
      // must be absent, never sent as ""
      metadata: { test_entry: "1", shipsite_plan: c.plan },
      language: "en",
    });
    built.successUrl = `${ORIGIN}/api/test-billing?returned=1`;
    let err = null;
    try {
      await client.checkout.authenticated.create(built);
    } catch (e) {
      err = e;
    }
    expect(
      !!built &&
        !err &&
        !("priceSnapshot" in built) &&
        !("taxCategory" in built) &&
        built.currency === "USD" &&
        built.language === "en" &&
        !("shipsite_project_id" in (built.metadata ?? {})) &&
        Object.values(built.metadata ?? {}).every((v) => typeof v === "string" && v.trim() !== "") &&
        built.successUrl === `${ORIGIN}/api/test-billing?returned=1`,
      `real-SDK create passes for ${c.plan} with no priceSnapshot and no empty metadata key`,
      err ? `${err.name} status=${err.status ?? "?"}` : JSON.stringify(Object.keys(built ?? {})),
    );
  }
}

// ── 7. Checkout requires the in-site test session. ──────────────────────────
{
  const r = await handleApi(
    req("/api/test-billing/checkout?plan=pro", { method: "POST" }),
    baseEnv(),
  );
  const loc = r.headers.get("location") || "";
  expect(
    (r.status === 302 || r.status === 401) && loc.includes("/api/test-billing/google/start"),
    "checkout without a test session never starts a checkout (login first)",
    `status=${r.status} loc=${loc}`,
  );
}

// ── 8. Unknown plan is refused. ─────────────────────────────────────────────
{
  const r = await handleApi(
    req("/api/test-billing/checkout?plan=bogus", {
      method: "POST",
      headers: { ...cookie("test_session", "sid_1") },
    }),
    baseEnv(),
  );
  expect(r.status === 400 || r.status === 404, "unknown plan refused (no session/order created)", `status=${r.status}`);
}

// ── 9. Signed webhook: activated grants Pro to the same account. ────────────
{
  const activated = {
    storeId: TEST_STORE_ID,
    mode: "test",
    eventType: "subscription.activated",
    eventId: "evt_tb_activated_1",
    data: {
      storeId: TEST_STORE_ID,
      productId: PRO_MONTHLY,
      orderId: "cs_mock_1",
      checkoutSessionId: "cs_mock_1",
      currency: "USD",
      chargedAmount: "3.99",
      subscription: { currentPeriodEnd: "2027-01-20T00:00:00Z" },
    },
  };
  const grant = await grantTestEvent(db, activated);
  const user = await db.prepare("SELECT tier FROM test_users WHERE id = 'tusr_1'").first();
  const order = await db.prepare("SELECT status, period_end FROM test_pay_orders WHERE provider_ref = 'cs_mock_1'").first();
  const page = await handleApi(req("/api/test-billing", { headers: cookie("test_session", "sid_1") }), baseEnv());
  const html = await page.text();
  expect(
    user?.tier === "pro" && order?.status === "active" && String(order?.period_end || "").startsWith("2027-01-20") && html.includes("2027-01-20"),
    "signed TEST activated → same test user tier=pro, order active, period_end shown on the page",
    JSON.stringify({ grant, user, order, onPage: html.includes("2027-01-20") }),
  );
  expect(
    page.status === 200 && html.includes("已生效") && !html.includes("待支付"),
    "ACTIVE order renders 200 with status 已生效 and no longer shows 待支付",
    `status=${page.status}`,
  );
}

// ── 10. canceling keeps the period and the tier (independent per-order). ────
{
  const canceling = {
    storeId: TEST_STORE_ID,
    mode: "test",
    eventType: "subscription.canceling",
    eventId: "evt_tb_canceling_1",
    data: {
      storeId: TEST_STORE_ID,
      orderId: "cs_mock_1",
      orderStatus: "canceling",
      currentPeriodEnd: "2027-01-20T00:00:00Z",
    },
  };
  await grantTestEvent(db, canceling);
  const user = await db.prepare("SELECT tier FROM test_users WHERE id = 'tusr_1'").first();
  const order = await db.prepare("SELECT status, period_end FROM test_pay_orders WHERE provider_ref = 'cs_mock_1'").first();
  const page = await handleApi(req("/api/test-billing", { headers: cookie("test_session", "sid_1") }), baseEnv());
  const html = await page.text();
  expect(
    user?.tier === "pro" && order?.status === "canceling" && String(order?.period_end || "").startsWith("2027-01-20") && html.includes("已取消续费"),
    "TEST canceling → order canceling, tier stays pro, current period kept, page says renewal canceled",
    JSON.stringify({ user, order }),
  );
  expect(
    page.status === 200 && html.includes("已取消续费（当期保留至到期日）") && html.includes("2027-01-20"),
    "CANCELING order renders 200 with the full canceling status label and the kept period end",
    `status=${page.status}`,
  );
}

// ── 11. The dedicated webhook-test endpoint enforces signature. ─────────────
{
  const env = baseEnv();
  const r = await handleApi(
    req("/api/pay/webhook-test", {
      method: "POST",
      body: JSON.stringify({ storeId: TEST_STORE_ID, mode: "test", eventType: "subscription.activated", eventId: "evt_unsigned", data: {} }),
      headers: { "content-type": "application/json" },
    }),
    env,
  );
  const body = await r.text();
  expect(r.status === 401 && body.includes("invalid_signature"), "unsigned POST /api/pay/webhook-test → 401 invalid_signature", `${r.status} ${body.slice(0, 60)}`);
}

// ── 12. Logout ends only the test session. ──────────────────────────────────
{
  const r = await handleApi(
    req("/api/test-billing/logout", { method: "POST", headers: cookie("test_session", "sid_1") }),
    baseEnv(),
  );
  const sess = await db.prepare("SELECT COUNT(*) AS n FROM test_sessions WHERE id = 'sid_1'").first();
  const page = await handleApi(req("/api/test-billing", { headers: cookie("test_session", "sid_1") }), baseEnv());
  const html = await page.text();
  expect(
    (r.status === 302 || r.status === 303) && sess.n === 0 && html.includes("google/start"),
    "logout deletes the test_sessions row; page back to the signed-out view",
    `status=${r.status} sessions=${sess.n}`,
  );
}

// ── 13. No credentials, tokens or raw checkout URLs in captured traffic. ────
{
  const post = globalThis.__WAFFO_MOCK_LAST_POST;
  const create = globalThis.__WAFFO_MOCK_LAST_CREATE;
  const blob = JSON.stringify([post?.body, create?.req]);
  expect(
    !blob.includes("tok_mock_1") && !blob.includes("PRIVATE KEY") && !blob.includes("tok_evil"),
    "captured SDK transport bodies and built requests carry no token and no private key",
    blob.slice(0, 80),
  );
}

console.log(
  `\n${passed} test-billing entry tests passed (production 404s, test_ isolation trap active on every statement, captured TEST checkout returning a same-origin 200 interstitial with a validated pancake.waffo.ai anchor, signed grant, canceling kept).`,
);
if (process.exitCode) {
  console.error("FAILURES PRESENT");
  process.exit(1);
}
