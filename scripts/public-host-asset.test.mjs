// Synthetic-request tests for publicHostRedirect + retainedStyle (worker.mjs).
// Run: node scripts/public-host-asset.test.mjs
// No network, no sign-in, no payment: everything below uses mock env/ASSETS/cache.
import assert from "node:assert/strict";

const worker = await import("../worker.mjs");
const { publicHostRedirect, retainedStyle } = worker;

const PROD = { SHIPSITE_ENVIRONMENT: "production", NEXT_PUBLIC_SITE_URL: "https://example.com" };
const PREVIEW = { SHIPSITE_ENVIRONMENT: "preview", NEXT_PUBLIC_SITE_URL: "https://preview.example.dev" };
const req = (url, init = {}) => new Request(url, init);

let n = 0;
const ok = (name) => console.log(`ok ${++n} ${name}`);

// ---------- publicHostRedirect ----------
// 1) production, www twin of canonical apex, static page path -> redirect
let r = publicHostRedirect(req("https://www.example.com/pricing/"), PROD);
assert.equal(r, "https://example.com/pricing/");
ok("www -> apex on production static page");

// 2) apex twin of canonical www
const WWWCANON = { ...PROD, NEXT_PUBLIC_SITE_URL: "https://www.example.com" };
r = publicHostRedirect(req("https://example.com/pricing/"), WWWCANON);
assert.equal(r, "https://www.example.com/pricing/");
ok("apex -> www when canonical is www");

// 3) plain files handled by the static path (robots/sitemap)
assert.equal(publicHostRedirect(req("https://www.example.com/robots.txt"), PROD), "https://example.com/robots.txt");
assert.equal(publicHostRedirect(req("https://www.example.com/sitemap.xml"), PROD), "https://example.com/sitemap.xml");
ok("robots.txt and sitemap.xml redirect on twin host");

// 4) canonical host itself: never redirected
assert.equal(publicHostRedirect(req("https://example.com/pricing/"), PROD), null);
ok("canonical host never redirects");

// 5) API / payment / auth / admin never redirect
for (const p of ["/api/pay/checkout?plan=pro", "/api/auth/google", "/api/pay/webhook", "/checkout/", "/login", "/sign-in/", "/account/", "/admin/"]) {
  assert.equal(publicHostRedirect(req(`https://www.example.com${p}`), PROD), null, p);
}
ok("api/payment/auth/checkout/admin never redirect");

// 6) sensitive query params never redirect
assert.equal(publicHostRedirect(req("https://www.example.com/pricing/?code=abc"), PROD), null);
assert.equal(publicHostRedirect(req("https://www.example.com/pricing/?session_id=cs_1"), PROD), null);
assert.equal(publicHostRedirect(req("https://www.example.com/pricing/?state=x&token=y"), PROD), null);
ok("code/token/state/session_id query never redirects");

// 7) non-production (preview, unset) never redirects
assert.equal(publicHostRedirect(req("https://www.example.com/pricing/"), PREVIEW), null);
assert.equal(publicHostRedirect(req("https://www.example.com/pricing/"), { NEXT_PUBLIC_SITE_URL: "https://example.com" }), null);
ok("preview and unset environment never redirect");

// 8) workers.dev / pages.dev canonical hosts are skipped (no self-loop)
assert.equal(publicHostRedirect(req("https://www.site.workers.dev/pricing/"), { SHIPSITE_ENVIRONMENT: "production", NEXT_PUBLIC_SITE_URL: "https://site.workers.dev" }), null);
ok("workers.dev canonical host skipped");

// 9) non-https, ports, other methods, non-twin hosts never redirect
assert.equal(publicHostRedirect(req("http://www.example.com/pricing/"), PROD), null);
assert.equal(publicHostRedirect(req("https://www.example.com:8443/pricing/"), PROD), null);
assert.equal(publicHostRedirect(req("https://unrelated.example.com/pricing/"), PROD), null);
assert.equal(publicHostRedirect(req("https://www.example.com/pricing/", { method: "POST" }), PROD), null);
assert.equal(publicHostRedirect(req("https://www.example.com/scan-guides/document-scanner/"), PROD), "https://example.com/scan-guides/document-scanner/");
ok("http, ports, unrelated hosts, POST and deep paths never redirect");

// ---------- retainedStyle ----------
const CSS_PATH = "/_next/static/css/abcd1234.css";
class MockCache {
  constructor() { this.map = new Map(); }
  async match(k) { return this.map.get(k) ?? undefined; }
  async put(k, v) { this.map.set(k, v); }
}
const cssResponse = (status = 200) => new Response("body{color:blue}", { status, headers: { "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=60", "X-Marker": "assets" } });
const waitUntil = [];
const ctx = { waitUntil: (p) => waitUntil.push(p) };

// 10) production 200 css asset: cached via waitUntil, original returned untouched
let cache = new MockCache();
globalThis.caches = { default: cache };
let env = { ...PROD };
let res = await retainedStyle(req(`https://example.com${CSS_PATH}`), cssResponse(), env, ctx);
assert.equal(res.status, 200);
assert.equal(res.headers.get("X-Marker"), "assets");
assert.equal(waitUntil.length, 1);
await waitUntil[0];
let cached = await cache.match(`https://example.com${CSS_PATH}`);
assert.equal(cached.status, 200);
assert.equal(cached.headers.get("X-Shipsite-Style"), "1");
assert.match(cached.headers.get("Content-Type"), /^text\/css/i);
ok("production 200 hashed css cached via ctx.waitUntil, original returned");

// 11) production 404 with an exact cached copy: restored
res = await retainedStyle(req(`https://example.com${CSS_PATH}`), new Response("gone", { status: 404 }), env, ctx);
assert.equal(res.status, 200);
assert.equal(res.headers.get("X-Shipsite-Style"), "1");
assert.equal(await res.text(), "body{color:blue}");
ok("production 404 restores exact cached public hashed css");

// 12) 404 with no cached copy: passes through
cache = new MockCache();
globalThis.caches = { default: cache };
res = await retainedStyle(req(`https://example.com${CSS_PATH}`), new Response("gone", { status: 404 }), env, ctx);
assert.equal(res.status, 404);
ok("404 without cached copy passes through");

// 13) cached copy that is not a 200 css: never restored
await cache.put(`https://example.com${CSS_PATH}`, new Response("stale", { status: 302, headers: { "Content-Type": "text/css" } }));
res = await retainedStyle(req(`https://example.com${CSS_PATH}`), new Response("gone", { status: 404 }), env, ctx);
assert.equal(res.status, 404);
ok("non-200 cached copy never restored");

// 14) preview environment: no caching, no restore
cache = new MockCache();
globalThis.caches = { default: cache };
env = { ...PREVIEW };
const p404 = new Response("gone", { status: 404 });
res = await retainedStyle(req(`https://preview.example.dev${CSS_PATH}`), p404, env, ctx);
assert.equal(res.status, 404);
assert.equal(res, p404);
await retainedStyle(req(`https://preview.example.dev${CSS_PATH}`), cssResponse(), env, ctx);
assert.equal(cache.map.size, 0);
ok("preview never caches or restores");

// 15) guards: search, Range, Authorization, non-GET, wrong paths
cache = new MockCache();
globalThis.caches = { default: cache };
env = { ...PROD };
for (const bad of [
  req(`https://example.com${CSS_PATH}?v=2`),
  req(`https://example.com${CSS_PATH}`, { headers: { Range: "bytes=0-1" } }),
  req(`https://example.com${CSS_PATH}`, { headers: { Authorization: "Bearer x" } }),
  req(`https://example.com${CSS_PATH}`, { method: "HEAD" }),
  req("https://example.com/_next/static/chunks/main.abcd1234.js"),
  req("https://example.com/secret/abcd1234.style.css"),
]) {
  const fresh = cssResponse();
  const out = await retainedStyle(bad, fresh, env, ctx);
  assert.equal(out, fresh, bad.url);
}
assert.equal(cache.map.size, 0);
ok("search/Range/Authorization/HEAD/non-css paths never cached or restored");

// 16) cache unavailable: delivery never blocked
const savedCaches = globalThis.caches;
delete globalThis.caches;
const fresh = cssResponse();
res = await retainedStyle(req(`https://example.com${CSS_PATH}`), fresh, env, ctx);
assert.equal(res, fresh);
globalThis.caches = savedCaches;
ok("missing Cache API never blocks asset delivery");

// ---------- full fetch() integration with mock ASSETS ----------
function assetsStub(handler) { return { fetch: (r) => handler(r) }; }
const HTML = (body) => new Response(body, { headers: { "Content-Type": "text/html; charset=utf-8" } });
env = {
  ...PROD,
  ASSETS: assetsStub(async (r) => {
    const u = new URL(r.url);
    if (u.pathname === "/pricing/") return HTML("<h1>pricing</h1>");
    return new Response("404 page", { status: 404, headers: { "Content-Type": "text/html" } });
  }),
};
globalThis.caches = { default: new MockCache() };

// 17) preview fetch: static page 200, no host redirect (preview noindex is
// carried by the preview build's robots meta, so no X-Robots-Tag is asserted)
env = { ...env, SHIPSITE_ENVIRONMENT: "preview", NEXT_PUBLIC_SITE_URL: "https://preview.example.dev" };
let out = await worker.default.fetch(req("https://preview.example.dev/pricing/"), env, ctx);
assert.equal(out.status, 200);
assert.equal(out.headers.get("Location"), null);
assert.equal(await out.text(), "<h1>pricing</h1>");
ok("preview fetch serves static page with no redirect");

// 18) production fetch on unrelated host: no redirect, asset headers kept
env = { ...env, SHIPSITE_ENVIRONMENT: "production", NEXT_PUBLIC_SITE_URL: "https://example.com" };
out = await worker.default.fetch(req("https://unrelated.example.com/pricing/"), env, ctx);
assert.equal(out.status, 200);
assert.match(out.headers.get("Strict-Transport-Security") ?? "", /includeSubDomains/);
assert.equal(out.headers.get("X-Content-Type-Options"), "nosniff");
ok("unrelated host serves normally, security headers kept");

// 19) API route inside fetch: never host-redirected, answered by the api branch
// (a 404 from the handler with an empty DB is fine; what matters is that the
// request never reached ASSETS and never got a 301)
env = { ...env, ASSETS: assetsStub(async () => HTML("<h1>never</h1>")), DB: {} };
out = await worker.default.fetch(req("https://www.example.com/api/pay/status"), env, ctx);
assert.notEqual(out.status, 301);
assert.equal(out.headers.get("Location"), null);
assert.notEqual(await out.text(), "<h1>never</h1>");
ok("api route reaches its handler, never host-redirected");

// 20) production hashed css 404 through fetch(): headers applied to restored copy
cache = new MockCache();
globalThis.caches = { default: cache };
const copy = new Response("body{color:red}", { headers: { "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=31536000, immutable", "X-Shipsite-Style": "1" } });
await cache.put(`https://example.com${CSS_PATH}`, copy);
out = await worker.default.fetch(req(`https://example.com${CSS_PATH}`), { ...env, ASSETS: assetsStub(async () => new Response("gone", { status: 404 })) }, ctx);
assert.equal(out.status, 200);
assert.equal(await out.text(), "body{color:red}");
assert.equal(out.headers.get("X-Content-Type-Options"), "nosniff");
assert.match(out.headers.get("Cache-Control") ?? "", /immutable/);
ok("restored css through fetch() keeps security headers and immutable cache");

console.log(`\nall ${n} synthetic checks passed`);
