"use client";

// /pricing/'s price_view — the selling funnel's first price moment. The
// pricing page itself stays a server component; this null-rendering client
// child fires the event once per page view, on the client only, wrapped in
// the analytics helper's own guards so it never blocks the page.
import { useEffect, useRef } from "react";
import { track } from "@/lib/analytics";

export default function PriceViewTracker() {
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    track("price_view", { page: "pricing" });
  }, []);
  return null;
}
