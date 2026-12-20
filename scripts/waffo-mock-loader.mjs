// Module hook that swaps @waffo/pancake-ts for an offline stub that captures
// the authenticated-checkout call. Used only by scripts/test-billing.test.mjs
// (node --import ./scripts/waffo-mock-loader.mjs ...) — no real SDK, no
// network, no real order is ever initiated.
const MOCK_SOURCE = `
class WaffoPancake {
  constructor(opts) {
    const self = this;
    this.opts = opts;
    globalThis.__WAFFO_MOCK_OPTS = opts;
    // Same shape as the real SDK v0.30.0 (dist line 2109: this.checkout =
    // new CheckoutResource(...), so instance.checkout.authenticated.create).
    this.checkout = {
      authenticated: {
        async create(req) {
            globalThis.__WAFFO_MOCK_LAST_CREATE = {
              req: JSON.parse(JSON.stringify(req ?? {})),
              environment: self.opts?.environment,
              merchantId: self.opts?.merchantId,
            };
            return {
              checkoutUrl: "https://sandbox.waffo.example/c/cs_mock_1",
              sessionId: "cs_mock_1",
            };
          },
    },
  };
  }
}
// backend/api.mjs imports the NAMED binding { WaffoPancake } from
// "@waffo/pancake-ts"; the stub must expose it both ways or the named
// binding is undefined and payClient throws (checkout silently falls into
// its catch). NOTE: no backticks in this comment — this whole stub is one
// template literal.
export { WaffoPancake };
export default WaffoPancake;
`;

export async function resolve(specifier, context, next) {
  if (specifier === "@waffo/pancake-ts") {
    return { url: "waffo-mock://pancake-ts", shortCircuit: true };
  }
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url === "waffo-mock://pancake-ts") {
    return { format: "module", source: MOCK_SOURCE, shortCircuit: true };
  }
  return next(url, context);
}
