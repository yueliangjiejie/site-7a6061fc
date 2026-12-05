"use client";

// The owner's measurement, mounted once from the root layout
// (app/layout.tsx). The component itself renders nothing: on the production
// build only (NEXT_PUBLIC_BUILD_ENV, decided at compile time), one effect
// reads the ids from lib/site-config.json via siteConfig.analyticsTags —
// Shipsite keeps that file current from the owner's settings, so an id change
// needs no code change, and no id is ever hard-coded here or read from the
// environment — and appends each vendor's tag to document.head. A platform
// without its key here is simply not loaded; a preview build never loads any
// tag. Every address named in this file is one of the five vendors' own
// bootstrap URLs (Plausible's src comes from the config), and each vendor's
// bootstrap (dataLayer + gtag, the gtm.start event, the window.clarity queue)
// is written as ordinary code, never as script text.

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

type GtagFn = (...args: unknown[]) => void;
type ClarityFn = GtagFn & { q?: unknown[] };
type VendorWindow = Window & {
  dataLayer?: unknown[];
  gtag?: GtagFn;
  clarity?: ClarityFn;
};

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;

    const tags = siteConfig.analyticsTags ?? {};
    const w = window as VendorWindow;
    const made: HTMLScriptElement[] = [];

    const append = (src: string, attrs?: Record<string, string>) => {
      const el = document.createElement("script");
      el.src = src;
      el.async = true;
      for (const [key, value] of Object.entries(attrs ?? {})) {
        el.setAttribute(key, value);
      }
      document.head.appendChild(el);
      made.push(el);
    };

    // Google Analytics 4: gtag.js.
    if (tags.ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag =
        w.gtag ??
        function () {
          (w.dataLayer as unknown[]).push(arguments);
        };
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4);
      append(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }

    // Microsoft Clarity.
    if (tags.clarity) {
      if (!w.clarity) {
        const clarity = function () {
          clarity.q = clarity.q || [];
          clarity.q.push(arguments);
        } as ClarityFn;
        w.clarity = clarity;
      }
      append(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }

    // Google Tag Manager.
    if (tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      (w.dataLayer as unknown[]).push({ "gtm.start": Date.now(), event: "gtm.js" });
      append(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }

    // Cloudflare Web Analytics.
    if (tags.cloudflare) {
      append("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    // Plausible: both the src and the domain come from the config.
    if (tags.plausible?.src && tags.plausible.domain) {
      append(tags.plausible.src, { "data-domain": tags.plausible.domain });
    }

    return () => {
      for (const el of made) el.remove();
    };
  }, []);

  return null;
}
