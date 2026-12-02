import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import ContactPage from "./ContactPage";
import PricingPage from "./PricingPage";
import LegalDoc from "./LegalDoc";
import ScanGuidesIndex from "./ScanGuidesIndex";
import ScanGuidePage from "./ScanGuidePage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/contact/": ContactPage,
  "/pricing/": PricingPage,
  "/privacy/": LegalDoc,
  "/refund/": LegalDoc,
  "/scan-guides/": ScanGuidesIndex,
  "/scan-guides/fapiao/": ScanGuidePage,
  "/scan-guides/shenfen-zheng/": ScanGuidePage,
  "/scan-guides/zuoye/": ScanGuidePage,
  "/terms/": LegalDoc,
};

