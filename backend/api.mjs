// The site's own API, served by worker.mjs for every /api/* request.
//
// Everything the pages call lives here: the contact inbox, the analytics
// event sink, the per-plan entitlements (paid cloud OCR), Google sign-in and
// the payment platform's checkout/webhook. All state sits in the D1 database
// bound as DB (see wrangler.toml + migrations/0001_init.sql).
//
// Free tier: 0 cloud pages (the on-device engine is the free path). Pro:
// 300 cloud pages/month, batch up to 100 pages. Sales are paused while the
// site has no domain, so checkout answers sales_paused; plans/limits stay
// readable so the pricing page's promises are checkable.

const FREE_LIMITS = { cloud_pages_per_month: 0, max_batch_pages: 1 };
const PRO_LIMITS = { cloud_pages_per_month: 300, max_batch_pages: 100 };
const PAID_PLANS = ["pro", "pro-annual"];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

const nowIso = () => new Date().toISOString();
const monthPeriod = () => new Date().toISOString().slice(0, 7);

function randomId(prefix) {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return prefix + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function cookieValue(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

function visitorKey(request) {
  const qa = request.headers.get("x-shipsite-qa-visit");
  if (qa) return `qa:${qa.slice(0, 80)}`;
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const ua = request.headers.get("user-agent") || "";
  return `ip:${ip}:${ua.length}`;
}

async function db(env) {
  if (!env.DB) throw new Error("db_missing");
  return env.DB;
}

async function getSession(request, env) {
  if (!env.DB) return null;
  // QA can sign a test buyer in by inserting a row into shipsite_sessions
  // (token_hash = SHA-256 hex of the token) and sending the token in the
  // shipsite_session cookie; honor it beside the site's own sessions.
  const qaToken = cookieValue(request, "shipsite_session");
  if (qaToken) {
    try {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(qaToken));
      const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      const srow = await env.DB
        .prepare(
          "SELECT id AS session_id, user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash = ? ORDER BY created_at DESC LIMIT 1",
        )
        .bind(hash)
        .first();
      if (srow && (!srow.expires_at || new Date(srow.expires_at) >= new Date())) {
        let user = await env.DB
          .prepare("SELECT id AS user_id, email, tier FROM users WHERE google_sub = ? LIMIT 1")
          .bind(srow.user_sub)
          .first();
        if (!user) {
          const id = randomId("usr_");
          await env.DB
            .prepare("INSERT INTO users (id, google_sub, email, tier, created_at) VALUES (?, ?, ?, 'free', ?)")
            .bind(id, srow.user_sub, srow.user_email || "", nowIso())
            .run();
          user = { user_id: id, email: srow.user_email || "", tier: "free" };
        }
        return { session_id: srow.session_id, expires_at: srow.expires_at, user_id: user.user_id, email: user.email, tier: user.tier };
      }
    } catch {
      /* fall through to the site's own session */
    }
  }
  const sid = cookieValue(request, "session");
  if (!sid) return null;
  try {
    const row = await env.DB
      .prepare(
        "SELECT s.id AS session_id, s.expires_at, u.id AS user_id, u.email, u.tier FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?"
      )
      .bind(sid)
      .first();
    if (!row) return null;
    if (row.expires_at && new Date(row.expires_at) < new Date()) return null;
    return row;
  } catch {
    return null;
  }
}

async function usedPages(env, session, visitor) {
  const period = monthPeriod();
  try {
    const database = await db(env);
    if (session) {
      const row = await database
        .prepare("SELECT cloud_pages_used FROM usage_counters WHERE user_id = ? AND period = ?")
        .bind(session.user_id, period)
        .first();
      return row ? row.cloud_pages_used : 0;
    }
    const row = await database
      .prepare("SELECT cloud_pages_used FROM usage_counters WHERE visitor_id = ? AND period = ?")
      .bind(visitor, period)
      .first();
    return row ? row.cloud_pages_used : 0;
  } catch {
    return 0;
  }
}

async function bumpUsage(env, session, visitor, pages) {
  const period = monthPeriod();
  try {
    const database = await db(env);
    const key = session ? session.user_id : visitor;
    const column = session ? "user_id" : "visitor_id";
    await database
      .prepare(
        `INSERT INTO usage_counters (${column}, period, cloud_pages_used) VALUES (?, ?, ?)
         ON CONFLICT (${session ? "user_id" : "visitor_id"}, period) DO UPDATE SET cloud_pages_used = cloud_pages_used + excluded.cloud_pages_used`
      )
      .bind(key, period, pages)
      .run();
  } catch {
    /* usage accounting is best-effort; never block a paid result on it */
  }
}

async function tierForUser(env, userId) {
  try {
    const database = await db(env);
    const order = await database
      .prepare(
        "SELECT plan, period_end FROM pay_orders WHERE user_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1"
      )
      .bind(userId)
      .first();
    if (order && (!order.period_end || new Date(order.period_end) > new Date())) return order.plan;
    const user = await database.prepare("SELECT tier FROM users WHERE id = ?").bind(userId).first();
    return user?.tier || "free";
  } catch {
    return "free";
  }
}

function bufToB64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, "0")).join("");
}

/* ---------------------------------------------------------------- contact */

async function contact(request, env) {
  let form = {};
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    form = await request.json().catch(() => ({}));
  } else {
    const formData = await request.formData().catch(() => null);
    if (formData) form = Object.fromEntries(formData.entries());
  }
  const email = String(form.email || "").trim();
  const message = String(form.message || "").trim();
  const path = String(form.path || "").slice(0, 300);
  if (!email.includes("@") || email.length > 200) return json({ error: "invalid_email" }, 400);
  if (!message || message.length > 5000) return json({ error: "invalid_message" }, 400);
  const visitor = visitorKey(request);
  const id = randomId("msg_");
  const payload = JSON.stringify({
    name: String(form.name || "").slice(0, 120),
    email,
    message,
    visitor,
  });
  let database;
  try {
    database = await db(env);
  } catch {
    return json({ error: "storage_unavailable" }, 503);
  }
  try {
    const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const recent = await database
      .prepare("SELECT payload FROM shipsite_contact_messages WHERE created_at > ? ORDER BY created_at DESC LIMIT 60")
      .bind(since)
      .all();
    const mine = (recent.results || []).filter((row) => {
      try {
        return JSON.parse(row.payload).visitor === visitor;
      } catch {
        return false;
      }
    }).length;
    if (mine >= 5) return json({ error: "rate_limited" }, 429);
    await database
      .prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)")
      .bind(id, path, payload, nowIso())
      .run();
    return json({ ok: true, id });
  } catch (error) {
    const detail = String(error?.message || error);
    if (detail.includes("no such table")) return json({ error: "storage_unavailable" }, 503);
    throw error;
  }
}

/* ----------------------------------------------------------------- events */

async function events(request, env) {
  const body = await request.json().catch(() => null);
  // purchase / refund / checkout_started / checkout_completed are written by
  // the site's own payment code only (checkout route and webhook) — a payment
  // the page reported is no payment — so the browser's event route refuses
  // these names outright and stores nothing.
  if (body && ["purchase", "refund", "checkout_started", "checkout_completed"].includes(body.name)) {
    return json({ error: "reserved_event", detail: body.name }, 400);
  }
  if (!body || typeof body.name !== "string" || !/^[a-z][a-z0-9_]{1,39}$/.test(body.name)) {
    // A beacon whose body was dropped on the way out (some browsers strip it
    // at unload) is fire-and-forget analytics: swallow it quietly rather than
    // answering with an error the page can do nothing about.
    return new Response(null, { status: 204 });
  }
  let props = "{}";
  try {
    props = JSON.stringify(body.props && typeof body.props === "object" ? body.props : {}).slice(0, 2000);
  } catch {
    props = "{}";
  }
  const path = String(body.path || "").slice(0, 300);
  const visitor = visitorKey(request);
  try {
    const database = await db(env);
    const recent = await database
      .prepare("SELECT COUNT(*) AS n FROM shipsite_events WHERE visitor_key = ? AND occurred_at > ?")
      .bind(visitor, new Date(Date.now() - 15 * 60 * 1000).toISOString())
      .first();
    if ((recent?.n ?? 0) >= 300) return json({ error: "rate_limited" }, 429);
    await database
      .prepare("INSERT INTO shipsite_events (id, name, path, visitor_key, props, occurred_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(randomId("evt_"), body.name, path, visitor, props, nowIso())
      .run();
    if (Math.random() < 0.05) {
      await database
        .prepare("DELETE FROM shipsite_events WHERE occurred_at < ?")
        .bind(new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString())
        .run();
    }
  } catch {
    /* the page must never break because analytics could not be stored */
  }
  return json({ ok: true });
}

/* ------------------------------------------------------- plans and usage */

function plansPayload() {
  return {
    free: { tier: "free", billing_period: "none", price_usd: 0, limits: FREE_LIMITS },
    pro: { tier: "pro", billing_period: "month", price_usd: 3.99, limits: PRO_LIMITS },
    "pro-annual": { tier: "pro", billing_period: "year", price_usd: 39.99, limits: PRO_LIMITS },
  };
}

async function payPlan(request, env) {
  const sessionId = new URL(request.url).searchParams.get("session_id");
  if (sessionId) {
    // Whether the purchase behind this provider checkout session was ever
    // granted: active / refunded / canceled, or pending while never granted.
    try {
      const database = await db(env);
      const row = await database
        .prepare("SELECT status, plan FROM pay_orders WHERE provider_ref = ? ORDER BY created_at DESC LIMIT 1")
        .bind(sessionId)
        .first();
      const status = row && ["active", "refunded", "canceled"].includes(row.status) ? row.status : "pending";
      return json({ status, plan: status === "pending" ? null : row?.plan ?? null, paid: status === "active" });
    } catch {
      return json({ status: "pending", plan: null, paid: false });
    }
  }
  const visitor = visitorKey(request);
  const session = await getSession(request, env);
  let tier = "free";
  if (session) tier = await tierForUser(env, session.user_id);
  const limits = tier === "free" ? FREE_LIMITS : PRO_LIMITS;
  const used = await usedPages(env, session, visitor);
  return json({
    paid: tier !== "free",
    plan: tier === "free" ? null : tier,
    tier,
    limits,
    used: { cloud_pages_used: used, period: monthPeriod() },
    plans: plansPayload(),
  });
}

async function usage(request, env) {
  const visitor = visitorKey(request);
  const session = await getSession(request, env);
  const tier = session ? await tierForUser(env, session.user_id) : "free";
  const limits = tier === "free" ? FREE_LIMITS : PRO_LIMITS;
  const used = await usedPages(env, session, visitor);
  return json({
    tier,
    cloud_pages_used: used,
    cloud_pages_limit: limits.cloud_pages_per_month,
    max_batch_pages: limits.max_batch_pages,
    period: monthPeriod(),
  });
}

/* -------------------------------------------------------------------- ocr */

// 密钥是否已配置：页面先用这个轻量端点（200）判断云端识别是否可用，
// 未配置时就不打 /api/ocr，避免发出注定 503 的请求。
function ocrStatus(env) {
  return json({ connected: Boolean(env.LLM_API_KEY) }, 200);
}

async function ocr(request, env) {
  if (!env.LLM_API_KEY) return json({ error: "api_key_missing" }, 503);  const visitor = visitorKey(request);
  const contentType = request.headers.get("content-type") || "";
  let imageB64 = null;
  let mime = "image/jpeg";
  let pages = 1;
  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("image");
    if (file && typeof file === "object") {
      imageB64 = bufToB64(await file.arrayBuffer());
      mime = file.type || "image/jpeg";
    }
    const requested = Number(formData.get("pages") || 1);
    if (requested >= 1) pages = Math.floor(requested);
  } else {
    const body = await request.json().catch(() => ({}));
    if (body.image_base64) imageB64 = String(body.image_base64);
    const requested = Number(body.pages || 1);
    if (requested >= 1) pages = Math.floor(requested);
  }
  if (!imageB64) return json({ error: "bad_request", detail: "image" }, 400);
  if (pages > 100) return json({ error: "too_many_pages", max_batch_pages: 100 }, 413);
  const session = await getSession(request, env);
  if (!session) {
    return json({ error: "login_required", upgrade: true, detail: "云端高精度识别面向已登录的专业版用户" }, 401);
  }
  const tier = await tierForUser(env, session.user_id);
  if (tier === "free") {
    return json({ error: "login_required", upgrade: true, detail: "云端高精度识别是专业版权益" }, 401);
  }
  const used = await usedPages(env, session, visitor);
  if (used >= PRO_LIMITS.cloud_pages_per_month) {
    return json({ error: "quota_exhausted", limit: PRO_LIMITS.cloud_pages_per_month, period: monthPeriod() }, 403);
  }
  const base = env.LLM_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai";
  const model = env.LLM_MODEL || "gemini-flash-latest";
  let upstream;
  try {
    upstream = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.LLM_API_KEY}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: "识别图片中的全部文字，按阅读顺序输出纯文本；图中没有文字时输出空字符串。" },
              { type: "image_url", image_url: { url: `data:${mime};base64,${imageB64}` } },
            ],
          },
        ],
      }),
    });
  } catch {
    return json({ error: "upstream_error" }, 502);
  }
  if (!upstream.ok) return json({ error: "upstream_error", status: upstream.status }, 502);
  const data = await upstream.json().catch(() => null);
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string") return json({ error: "upstream_error" }, 502);
  await bumpUsage(env, session, visitor, pages);
  return json({ text, pages, remaining: Math.max(0, PRO_LIMITS.cloud_pages_per_month - used - pages) });
}

/* ------------------------------------------------------------------ auth */

function authConfigured(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function authStart(request, env) {
  if (!authConfigured(env)) {
    return json({ error: "google_not_connected", state: "google_auth_not_configured" }, 503);
  }
  const url = new URL(request.url);
  const next = url.searchParams.get("next") || "/";
  const state = randomId("st_");
  const target =
    "https://accounts.google.com/o/oauth2/v2/auth?" +
    new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: `${url.origin}/api/auth/google/callback`,
      response_type: "code",
      scope: "openid email profile",
      state,
      prompt: "select_account",
    }).toString();
  const headers = new Headers({ Location: target });
  headers.append("Set-Cookie", `g_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
  headers.append("Set-Cookie", `g_next=${encodeURIComponent(next)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
  return new Response(null, { status: 302, headers });
}

function decodeJwtPayload(idToken) {
  try {
    const part = idToken.split(".")[1] || "";
    const base = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base + "=".repeat((4 - (base.length % 4)) % 4);
    return JSON.parse(atob(padded));
  } catch {
    return {};
  }
}

async function authCallback(request, env) {
  if (!authConfigured(env)) return json({ error: "google_not_connected" }, 503);
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = cookieValue(request, "g_state");
  if (!code || !state || !cookieState || state !== cookieState) {
    return new Response("登录状态校验失败，请重新登录。", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) {
    return new Response("登录失败，请重试。", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const tokens = await tokenResponse.json().catch(() => ({}));
  const claims = decodeJwtPayload(tokens.id_token || "");
  const googleSub = claims.sub;
  const email = claims.email || "";
  if (!googleSub) return new Response("登录失败，请重试。", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const database = await db(env);
  let user = await database.prepare("SELECT id FROM users WHERE google_sub = ?").bind(googleSub).first();
  if (!user) {
    const id = randomId("usr_");
    await database
      .prepare("INSERT INTO users (id, google_sub, email, tier, created_at) VALUES (?, ?, ?, 'free', ?)")
      .bind(id, googleSub, email, nowIso())
      .run();
    user = { id };
  }
  const sessionId = randomId("ses_");
  const expires = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
  await database
    .prepare("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .bind(sessionId, user.id, expires, nowIso())
    .run();
  const next = cookieValue(request, "g_next") || "/";
  const headers = new Headers({ Location: next.startsWith("/") ? next : "/" });
  headers.append("Set-Cookie", `session=${sessionId}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 24 * 3600}`);
  headers.append("Set-Cookie", "g_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
  headers.append("Set-Cookie", "g_next=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
  return new Response(null, { status: 302, headers });
}

async function authMe(request, env) {
  const session = await getSession(request, env);
  if (!session) return json({ user: { email: null, tier: "free" } });
  return json({ user: { email: session.email, tier: session.tier || "free" } });
}

async function authLogout(request, env) {
  const sid = cookieValue(request, "session");
  if (sid && env.DB) {
    try {
      await (await db(env)).prepare("DELETE FROM sessions WHERE id = ?").bind(sid).run();
    } catch {
      /* clearing the cookie below is what matters for the visitor */
    }
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Set-Cookie": "session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
    },
  });
}

/* ------------------------------------------------------------------- pay */

/* A visitor-facing page for the navigable payment endpoints: real words and
   a way back, never raw JSON. */
function humanPage(title, body, links, status = 200) {
  const linkHtml = links
    .map(
      ([href, label]) =>
        `<a href="${href}" style="display:inline-block;margin:8px 12px 0 0;padding:10px 18px;border:1.5px solid #0c6e86;border-radius:8px;color:#0c6e86;text-decoration:none;font-weight:600">${label}</a>`,
    )
    .join("");
  const html = `<!doctype html>
<html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${title} — 扫描工具</title></head>
<body style="margin:0;background:#edf2f4;color:#132933;font-family:system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif">
<div style="max-width:560px;margin:12vh auto 0;padding:32px;background:#ffffff;border-radius:14px">
<h1 style="margin:0 0 12px;font-size:22px">${title}</h1>
<p style="margin:0 0 20px;line-height:1.7">${body}</p>
<div>${linkHtml}</div>
</div></body></html>`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

/* The Waffo product row for a checkout plan, from the pay_products table. */
async function productIdFor(env, plan) {
  try {
    return await (await db(env)).prepare("SELECT product_id, store_id FROM pay_products WHERE plan = ? LIMIT 1").bind(plan).first();
  } catch {
    return null;
  }
}

function salesAllowed(env) {
  return String(env.PUBLIC_SALES_ALLOWED ?? "true").toLowerCase() === "true";
}

/* The selling funnel: a data-shipsite-cta CTA's link arrives at this route
   tagged ?sfr=<ref>&offer=…&variant=…&moment=… by the client delegate; each
   tag is kept only when short and plain (moment must be one of the fixed
   list), the provider checkout carries them in its metadata, and
   checkout_started is written here by the route itself — never by the page —
   with an evs_ id, so 「价格页浏览 → 点购买 → 结账开始」 is readable per
   offer and moment. */
const FUNNEL_MOMENTS = ["wait", "limit", "result", "export", "return", "page"];
const FUNNEL_TAG = /^[a-z0-9][a-z0-9_.-]{0,39}$/;
const FUNNEL_REF = /^[0-9a-f]{16}$/;

function funnelTagsFromQuery(url) {
  const tags = {};
  const ref = url.searchParams.get("sfr") || "";
  if (FUNNEL_REF.test(ref)) tags.ref = ref;
  const offer = url.searchParams.get("offer") || "";
  if (offer && FUNNEL_TAG.test(offer)) tags.offer_id = offer;
  const variant = url.searchParams.get("variant") || "";
  if (variant && FUNNEL_TAG.test(variant)) tags.variant = variant;
  const moment = url.searchParams.get("moment") || "";
  if (moment && FUNNEL_TAG.test(moment) && FUNNEL_MOMENTS.includes(moment)) tags.moment = moment;
  return tags;
}

function funnelEventId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return "evs_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function recordFunnelEvent(database, name, path, visitor, props) {
  return database
    .prepare("INSERT INTO shipsite_events (id, name, path, visitor_key, props, occurred_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(funnelEventId(), name, path, visitor, JSON.stringify(props).slice(0, 2000), nowIso())
    .run();
}

async function payCheckout(request, env) {
  const url = new URL(request.url);
  const plan = url.searchParams.get("plan") || "pro";
  const funnel = funnelTagsFromQuery(url);
  const landing = cookieValue(request, "ss_landing") || "";
  if (!PAID_PLANS.includes(plan)) return json({ error: "bad_request", detail: "plan" }, 400);
  // The checkout funnel's own steps, written by this route itself (never the
  // page) — distinct from checkout_started/completed, so 「点购买 → 打开付款页
  // → 结账开始 → 付款」 is readable step by step. Bookkeeping never breaks
  // the answer.
  const recordCheckoutEvent = async (name, props) => {
    try {
      await recordFunnelEvent(await db(env), name, "/api/pay/checkout", funnel.ref || "checkout", {
        plan,
        plan_id: plan,
        ...funnel,
        ...(landing ? { landing } : {}),
        ...props,
      });
    } catch {
      /* bookkeeping never breaks the answer */
    }
  };
  await recordCheckoutEvent("checkout_opened", {});
  if (!salesAllowed(env)) {
    await recordCheckoutEvent("checkout_paused", { reason: "sales_paused" });
    return json({ error: "sales_paused" }, 403);
  }
  const session = await getSession(request, env);
  if (!session) {
    await recordCheckoutEvent("checkout_login_required", {});
    if (authConfigured(env)) {
      const target = encodeURIComponent(`/api/pay/checkout?plan=${plan}`);
      return new Response(null, { status: 302, headers: { Location: `/api/auth/google/start?next=${target}` } });
    }
    // Sign-in is not connected yet: give the visitor words, not a raw error.
    return humanPage(
      "需要先登录",
      "购买专业版需要先登录。登录服务还在接入中，暂时无法完成这一步；扫描、识别与导出的免费功能不受影响。",
      [
        ["/pricing/", "返回定价页"],
        ["/", "回到扫描工具"],
      ],
    );
  }
  const client = await payClient(env);
  if (!client) {
    await recordCheckoutEvent("checkout_paused", { reason: "payment_service_unavailable" });
    return humanPage(
      "支付服务尚未连接",
      "支付服务还在接入中，暂时无法完成购买；扫描、识别与导出的免费功能不受影响。",
      [["/pricing/", "返回定价页"]],
      503,
    );
  }
  // Amount snapshot keeps the pricing page and the charge in one place.
  const amountUsd = plan === "pro-annual" ? 39.99 : 3.99;
  const product = await productIdFor(env, plan);
  if (!product) {
    await recordCheckoutEvent("checkout_paused", { reason: "product_not_listed" });
    return humanPage("套餐还未上架", "这个套餐的商品还没有配置好，请稍后再试。", [["/pricing/", "返回定价页"]], 503);
  }
  let created;
  try {
    created = await client.checkout.authenticated.create({
      productId: product.product_id,
      currency: "USD",
      priceSnapshot: { amount: amountUsd.toFixed(2), currency: "USD" },
      buyerEmail: session.email || undefined,
      buyerIdentity: session.email || session.user_id,
      successUrl: `${url.origin}/api/pay/return`,
      metadata: {
        shipsite_tier_id: plan,
        shipsite_project_id: env.SHIPSITE_PROJECT_ID || "",
        landing,
        shipsite_plan: plan,
        ...(funnel.ref ? { shipsite_ref: funnel.ref } : {}),
        ...(funnel.offer_id ? { shipsite_offer: funnel.offer_id } : {}),
        ...(funnel.variant ? { shipsite_variant: funnel.variant } : {}),
        ...(funnel.moment ? { shipsite_moment: funnel.moment } : {}),
      },
      language: "zh-CN",
      expiresInSeconds: 60 * 60 * 24,
    });
  } catch (e) {
    await recordCheckoutEvent("checkout_error", {
      reason: "provider_error",
      error: String(e?.code || e?.message || e).slice(0, 200),
    });
    return humanPage("支付暂时不可用", "支付平台暂时没有响应，请稍后再试。", [["/pricing/", "返回定价页"]], 502);
  }
  if (!created?.checkoutUrl) {
    await recordCheckoutEvent("checkout_error", { reason: "no_checkout_url" });
    return humanPage("支付暂时不可用", "支付平台没有返回收银台地址，请稍后再试。", [["/pricing/", "返回定价页"]], 502);
  }
  try {
    await (await db(env))
      .prepare(
        "INSERT INTO pay_orders (id, user_id, plan, amount_usd, status, provider_ref, funnel, created_at) VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)",
      )
      .bind(randomId("ord_"), session.user_id, plan, amountUsd, created.sessionId || null, Object.keys(funnel).length ? JSON.stringify(funnel) : null, nowIso())
      .run();
  } catch {
    /* the webhook grants the plan anyway; the pending row is bookkeeping */
  }
  // The funnel's checkout-start step, written by this route itself (never the
  // page) once the provider's checkout exists.
  try {
    const database = await db(env);
    await recordFunnelEvent(database, "checkout_started", "/api/pay/checkout", funnel.ref || "checkout", {
      plan: plan,
      plan_id: plan,
      ...funnel,
      ...(landing ? { landing } : {}),
    });
  } catch {
    /* bookkeeping never breaks the redirect to the checkout */
  }
  return new Response(null, { status: 302, headers: { Location: created.checkoutUrl } });
}

function payReturnHtml(status, orderId) {
  const title = status === "paid" ? "支付完成" : status === "pending" ? "支付处理中" : "支付未完成";
  const detail =
    status === "paid"
      ? "你的订阅已生效，云端高精度识别额度已按专业版开启。"
      : status === "pending"
        ? "支付还在确认中，几分钟后刷新本页即可看到结果。"
        : "这次支付没有完成；没有扣款。你可以回到定价页再试一次。";
  return new Response(
    `<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} — 扫描工具</title></head><body style="font-family:system-ui,sans-serif;max-width:36em;margin:15vh auto;padding:0 24px;line-height:1.6"><h1 style="font-size:24px">${title}</h1><p>${detail}</p><p style="color:#555;font-size:14px">订单号：${orderId || "—"}</p><p><a href="/" style="color:#0c6e86">回到扫描工具</a> · <a href="/pricing/" style="color:#0c6e86">查看定价</a></p>${
      status === "paid"
        ? `<script>try{localStorage.removeItem("scan-abandoned-checkout")}catch(e){}</script>`
        : ""
    }</body></html>`,
    { status: status === "unknown" ? 404 : 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

async function payReturn(request, env) {
  const url = new URL(request.url);
  const order = url.searchParams.get("order") || "";
  let status = "pending";
  let paidOrder = null;
  if (order && env.DB) {
    try {
      const row = await (await db(env))
        .prepare("SELECT id, plan, amount_usd, status, funnel FROM pay_orders WHERE id = ? OR provider_ref = ? ORDER BY created_at DESC LIMIT 1")
        .bind(order, order)
        .first();
      if (row) {
        status = row.status || "pending";
        paidOrder = row;
      }
    } catch {
      status = "unknown";
    }
  }
  // The paid funnel's checkout_completed step, written on the checkout's own
  // success callback (this server-side success handler — never by the browser,
  // the events route refuses the name), once per order so a page refresh
  // cannot double-count it. plan and amount make the paid step readable.
  if (status === "paid" && paidOrder && env.DB) {
    try {
      const database = await db(env);
      const done = await database
        .prepare("SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'checkout_completed' AND visitor_key = ?")
        .bind(paidOrder.id)
        .first();
      if ((done?.n ?? 0) === 0) {
        // The reason the order exists, where there is one: the funnel tags the
        // checkout was opened with (moment/offer/variant/ref), persisted on the
        // order at checkout time (strat-1c3e04ff), so the paid step reads per
        // driving moment and the funnel chain stays readable end to end.
        let reason = {};
        try {
          reason = paidOrder.funnel ? JSON.parse(paidOrder.funnel) : {};
        } catch {
          reason = {};
        }
        if (typeof reason !== "object" || reason === null || Array.isArray(reason)) reason = {};
        await recordFunnelEvent(database, "checkout_completed", "/api/pay/return", paidOrder.id, {
          plan: paidOrder.plan,
          plan_id: paidOrder.plan,
          amount: paidOrder.amount_usd,
          amount_usd: paidOrder.amount_usd,
          order_id: paidOrder.id,
          ...reason,
        });
      }
    } catch {
      /* bookkeeping never breaks the return page */
    }
  }
  return payReturnHtml(status, order);
}

async function payPortal(request, env) {
  const session = await getSession(request, env);
  if (!session) {
    if (authConfigured(env)) {
      const target = encodeURIComponent("/api/pay/portal");
      return new Response(null, { status: 302, headers: { Location: `/api/auth/google/start?next=${target}` } });
    }
    return humanPage(
      "需要先登录",
      "管理订阅需要先登录。登录服务还在接入中，暂时无法打开；取消订阅也可以通过联系页提交申请。",
      [
        ["/contact/", "去联系页"],
        ["/pricing/", "返回定价页"],
      ],
    );
  }
  const client = await payClient(env);
  if (!client) return json({ error: "payment_not_connected" }, 503);
  const product = await productIdFor(env, "pro");
  if (!product?.store_id) {
    return humanPage(
      "订阅管理尚未连接",
      "订阅管理还在接入中，暂时无法打开；取消订阅也可以通过联系页提交申请。",
      [
        ["/contact/", "去联系页"],
        ["/pricing/", "返回定价页"],
      ],
      503,
    );
  }
  let portal;
  try {
    portal = await client.auth.createCustomerPortalLink({
      storeId: product.store_id,
      buyerIdentity: session.email || session.user_id,
      returnUrl: `${new URL(request.url).origin}/api/pay/return`,
    });
  } catch {
    return humanPage("订阅管理暂时不可用", "支付平台暂时没有响应，请稍后再试。", [["/pricing/", "返回定价页"]], 502);
  }
  const portalUrl = portal?.portalUrl || portal?.url;
  if (!portalUrl) return json({ error: "payment_error" }, 502);
  return new Response(null, { status: 302, headers: { Location: portalUrl } });
}

/** Waffo client for this environment's mode: test keys on the preview, live on production. */
async function payClient(env) {
  const { WaffoPancake } = await import("@waffo/pancake-ts");
  const mode = String(env.PAYMENT_MODE || "test").toLowerCase() === "live" ? "live" : "test";
  const merchantId = mode === "test" ? env.PAYMENT_TEST_MERCHANT_ID || env.PAYMENT_MERCHANT_ID : env.PAYMENT_MERCHANT_ID;
  const privateKey = mode === "test" ? env.PAYMENT_TEST_PRIVATE_KEY || env.PAYMENT_PRIVATE_KEY : env.PAYMENT_PRIVATE_KEY;
  if (!merchantId || !privateKey) return null;
  return new WaffoPancake({ merchantId, privateKey, environment: mode });
}

async function payWebhook(request, env) {
  const client = await payClient(env);
  if (!client) return json({ error: "payment_not_connected" }, 503);
  const raw = await request.text();
  const signatureHeader = request.headers.get("X-Waffo-Signature") || request.headers.get("X-Signature") || "";
  let event;
  try {
    event = await client.webhooks.verify(raw, signatureHeader);
  } catch {
    return json({ error: "invalid_signature" }, 401);
  }
  const database = await db(env);
  const eventId = String(event?.eventId || event?.id || "");
  if (eventId) {
    const seen = await database
      .prepare("INSERT INTO webhook_events (id, processed_at) VALUES (?, ?) ON CONFLICT (id) DO NOTHING")
      .bind(eventId, nowIso())
      .run();
    if ((seen.meta?.changes ?? 1) === 0) return json({ ok: true, dedup: true });
  }
  const data = event?.data || {};
  const type = String(event?.eventType || event?.type || event?.event || "");
  const product = data.product || {};
  const productId = String(product.id || data.productId || data.product_id || "");
  let plan = null;
  if (productId) {
    const mapped = await database.prepare("SELECT plan FROM pay_products WHERE product_id = ? LIMIT 1").bind(productId).first();
    if (mapped) plan = mapped.plan;
  }
  if (!plan && data.metadata?.shipsite_tier_id && PAID_PLANS.includes(data.metadata.shipsite_tier_id)) {
    plan = data.metadata.shipsite_tier_id;
  }
  const amountUsd = Number(data.amount?.total ?? data.amount_usd ?? 0) || 0;
  const email = String(data.buyerEmail || data.buyer?.email || data.user_email || "");
  const testMode = String(event?.mode || "") === "test" ? { test: true } : {};

  let user = null;
  if (email) {
    user = await database.prepare("SELECT id FROM users WHERE email = ? ORDER BY created_at LIMIT 1").bind(email).first();
    if (!user) {
      const id = randomId("usr_");
      await database.prepare("INSERT INTO users (id, email, tier, created_at) VALUES (?, ?, 'free', ?)").bind(id, email, nowIso()).run();
      user = { id };
    }
  }

  // purchase / refund land in the site's own event table, with the tier and
  // the amount paid or refunded; test-mode events say so.
  const recordPayEvent = async (name, props) => {
    await database
      .prepare("INSERT INTO shipsite_events (id, name, path, visitor_key, props, occurred_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(funnelEventId(), name, "/api/pay/webhook", "webhook", JSON.stringify({ ...props, ...testMode }), nowIso())
      .run();
  };
  const checkoutRef = String(data.checkoutSessionId || data.sessionId || "");
  const rawPeriodEnd = data.subscription?.currentPeriodEnd || data.subscription?.current_period_end;
  const periodEnd = () => {
    if (rawPeriodEnd) {
      const d = new Date(rawPeriodEnd);
      if (!Number.isNaN(d.getTime())) return d.toISOString();
    }
    const d = new Date();
    if (plan === "pro-annual") d.setFullYear(d.getFullYear() + 1);
    else d.setMonth(d.getMonth() + 1);
    return d.toISOString();
  };

  if (plan && (type === "subscription.activated" || type === "subscription.renewed" || type === "order.completed")) {
    if (user) {
      const granted = await database
        .prepare(
          "UPDATE pay_orders SET status = 'active', period_end = ?, amount_usd = CASE WHEN ? > 0 THEN ? ELSE amount_usd END WHERE provider_ref = ? AND status != 'refunded'",
        )
        .bind(periodEnd(), amountUsd, amountUsd, checkoutRef)
        .run();
      if ((granted.meta?.changes ?? 0) === 0) {
        await database
          .prepare(
            "INSERT INTO pay_orders (id, user_id, plan, amount_usd, status, provider_ref, period_end, created_at) VALUES (?, ?, ?, ?, 'active', ?, ?, ?) ON CONFLICT (provider_ref) DO NOTHING",
          )
          .bind(randomId("ord_"), user.id, plan, amountUsd, checkoutRef || eventId || null, periodEnd(), nowIso())
          .run();
      }
      await database.prepare("UPDATE users SET tier = 'pro' WHERE id = ?").bind(user.id).run();
    }
    const props = { plan, amount_usd: amountUsd };
    if (data.metadata?.landing) props.landing = String(data.metadata.landing).slice(0, 200);
    // The webhook writes purchase with the same funnel keys the checkout
    // carried in its metadata, so the chain closes: cta_click →
    // checkout_started → purchase, per offer and moment.
    if (data.metadata?.shipsite_offer) props.offer_id = String(data.metadata.shipsite_offer).slice(0, 40);
    if (data.metadata?.shipsite_variant) props.variant = String(data.metadata.shipsite_variant).slice(0, 40);
    if (data.metadata?.shipsite_moment) props.moment = String(data.metadata.shipsite_moment).slice(0, 40);
    if (data.metadata?.shipsite_ref) props.ref = String(data.metadata.shipsite_ref).slice(0, 40);
    await recordPayEvent("purchase", props);
    return json({ ok: true });
  }
  if (type === "subscription.canceling" || type === "subscription.past_due" || type === "subscription.recovered") {
    if (checkoutRef) {
      await database
        .prepare("UPDATE pay_orders SET status = ? WHERE provider_ref = ? AND status = 'active'")
        .bind(type === "subscription.recovered" ? "active" : "past_due", checkoutRef)
        .run();
    }
    return json({ ok: true });
  }
  if (type === "subscription.canceled") {
    if (user) {
      await database
        .prepare("UPDATE pay_orders SET status = 'canceled' WHERE user_id = ? AND plan = ? AND status IN ('active', 'past_due')")
        .bind(user.id, plan || "pro")
        .run();
      await database.prepare("UPDATE users SET tier = 'free' WHERE id = ?").bind(user.id).run();
    }
    return json({ ok: true });
  }
  if (type === "refund.succeeded") {
    if (user) {
      await database
        .prepare("UPDATE pay_orders SET status = 'refunded' WHERE user_id = ? AND plan = ? AND status IN ('active', 'past_due', 'canceled')")
        .bind(user.id, plan || "pro")
        .run();
      await database.prepare("UPDATE users SET tier = 'free' WHERE id = ?").bind(user.id).run();
    }
    await recordPayEvent("refund", { plan, amount_usd: amountUsd });
    return json({ ok: true });
  }
  return json({ ok: true });
}

// 只读周统计（orq_rt1d0naqnx）：近 7 天真实完成导出的次数，来自站点自己的
// 事件表（客户端 track("export") 逐次写入）。不缓存、不编造：库不可用时让
// 路由的 catch 报错，前端按「无统计」处理，绝不返回编出来的数。
async function statsWeekly(env) {
  const database = await db(env);
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const row = await database
    .prepare("SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'export' AND occurred_at > ?")
    .bind(cutoff)
    .first();
  return json({ count: row?.n ?? 0, window_days: 7 });
}

/* ---------------------------------------------------------------- router */

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;
  try {
    if (path === "/api/_site/contact" && method === "POST") return contact(request, env);
    if (path === "/api/_site/events" && method === "POST") return events(request, env);
    if (path === "/api/stats/weekly" && method === "GET") return statsWeekly(env);
    // A visitor who opens the events endpoint by hand gets the site, not raw JSON.
    if (path === "/api/_site/events") return Response.redirect(new URL("/", request.url).toString(), 302);
    if (path === "/api/pay/plan" && method === "GET") return payPlan(request, env);
    if (path === "/api/usage" && method === "GET") return usage(request, env);
    if (path === "/api/ocr/status" && method === "GET") return ocrStatus(env);
    if (path === "/api/ocr" && method === "POST") return ocr(request, env);
    if (path === "/api/auth/google/start") return authStart(request, env);
    if (path === "/api/auth/google/callback") return authCallback(request, env);
    if (path === "/api/auth/me") return authMe(request, env);
    if (path === "/api/auth/logout" && method === "POST") return authLogout(request, env);
    if (path === "/api/pay/checkout") return payCheckout(request, env);
    if (path === "/api/pay/return") return payReturn(request, env);
    if (path === "/api/pay/portal") return payPortal(request, env);
    if (path === "/api/pay/webhook" && method === "POST") return payWebhook(request, env);
    return json({ error: "not_found" }, 404);
  } catch (error) {
    const detail = String(error?.message || error);
    if (detail === "db_missing") return json({ error: "storage_unavailable" }, 503);
    return json({ error: "server_error", detail }, 500);
  }
}
