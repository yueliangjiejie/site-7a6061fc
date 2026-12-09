-- pay_orders.funnel: the selling-funnel tags the checkout was opened with
-- ({ref, offer_id, variant, moment} as JSON, NULL when there were none),
-- persisted at checkout time so the checkout_completed event written at the
-- payment return (backend/api.mjs payReturn) can carry its reason — the
-- moment/offer that drove the purchase — where there is one. Applied with
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote

ALTER TABLE pay_orders ADD COLUMN funnel TEXT;
