"use client";

// A route whose content is not in the site's default language sets the
// document language on the client; the root renderer stamps the site-wide
// default. The English home page uses this with lang="en".
import { useEffect } from "react";

export default function HtmlLang({ lang }: { lang: string }) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}
