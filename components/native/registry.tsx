import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import ContactPage from "./ContactPage";
import ImageToPdfPage from "./ImageToPdfPage";
import PricingPage from "./PricingPage";
import LegalDoc from "./LegalDoc";
import ScanGuidesPage from "./ScanGuidesPage";
import GuidePage from "./GuidePage";
import VsCamScannerPage from "./VsCamScannerPage";
import OcrPage from "./OcrPage";
import ShoujiSaomiaoPage from "./ShoujiSaomiaoPage";
import AboutPage from "./AboutPage";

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
  "/image-to-pdf/": ImageToPdfPage,
  "/pricing/": PricingPage,
  "/privacy/": LegalDoc,
  "/refund/": LegalDoc,
  "/scan-guides/": ScanGuidesPage,
  "/scan-guides/adobe-scan/": GuidePage,
  "/scan-guides/camscanner/": GuidePage,
  "/scan-guides/document-scanner/": GuidePage,
  "/scan-guides/fapiao/": GuidePage,
  "/scan-guides/hetong/": GuidePage,
  "/scan-guides/jscanify/": GuidePage,
  "/scan-guides/scanbot-sdk/": GuidePage,
  "/scan-guides/shenfen-zheng/": GuidePage,
  "/scan-guides/zuoye/": GuidePage,
  "/terms/": LegalDoc,
  "/vs-camscanner/": VsCamScannerPage,
  "/ocr/": OcrPage,
  "/shouji-saomiao/": ShoujiSaomiaoPage,
  "/about/": AboutPage,
  "/free-no-watermark/": GuidePage,
};

