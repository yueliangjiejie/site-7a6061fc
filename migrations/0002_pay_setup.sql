-- 0002: payment wiring per environment, the QA-injectable session table,
-- webhook deduplication, and the indexes the events table needs. Applied with
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote

-- Which provider product carries each checkout plan in each environment.
-- The preview database holds the test-mode rows; production holds live rows.
CREATE TABLE IF NOT EXISTS pay_products (
  mode TEXT NOT NULL,            -- 'test' | 'prod'
  plan TEXT NOT NULL,            -- 'pro' | 'pro-annual'
  tier TEXT NOT NULL,            -- 'pro'
  billing_period TEXT NOT NULL,  -- 'month' | 'year'
  product_id TEXT NOT NULL,
  store_id TEXT,
  webhook_id TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (mode, plan)
);
CREATE INDEX IF NOT EXISTS idx_pay_products_product ON pay_products(product_id);

-- Sessions QA can inject directly (token_hash = SHA-256 hex of the
-- shipsite_session cookie value); the site's own sessions table stays as is.
CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  user_sub TEXT NOT NULL,
  user_email TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_sessions_token ON shipsite_sessions(token_hash);

-- Webhook deliveries already processed, keyed by the provider's delivery id.
CREATE TABLE IF NOT EXISTS webhook_events (
  id TEXT PRIMARY KEY,
  processed_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred ON shipsite_events(occurred_at);
