// The owner's measurement, mounted once per page by app/layout.tsx.
// It renders nothing (a <script> is never admitted in authored JSX); on a
// production build it reads lib/site-config.json's analyticsTags object and
// appends each tag present to <head> from a useEffect (see
// .shipsite/plan/owner-accounts.md). Each vendor loads only when its key is
// there; Shipsite keeps the config current, so an id change needs no code.
"use client";

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

type PlausibleTag = { src?: string; domain?: string };
type AnalyticsTags = {
  ga4?: string;
  gtm?: string;
  clarity?: string;
  cloudflare?: string;
  plausible?: PlausibleTag;
};

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = (siteConfig as unknown as { analyticsTags?: AnalyticsTags })
      .analyticsTags;
    if (!tags) return;
    const w = window as unknown as {
      dataLayer?: unknown[];
      gtag?: (...args: unknown[]) => void;
      clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
    };
    const load = (src: string) => {
      // Never append the same vendor tag twice (hot reload, remounts).
      if (document.head.querySelector(`script[src="${src}"]`)) return null;
      const el = document.createElement("script");
      el.async = true;
      el.src = src;
      document.head.appendChild(el);
      return el;
    };

    // GA4: the gtag.js bootstrap, then the loader script.
    if (tags.ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () {
        // eslint-disable-next-line prefer-rest-params
        w.dataLayer!.push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4);
      load(`https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`);
    }

    // Microsoft Clarity: the queue stub, then the tag script.
    if (tags.clarity) {
      w.clarity =
        w.clarity ||
        function (...args: unknown[]) {
          const stub = w.clarity!;
          stub.q = stub.q || [];
          stub.q.push(args);
        };
      load(`https://www.clarity.ms/tag/${tags.clarity}`);
    }

    // Google Tag Manager: the gtm.start event, then the container script.
    if (tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      load(`https://www.googletagmanager.com/gtm.js?id=${tags.gtm}`);
    }

    // Cloudflare Web Analytics: the beacon with its token attribute.
    if (tags.cloudflare) {
      const el = load("https://static.cloudflareinsights.com/beacon.min.js");
      el?.setAttribute("data-cf-beacon", JSON.stringify({ token: tags.cloudflare }));
    }

    // Plausible: the src and domain come from the config, never written here.
    // An https: src only — the try/catch skips a malformed or non-https URL.
    if (tags.plausible?.src) {
      try {
        if (new URL(tags.plausible.src).protocol !== "https:") return;
      } catch {
        return;
      }
      const el = load(tags.plausible.src);
      if (el && tags.plausible.domain) {
        el.setAttribute("data-domain", tags.plausible.domain);
      }
    }
  }, []);
  return null;
}
