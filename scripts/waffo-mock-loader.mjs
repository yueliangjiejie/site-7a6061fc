// Module hook that swaps @waffo/pancake-ts for an offline stub that captures
// the authenticated-checkout call. Used only by scripts/test-billing.test.mjs
// (node --import ./scripts/waffo-mock-loader.mjs ...) — no real SDK, no
// network, no real order is ever initiated.
const MOCK_SOURCE = `
export class WaffoPancake {
  constructor(opts) {
    const self = this;
    globalThis.__WAFFO_MOCK_OPTS = opts;
    this.client = {
      checkout: {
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
      },
    };
  }
}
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
