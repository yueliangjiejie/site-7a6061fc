import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import ContactPage from "./ContactPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RefundPage from "./RefundPage";
import TermsPage from "./TermsPage";
import ScanGuidesPage from "./ScanGuidesPage";
import ImageToPdfPage from "./ImageToPdfPage";
import VsCamScannerPage from "./VsCamScannerPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.
// Repair 2026-11-28 (maker decision on run_4890f646, item 6): the
// /scan-guides/ directory and its three detail pages are registered beside
// their page component in the same change; one component serves all four
// routes by route.path.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/contact/": ContactPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/terms/": TermsPage,
  "/scan-guides/": ScanGuidesPage,
  "/scan-guides/shenfen-zheng/": ScanGuidesPage,
  "/scan-guides/fapiao/": ScanGuidesPage,
  "/scan-guides/zuoye/": ScanGuidesPage,
  "/image-to-pdf/": ImageToPdfPage,
  "/vs-camscanner/": VsCamScannerPage,
};
