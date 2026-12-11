"use client";

// The site's page-view report: one page_view per page view, with entrance on
// the tab's first view (lib/analytics.ts). Mounted once in the root layout so
// every page — native, article or legal — reports its visit to the Worker.
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackPageView } from "@/lib/analytics";

export default function PageViewTracker() {
  const pathname = usePathname();
  useEffect(() => {
    trackPageView();
  }, [pathname]);
  return null;
}
