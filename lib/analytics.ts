"use client";

// The site's one analytics helper. Every event the site reports goes through
// track(): pushed to window.__shipsiteEvents, forwarded to any analytics
// platform the page loaded (they load on production only — see
// components/site/AnalyticsTags.tsx), and sent to the site's own Worker at
// /api/_site/events. Props carry short facts only (a format, a plan id, a
// page count) — never what the visitor typed or uploaded.

type EventProps = Record<string, string | number | boolean | undefined>;

type ShipsiteWindow = Window & {
  __shipsiteEvents?: { name: string; path: string; at: string; props?: EventProps }[];
  gtag?: (...args: unknown[]) => void;
  plausible?: (name: string, options?: { props?: EventProps }) => void;
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
};

const landingKey = "ss_landing";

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
  w.__shipsiteEvents = w.__shipsiteEvents || [];
  w.__shipsiteEvents.push({ name, path, at, props });
  try {
    if (w.gtag) w.gtag("event", name, props);
    if (w.plausible) w.plausible(name, { props });
    if (w.clarity) {
      w.clarity("event", name);
      w.clarity("set", "funnel_step", name);
    }
  } catch {
    /* a broken analytics platform never blocks the tool */
  }
  try {
    const body = JSON.stringify({ name, path, props });
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon("/api/_site/events", new Blob([body], { type: "application/json" }));
    } else {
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
