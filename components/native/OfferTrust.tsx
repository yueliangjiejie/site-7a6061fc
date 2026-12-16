"use client";

// 专业版卡旁的信任行（orq_rt1d0naqnx）：一行的退款条款链接，加上近 7 天
// 真实完成导出的次数。次数由站点自己的事件表经 /api/stats/weekly 返回，
// 不缓存、不编造：接口答不上来时这一行就不出现，0 就如实显示 0。
import { useEffect, useState } from "react";

export default function OfferTrust({
  refundPre,
  refundLinkLabel,
  weeklyPre,
  weeklyPost,
}: {
  refundPre: string;
  refundLinkLabel: string;
  weeklyPre: string;
  weeklyPost: string;
}) {
  const [weekly, setWeekly] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/stats/weekly", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: unknown) => {
        if (!alive || !data || typeof data !== "object") return;
        const count = (data as { count?: unknown }).count;
        if (typeof count === "number" && Number.isFinite(count)) setWeekly(count);
      })
      .catch(() => {
        /* 接口不可用就不显示统计行，绝不拿一个编造的数字顶上 */
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="offer-trust">
      <p>
        {refundPre}
        <a href="/refund/">{refundLinkLabel}</a>
      </p>
      {weekly !== null ? <p>{`${weeklyPre}${weekly}${weeklyPost}`}</p> : null}
    </div>
  );
}
