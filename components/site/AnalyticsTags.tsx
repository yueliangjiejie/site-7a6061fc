"use client";

// The owner's analytics platforms, loaded on the production site only. The ids
// arrive as data (props, from lib/site-config.json analyticsTags read by the
// server layout) — nothing hard-coded, never read from the environment at
// build time, so a new id goes live by itself. No <script> element and no
// dangerouslySetInnerHTML anywhere: each platform is appended in this effect
// with document.createElement("script"), and each vendor's bootstrap
// (window.dataLayer + gtag, the window.clarity queue) is written as ordinary
// code. A platform without its key is simply not loaded.

import { useEffect } from "react";

export type AnalyticsTagSet = {
  ga4?: string;
  clarity?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string };
};

type VendorWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
};

export default function AnalyticsTags({ tags, enabled }: { tags: AnalyticsTagSet; enabled: boolean }) {
  useEffect(() => {
    if (!enabled) return;
    const w = window as VendorWindow;
    const made: HTMLScriptElement[] = [];
    const append = (src: string, dataset: Record<string, string>) => {
      const el = document.createElement("script");
      el.async = true;
      el.src = src;
      for (const [key, value] of Object.entries(dataset)) el.dataset[key] = value;
      document.head.appendChild(el);
      made.push(el);
    };
    if (tags.ga4) {
      w.dataLayer = w.dataLayer || [];
      const gtag = (...args: unknown[]) => {
        (w.dataLayer as unknown[]).push(args);
      };
      w.gtag = w.gtag ?? gtag;
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4);
      append(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`, {});
    }
    if (tags.plausible?.src && tags.plausible.domain) {
      append(tags.plausible.src, { domain: tags.plausible.domain });
    }
    if (tags.clarity) {
      const queue: unknown[] = [];
      const clarity = ((...args: unknown[]) => {
        queue.push(args);
      }) as VendorWindow["clarity"];
      w.clarity = w.clarity ?? clarity;
      append(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`, {});
    }
    if (tags.cloudflare) {
      append("https://static.cloudflareinsights.com/beacon.min.js", {
        cfBeacon: JSON.stringify({ token: tags.cloudflare }),
      });
    }
    return () => {
      for (const el of made) el.remove();
    };
  }, [enabled, tags]);
  return null;
}
