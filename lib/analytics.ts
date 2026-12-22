"use client";

// The site's one analytics helper. Every event the site reports goes through
// track(): pushed to window.__shipsiteEvents, forwarded to any analytics
// platform the page loaded (they load on production only — see
// components/site/AnalyticsTags.tsx), and sent to the site's own Worker at
// /api/_site/events. Props carry short facts only (a format, a plan id, a
// page count) — never what the visitor typed or uploaded.
//
// Automated browsers (QA, the owner's isolated acceptance runs — the same
// automated() check the measurement kit makes in lib/shipsite-events.ts) are
// kept out of the real aggregates: every event they report carries
// probe: 1 on the site's own first-party record and is never forwarded to a
// third-party analytics platform. A real visitor keeps the original
// attributes, and both the third-party forwarding and the first-party post
// happen only while the privacy switch allows reporting (mayReport:
// aggregate mode honours DNT/GPC, session mode honours the visitor's
// consent). sendBeacon returning false (queue full, body too large) falls
// back to one keepalive fetch — never two sends of the same event.

import { automated, mayReport } from "./shipsite-events";

type EventProps = Record<string, string | number | boolean | undefined>;

type ShipsiteWindow = Window & {
  __shipsiteEvents?: { name: string; path: string; at: string; props?: EventProps }[];
  gtag?: (...args: unknown[]) => void;
  plausible?: (name: string, options?: { props?: EventProps }) => void;
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
};

const landingKey = "ss_landing";
// The measurement kit's visit id, kept in sessionStorage under "shipsite_sid"
// (lib/shipsite-events.ts): 16 hex while the visit is fresh, "" in aggregate
// mode or after 30 idle minutes. Read-only here — the kit creates and renews
// it; this helper only carries it on the site's own posts.
const SID_KEY = "shipsite_sid";
const SID_IDLE_MS = 30 * 60_000;

function visitSid(): string {
  try {
    const kept = JSON.parse(window.sessionStorage.getItem(SID_KEY) || "null") as
      | { id?: string; at?: number }
      | null;
    const age = Date.now() - Number(kept?.at);
    return kept?.id && /^[0-9a-f]{16}$/.test(kept.id) && age >= 0 && age < SID_IDLE_MS ? kept.id : "";
  } catch {
    return "";
  }
}

/** The visit's entrance path, kept for the checkout event's props.landing. */
export function landingPath(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return window.sessionStorage.getItem(landingKey) || window.location.pathname;
  } catch {
    return window.location.pathname;
  }
}

export function track(name: string, props: EventProps = {}) {
  if (typeof window === "undefined") return;
  const w = window as ShipsiteWindow;
  const path = window.location.pathname;
  const at = new Date().toISOString();
  // Automated browsers (QA, the owner's isolated acceptance runs) are marked
  // on the site's own first-party record and never forwarded to a third
  // party; a real visitor keeps the original attributes.
  const probe = automated();
  const reported: EventProps = probe ? { ...props, probe: 1 } : props;
  w.__shipsiteEvents = w.__shipsiteEvents || [];
  w.__shipsiteEvents.push({ name, path, at, props: reported });
  // The privacy switch gates everything the visitor's browser sends out:
  // aggregate mode honours DNT/GPC, session mode honours consent.
  if (!mayReport()) return;
  try {
    if (!probe) {
      if (w.gtag) w.gtag("event", name, reported);
      if (w.plausible) w.plausible(name, { props: reported });
      if (w.clarity) {
        w.clarity("event", name);
        w.clarity("set", "funnel_step", name);
      }
    }
  } catch {
    /* a broken analytics platform never blocks the tool */
  }
  // The site's own first-party post: sendBeacon, and only when it reports
  // failure (false) one keepalive fetch — never two sends of one event.
  try {
    const body = JSON.stringify({ name, path, props: reported, sid: visitSid() });
    let sent = false;
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      sent = navigator.sendBeacon("/api/_site/events", new Blob([body], { type: "application/json" }));
    }
    if (!sent) {
      void fetch("/api/_site/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      });
    }
  } catch {
    /* best effort; analytics must never break the tool */
  }
}

// page_view on every page view. The tab's first view (or an arrival from
// another host) carries entrance and the returning flag from the local
// first-visit date, and keeps the landing path for checkout and purchase.
export function trackPageView() {
  if (typeof window === "undefined") return;
  let firstInTab = false;
  try {
    firstInTab = !window.sessionStorage.getItem("ss_seen");
    window.sessionStorage.setItem("ss_seen", "1");
  } catch {
    firstInTab = true;
  }
  const referrerOther = Boolean(document.referrer) && !document.referrer.startsWith(window.location.origin);
  const entrance = firstInTab || referrerOther;
  const today = new Date().toISOString().slice(0, 10);
  let firstVisit: string | null = null;
  try {
    firstVisit = window.localStorage.getItem("ss_first_visit");
    if (!firstVisit) {
      window.localStorage.setItem("ss_first_visit", today);
      firstVisit = today;
    }
  } catch {
    firstVisit = null;
  }
  if (entrance) {
    try {
      window.sessionStorage.setItem(landingKey, window.location.pathname);
      document.cookie = `${landingKey}=${encodeURIComponent(window.location.pathname)}; Path=/; Max-Age=2592000; SameSite=Lax`;
    } catch {
      /* storage blocked: checkout's landing falls back to the current path */
    }
  }
  const props: EventProps = {};
  if (entrance) {
    props.entrance = true;
    props.returning = firstVisit ? firstVisit !== today : false;
  }
  track("page_view", props);
}

// The selling funnel's one delegate, copied unchanged from the plan's
// selling-funnel.v1 contract (owner-accounts.md — its moment list and its
// checks are the ones QA judges with): it reports paywall_shown and
// cta_click with {moment, offer_id, variant, ref} through the helper above,
// and puts ?sfr=<ref>&offer=…&variant=…&moment=… on every same-origin
// data-shipsite-cta link before the visitor leaves. The ref is 16 random
// hex characters made per page load and kept in memory only. A pricing
// page's buy buttons are CTAs with moment "page"; checkout_started itself
// is never reported from the page — the checkout route writes it.
export function installShipsiteFunnel(track: any) {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  var w = window as any;
  if (w.__shipsiteFunnel) return w.__shipsiteFunnel;
  var MOMENTS = ["wait","limit","result","export","return","page"];
  var TAG = /^[a-z0-9][a-z0-9_.-]{0,39}$/i;
  var VARIANT = /^(?:[a-z0-9][a-z0-9_.-]{0,39}|[a-z][a-z0-9_]{2,15}:[a-z][a-z0-9_]{0,7}(?:,[a-z][a-z0-9_]{2,15}:[a-z][a-z0-9_]{0,7})*)$/;
  var ref = Array.from(crypto.getRandomValues(new Uint8Array(8)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  var state: any = { version: "selling-funnel.v1", ref: ref, events: [] };
  w.__shipsiteFunnel = state;
  function own(el: any): any {
    var out: any = {};
    var moment = el.getAttribute("data-shipsite-moment");
    if (moment && MOMENTS.indexOf(moment) >= 0) out.moment = moment;
    var offer = el.getAttribute("data-shipsite-offer");
    if (offer && TAG.test(offer)) out.offer_id = offer;
    var variant = el.getAttribute("data-shipsite-variant");
    if (variant && variant.length <= 80 && VARIANT.test(variant)) out.variant = variant;
    return out;
  }
  function tagsOf(el: any): any {
    var out = own(el);
    var wall = el.closest("[data-shipsite-paywall]");
    if (wall && wall !== el) { var wt = own(wall); for (var key in wt) if (!(key in out)) out[key] = wt[key]; }
    return out;
  }
  function report(name: string, props: any) {
    var body = Object.assign({}, props, { ref: ref });
    state.events.push({ name: name, props: body, at: new Date().toISOString() });
    try { track(name, body); } catch (e) {}
  }
  function decorate(a: any) {
    if (!a || !a.getAttribute || !a.getAttribute("href")) return;
    try {
      var url = new URL(a.getAttribute("href"), location.href);
      if (url.origin !== location.origin) return;
      var t = tagsOf(a);
      url.searchParams.set("sfr", ref);
      if (t.offer_id) url.searchParams.set("offer", t.offer_id);
      if (t.variant) url.searchParams.set("variant", t.variant);
      if (t.moment) url.searchParams.set("moment", t.moment);
      var next = url.pathname + url.search + url.hash;
      if (a.getAttribute("href") !== next) a.setAttribute("href", next);
    } catch (e) {}
  }
  function shown(el: any) {
    if (el.closest("[hidden]") || el.closest("[aria-hidden=true]")) return false;
    var r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return false;
    var s = getComputedStyle(el);
    return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity || 1) > 0;
  }
  var showing = new WeakSet();
  function scan() {
    document.querySelectorAll("[data-shipsite-paywall]").forEach(function (el) {
      var now = shown(el);
      if (now && !showing.has(el)) { showing.add(el); report("paywall_shown", tagsOf(el)); }
      else if (!now && showing.has(el)) showing.delete(el);
    });
    document.querySelectorAll("a[data-shipsite-cta]").forEach(decorate);
  }
  document.addEventListener("click", function (event: any) {
    var el = event.target && event.target.closest ? event.target.closest("[data-shipsite-cta]") : null;
    if (!el) return;
    var a = el.closest("a[href]");
    if (a) decorate(a);
    report("cta_click", tagsOf(el));
  }, true);
  var pending = false;
  function later() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; scan(); });
  }
  new MutationObserver(later).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "class", "style", "open", "data-state", "aria-hidden"] });
  // A card that fades or grows in becomes visible after its last mutation: read it again when the motion ends.
  document.addEventListener("transitionend", later, true);
  document.addEventListener("animationend", later, true);
  window.addEventListener("load", later);
  scan();
  return state;
}

// Installed once per page load, on the client, beside the helper — guarded
// because this module is also evaluated during SSR, where window does not
// exist (the contract: "calling installShipsiteFunnel(track) on the client").
if (typeof window !== "undefined") installShipsiteFunnel(track);
