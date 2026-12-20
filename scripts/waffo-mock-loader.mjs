// Module hook that keeps the REAL @waffo/pancake-ts SDK and stubs ONLY its
// HTTP transport (http.post), so the captured authenticated-checkout call
// still goes through the real SDK's validation (validateCheckoutCommon over
// productId/currency/expiry, the buyerIdentity check, the token + create-
// session calls) — a fake success that skips SDK validation is impossible
// offline. Used only by scripts/test-billing.test.mjs
// (node --import ./scripts/waffo-mock-loader.mjs ...) — no network, no real
// order is ever initiated.
const REAL_URLS = new Set();

export async function resolve(specifier, context, next) {
  if (specifier === "@waffo/pancake-ts") {
    const real = await next(specifier, context);
    REAL_URLS.add(real.url);
    return { url: `waffo-patched:${real.url}`, shortCircuit: true };
  }
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url.startsWith("waffo-patched:")) {
    const realUrl = url.slice("waffo-patched:".length);
    // localUrl is a plain string so the template below stays one literal
    // with no backticks inside the MOCK_SOURCE body.
    const localUrl = JSON.stringify(realUrl);
    const source = `import * as Real from ${localUrl};
const realUrl = ${localUrl};
${MOCK_SOURCE}
export * from ${localUrl};`;
    return { format: "module", source, shortCircuit: true };
  }
  return next(url, context);
}

const MOCK_SOURCE = `
class WaffoPancake extends Real.WaffoPancake {
  constructor(opts) {
    // The real constructor runs (merchantId short-id validation, HttpClient
    // wiring) — only the transport is replaced afterwards.
    super(opts);
    const self = this;
    globalThis.__WAFFO_MOCK_OPTS = opts;
    // Stub ONLY the transport: every request the SDK builds still passes the
    // real validation and the real authenticated create() flow (token call +
    // create-session call), then the mocked envelopes come back.
    this.http.post = async (path, body, options) => {
      globalThis.__WAFFO_MOCK_LAST_POST = {
        path: String(path),
        body: JSON.parse(JSON.stringify(body ?? {})),
      };
      if (String(path).endsWith("/issue-session-token")) {
        return { status: 200, data: { token: "tok_mock_1", expiresAt: "2030-01-01T00:00:00Z" } };
      }
      return {
        status: 200,
        data: { sessionId: "cs_mock_1", checkoutUrl: globalThis.__WAFFO_MOCK_CHECKOUT_URL ?? "https://pancake.waffo.ai/store/mock-slug/checkout/cs_mock_1?v=1&src=mock", expiresAt: "2030-01-01T00:00:00Z" },
      };
    };
    // Capture the FULL built request (what the page passes to create()),
    // then run the REAL create so its validation rejects a bad request
    // offline instead of faking a success.
    const realCreate = this.checkout.authenticated.create.bind(this.checkout.authenticated);
    this.checkout.authenticated.create = async (req, options) => {
      globalThis.__WAFFO_MOCK_LAST_CREATE = {
        req: JSON.parse(JSON.stringify(req ?? {})),
        environment: self.opts?.environment,
        merchantId: self.opts?.merchantId,
      };
      return realCreate(req, options);
    };
  }
}
// backend/api.mjs imports the NAMED binding { WaffoPancake } from
// "@waffo/pancake-ts"; the local export wins over the star re-export of the
// real module below. NOTE: no backticks in this comment — this whole stub is
// one template literal.
export { WaffoPancake };
export default WaffoPancake;
`;
