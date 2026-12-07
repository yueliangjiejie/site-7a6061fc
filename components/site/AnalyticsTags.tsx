// The owner's measurement, mounted once per page by app/layout.tsx.
// It renders nothing unless this is a production build and the owner has
// analytics tags in lib/site-config.json (see .shipsite/plan/owner-accounts.md).
import { siteConfig } from "@/lib/site-config";

type Tag = { id?: string; src?: string; placement?: string };

export default function AnalyticsTags() {
  if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return null;
  const tags = (siteConfig as unknown as { analyticsTags?: Tag[] }).analyticsTags;
  if (!Array.isArray(tags) || tags.length === 0) return null;
  return (
    <>
      {tags.map((tag, i) =>
        tag.src ? (
          // eslint-disable-next-line @next/next/no-sync-scripts
          <script key={i} async src={tag.src} />
        ) : tag.id ? (
          <script key={i} async src={`https://www.googletagmanager.com/gtag/js?id=${tag.id}`} />
        ) : null
      )}
    </>
  );
}
