// Offline checkout contract test — no network, no credentials, no charges.
//   node scripts/offline-checkout-test.mjs
// Reads the approved pricing contract from .shipsite/plan/offline-checkout.json
// (read-only, never shipped). The payment provider is a captured mock; hosted
// checkout is NOT exercised and nothing here proves a real charge. Empty or
// missing plans in the contract run the rejection tests only.
import { readFileSync } from "node:fs";
import { buildCheckoutRequest, environmentFor, resolvePlan, selectProduct } from "../backend/plans.mjs";

let failures = 0;
let passed = 0;
const ok = (name, cond) => {
  if (cond) {
    passed++;
    console.log(`  ok  ${name}`);
  } else {
    failures++;
    console.error(`FAIL  ${name}`);
  }
};

const CONTRACT = ".shipsite/plan/offline-checkout.json";
let plans = [];
let contractLoaded = false;
try {
  const raw = JSON.parse(readFileSync(new URL(`../${CONTRACT}`, import.meta.url), "utf8"));
  if (Array.isArray(raw.plans)) {
    plans = raw.plans;
    contractLoaded = true;
  }
} catch {
  console.error("note: contract missing or unreadable — rejection tests only");
}

// ---- mapping: each contract plan must map exactly onto the catalog ----
if (contractLoaded && plans.length > 0) {
  for (const entry of plans) {
    const spec = resolvePlan(entry.planId);
    ok(`plan ${entry.planId} exists in the catalog`, !!spec);
    if (!spec) continue;
    ok(`plan ${entry.planId} interval ${entry.interval} (catalog ${spec.interval})`, spec.interval === entry.interval);
    ok(`plan ${entry.planId} price $${entry.amountUsd} (catalog $${spec.amountUsd})`, Math.abs(spec.amountUsd - entry.amountUsd) < 1e-9);
  }
} else {
  console.log("  --  empty or missing plans: mapping tests skipped, rejection tests only");
}

// ---- mode + plan product selection (mirrors pay_products SQL) ----
const catalog = [
  { plan: "pro", mode: "test", product_id: "PROD_test_pro", store_id: "STORE_test" },
  { plan: "pro", mode: "prod", product_id: "PROD_live_pro", store_id: "STORE_live" },
  { plan: "pro-annual", mode: "test", product_id: "PROD_test_pro_year", store_id: "STORE_test" },
  { plan: "pro-annual", mode: "prod", product_id: "PROD_live_pro_year", store_id: "STORE_live" },
];
ok("pro/test picks the test-store product", selectProduct(catalog, "pro", "test")?.product_id === "PROD_test_pro");
ok("pro/prod picks the live-store product", selectProduct(catalog, "pro", "prod")?.product_id === "PROD_live_pro");
ok("pro-annual/prod picks the yearly live product", selectProduct(catalog, "pro-annual", "prod")?.product_id === "PROD_live_pro_year");
ok("mode isolation: a test-only catalog never yields a prod product", selectProduct(catalog.filter((r) => r.mode === "test"), "pro", "prod") === null);
ok("unknown plan selects no product", selectProduct(catalog, "pro-max", "prod") === null);

// ---- environment mapping: PAYMENT_MODE → SDK environment, no cross-fallback ----
ok("PAYMENT_MODE prod → prod", environmentFor({ PAYMENT_MODE: "prod" }) === "prod");
ok("PAYMENT_MODE live → prod", environmentFor({ PAYMENT_MODE: "live" }) === "prod");
ok("PAYMENT_MODE production → prod", environmentFor({ PAYMENT_MODE: "production" }) === "prod");
ok("PAYMENT_MODE test → test", environmentFor({ PAYMENT_MODE: "test" }) === "test");
ok("missing PAYMENT_MODE → test (safe default)", environmentFor({}) === "test");

// ---- rejection tests (run even with no contract plans) ----
ok("unknown plan rejected", resolvePlan("pro-max") === null);
ok("empty plan id rejected", resolvePlan("") === null);
ok("wrong interval rejected (the month plan is not a year plan)", resolvePlan("pro")?.interval !== "year");
if (contractLoaded) {
  // A contract entry that names an existing plan with the wrong period must
  // not match the catalog (wrong_interval), and one without a price can
  // never build a chargeable request (missing_price).
  const wrongInterval = plans.find((p) => p.planId === "pro" && p.interval !== "month");
  if (wrongInterval) {
    const spec = resolvePlan(wrongInterval.planId);
    ok(`wrong_interval rejected (${wrongInterval.planId} as ${wrongInterval.interval})`, spec.interval !== wrongInterval.interval);
  } else {
    ok("wrong_interval rejected (synthetic: pro as year)", resolvePlan("pro").interval !== "year");
  }
  const missingPrice = plans.find((p) => p.amountUsd === undefined || p.amountUsd === null);
  ok(
    "missing_price rejected (a spec without a price builds no request)",
    buildCheckoutRequest(missingPrice ?? { planId: "pro", interval: "month" }, { product_id: "PROD_x" }, {}) === null,
  );
} else {
  ok("missing_price rejected (a spec without a price builds no request)", buildCheckoutRequest({ planId: "pro", interval: "month" }, { product_id: "PROD_x" }, {}) === null);
}

// ---- mock provider: capture the exact request each checkout would send ----
// No network: the provider's create() only records the call.
const mockProvider = () => {
  const calls = [];
  return {
    calls,
    async create(request) {
      calls.push(request);
      return { sessionId: "cs_mock_offline", checkoutUrl: "https://checkout.mock/offline" };
    },
  };
};
if (contractLoaded && plans.length > 0) {
  for (const entry of plans) {
    for (const mode of ["test", "prod"]) {
      const product = selectProduct(catalog, entry.planId, mode);
      if (!product) {
        failures++;
        console.error(`FAIL  no ${mode} product for ${entry.planId}`);
        continue;
      }
      const provider = mockProvider();
      const request = buildCheckoutRequest(resolvePlan(entry.planId), product, {
        origin: "https://scan.example",
        projectId: "prj_offline_test",
        buyerIdentity: "usr_offline",
        metadata: { shipsite_moment: "result" },
      });
      await provider.create(request);
      const call = provider.calls[0];
      ok(`${entry.planId}/${mode} request built and captured`, !!call);
      ok(`${entry.planId}/${mode} charges product ${product.product_id}`, call?.productId === product.product_id);
      ok(
        `${entry.planId}/${mode} has NO priceSnapshot (store price/tax read from the trusted productId) and charges USD`,
        !("priceSnapshot" in call) && call?.currency === "USD",
      );
      ok(
        `${entry.planId}/${mode} binds tier ${entry.planId} to this project`,
        call?.metadata?.shipsite_tier_id === entry.planId && call.metadata.shipsite_project_id === "prj_offline_test",
      );
      ok(
        `${entry.planId}/${mode} metadata carries only non-empty legal fields`,
        Object.values(call?.metadata ?? {}).every((v) => typeof v === "string" && v.trim() !== ""),
      );
      ok(`${entry.planId}/${mode} success URL returns to this site`, call?.successUrl === "https://scan.example/api/pay/return");
    }
  }
}

console.log(`\n${passed} passed, ${failures} failed`);
console.log("scope: offline harness with a captured mock provider — hosted checkout was NOT exercised, no credentials read, no charges made");
process.exit(failures === 0 ? 0 : 1);
