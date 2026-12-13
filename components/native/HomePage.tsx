// The home page: the tool in its approved first screen (h1 and the tool
// card on the first screen, the one-sentence lead below the card), then the
// page's sections in content order. This route is the English "Scan PDF
// Online" edition, so it carries its own chrome config, header labels and
// document language instead of the site's Chinese defaults.
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import type { ChromeLabels } from "../site/SiteChrome";
import type { ChromeConfig } from "../site/chrome-config";
import HtmlLang from "../site/HtmlLang";
import ScanStudio from "./ScanStudio";
import OcrCard from "./OcrCard";
import { CopyTable, FaqList, Rich } from "./parts";
import type { NativeRouteProps } from "./registry";
import type { PageSection } from "@/lib/content";

const EN_CHROME: ChromeConfig = {
  brandName: "Scan PDF Online",
  brandLogo: "/brand/logo.svg",
  nav: [
    { label: "Home", href: "/" },
    { label: "Guides", href: "/scan-guides/" },
    { label: "Pricing", href: "/pricing/" },
    { label: "About", href: "/about/" },
  ],
  footerGroups: [
    {
      title: "Tools",
      links: [
        { label: "Online scanner", href: "/" },
        { label: "Images to PDF", href: "/image-to-pdf/" },
        { label: "Pro pricing", href: "/pricing/" },
      ],
    },
    {
      title: "Scanning guides",
      links: [
        { label: "Guide index", href: "/scan-guides/" },
        { label: "Scan documents with your phone", href: "/shouji-saomiao/" },
        { label: "Free no-watermark scanning", href: "/free-no-watermark/" },
        { label: "OCR text recognition", href: "/ocr/" },
        { label: "ID card scans", href: "/scan-guides/shenfen-zheng/" },
        { label: "Invoice scans", href: "/scan-guides/fapiao/" },
        { label: "Homework scans", href: "/scan-guides/zuoye/" },
        { label: "Contract scans", href: "/scan-guides/hetong/" },
        { label: "Scanner app reviews", href: "/scan-guides/camscanner/" },
      ],
    },
    {
      title: "Compare & support",
      links: [
        { label: "CamScanner comparison", href: "/vs-camscanner/" },
        { label: "About", href: "/about/" },
        { label: "Contact", href: "/contact/" },
        { label: "Privacy policy", href: "/privacy/" },
        { label: "Terms of service", href: "/terms/" },
        { label: "Refund policy", href: "/refund/" },
      ],
    },
  ],
  footerNote:
    "Scan PDF Online is an independently run free web tool, unaffiliated with CamScanner, Adobe Scan or other scanner apps. Free processing happens on your own device; Pro is billed as a subscription you can cancel anytime — see the refund policy.",
};

const EN_LABELS: Partial<ChromeLabels> = {
  skip: "Skip to main content",
  brandHome: "home",
  navAria: "Site navigation",
  menuOpen: "Open menu",
  menuClose: "Close menu",
};

const CASE_IMAGES: Record<string, { src: string; alt: string }> = {
  "ID documents": { src: "/images/id-photo.jpg", alt: "An ID document page laid flat on a light desk" },
  "Receipts & invoices": { src: "/images/receipts-flatlay.jpg", alt: "Several invoices and receipts laid out flat" },
  "Homework & notes": { src: "/images/homework-page.jpg", alt: "A handwritten homework page" },
  "Merge images into one PDF": { src: "/images/paper-stack.jpg", alt: "A stack of paper documents" },
};

function Section({ s }: { s: PageSection }) {
  return (
    <section id={s.id} className="section">
      <div className="container section-inner">
        <h2>{s.title}</h2>
        {s.body ? <p className="section-body"><Rich text={s.body} /></p> : null}
        {s.steps ? (
          <div className="steps-grid">
            {s.steps.map((step, i) => (
              <div className="step" key={step.title}>
                <span className="step-num" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3>{step.title}</h3>
                <p><Rich text={step.body} /></p>
              </div>
            ))}
          </div>
        ) : null}
        {s.items ? (
          s.id === "use-cases" ? (
            <div className="case-grid">
              {s.items.map((item) => {
                const img = CASE_IMAGES[item.title];
                return (
                  <div className="case" key={item.title}>
                    {img ? (
                      <figure>
                        <img src={img.src} alt={img.alt} loading="lazy" />
                      </figure>
                    ) : null}
                    <h3>{item.title}</h3>
                    <p><Rich text={item.body} /></p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="privacy-grid">
              {s.items.map((item) => (
                <div className="step" key={item.title}>
                  <span className="step-mark" aria-hidden="true">✓</span>
                  <h3>{item.title}</h3>
                  <p><Rich text={item.body} /></p>
                </div>
              ))}
            </div>
          )
        ) : null}
        {s.table ? <CopyTable table={s.table} /> : null}
      </div>
    </section>
  );
}

export default function HomePage({ content }: NativeRouteProps) {
  return (
    <>
      <HtmlLang lang="en" />
      <div className="band">
        <SiteHeader config={EN_CHROME} labels={EN_LABELS} />
        <div className="container hero-col">
          <h1>{content.h1}</h1>
          <div className="hero-tool" id="scan-tool">
            <ScanStudio language="en" />
          </div>
          <p className="lede"><Rich text={content.heroText} /></p>
        </div>
      </div>
      <main id="main" className="after home">
        {content.sections.map((s) => (
          <Section key={s.id} s={s} />
        ))}
        <section id="ocr-tool" className="section">
          <div className="container section-inner">
            <h2>Text recognition</h2>
            <OcrCard language="en" />
          </div>
        </section>
        {content.faq && content.faq.length > 0 ? (
          <section id="faq" className="section">
            <div className="container section-inner narrow">
              <h2>Frequently asked questions</h2>
              <FaqList faq={content.faq} />
            </div>
          </section>
        ) : null}
        <section className="section closing" aria-label="Get started">
          <div className="container closing-inner">
            <h2>Scan a page now</h2>
            <p className="section-body">
              <Rich text={content.ctas.find((c) => c.primary)?.label ?? "Start scanning"} />
            </p>
            <a className="btn btn-primary btn-lg" href="#scan-tool">
              Back to the scanner
            </a>
            <p className="example-credit">
              <time dateTime={content.dateModified ?? "2026-12-13"}>Content last reviewed: {content.dateModified ?? "2026-12-13"}</time>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={EN_CHROME} />
    </>
  );
}
