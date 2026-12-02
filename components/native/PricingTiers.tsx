"use client";

import { useState } from "react";

import { uiStringsFor } from "@/lib/ui-strings";

/** The pricing contract's numbers live here, in the site's own code: the free
 *  tier, the monthly plan and the yearly plan (billed yearly, shown as its
 *  monthly equivalent). The billing toggle opens on monthly, the contract's
 *  price_display default. Sales are paused until the owner opens checkout, so
 *  the call to action states that instead of linking to a checkout. */
const FREE = {
  id: "free",
  name: "免费",
  priceLine: "$0",
  lead: "手机拍的纸张，在本机裁好、导出。",
  specs: ["找纸边、拉直、自动增强", "导出无水印 PDF / 逐页 JPG", "不限页数，不注册"],
};

const PRO = {
  monthly: { price: 3.99, unit: "/月" },
  yearly: { price: 39.99, pricePerMonth: 3.33, savePct: 17 },
  lead: "每月 300 页高精度中文识别，报账和交作业不用再手打。",
  specs: ["免费层的全部功能", "每月 300 页高精度中文识别", "识别结果可编辑、可复制"],
};

export default function PricingTiers({ language }: { language: string }) {
  const t = uiStringsFor(language);
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");
  const yearly = billing === "yearly";

  return (
    <div className="pricing">
      <div className="billing-toggle" role="group" aria-label="计费周期">
        <button
          type="button"
          className="billing-option"
          aria-pressed={!yearly}
          onClick={() => setBilling("monthly")}
        >
          {t.billingMonthly}
        </button>
        <button
          type="button"
          className="billing-option"
          aria-pressed={yearly}
          onClick={() => setBilling("yearly")}
        >
          {t.billingYearly}
        </button>
      </div>

      <div className="pricing-tiers">
        <section className="tier-card" aria-labelledby="tier-free">
          <h2 className="tier-name" id="tier-free">
            {FREE.name}
          </h2>
          <p className="tier-lead">{FREE.lead}</p>
          <p className="tier-price">
            <span className="price-big">{FREE.priceLine}</span>
          </p>
          <ul className="tier-specs">
            {FREE.specs.map((spec) => (
              <li key={spec}>{spec}</li>
            ))}
          </ul>
          <p className="tier-cta-note">不用注册，打开页面就能用。</p>
        </section>

        <section className="tier-card tier-featured" aria-labelledby="tier-pro">
          <p className="tier-tag">{t.recommended}</p>
          <h2 className="tier-name" id="tier-pro">
            专业版
          </h2>
          <p className="tier-lead">{PRO.lead}</p>
          <p className="tier-price">
            <span className="price-big">
              ${yearly ? PRO.yearly.pricePerMonth.toFixed(2) : PRO.monthly.price.toFixed(2)}
            </span>
            <span className="price-unit">/月</span>
          </p>
          <p className="tier-sub">
            {yearly
              ? `${t.billedYearly(PRO.yearly.price)} · 省 ${PRO.yearly.savePct}%`
              : "按月计费，随时取消"}
          </p>
          <ul className="tier-specs">
            {PRO.specs.map((spec) => (
              <li key={spec}>{spec}</li>
            ))}
          </ul>
          <p className="tier-cta-note" data-shipsite-plan-note>
            {t.salesPaused}
          </p>
        </section>
      </div>
    </div>
  );
}
