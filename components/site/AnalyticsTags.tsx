// The owner's measurement, mounted once per page by app/layout.tsx.
// It renders nothing (a <script> is never admitted in authored JSX); on a
// production build with analytics tags in lib/site-config.json it appends
// each tag to <head> from a useEffect (see .shipsite/plan/owner-accounts.md).
"use client";

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

type Tag = { id?: string; src?: string; placement?: string };

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = (siteConfig as unknown as { analyticsTags?: Tag[] }).analyticsTags;
    if (!Array.isArray(tags) || tags.length === 0) return;
    for (const tag of tags) {
      const src = tag.src
        ? tag.src
        : tag.id
          ? `https://www.googletagmanager.com/gtag/js?id=${tag.id}`
          : null;
      if (!src) continue;
      const el = document.createElement("script");
      el.async = true;
      el.src = src;
      document.head.appendChild(el);
    }
  }, []);
  return null;
}
