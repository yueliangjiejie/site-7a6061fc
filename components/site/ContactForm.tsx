"use client";

// The contact form: posts to the site's own Worker (/api/contact), which
// stores the message in D1 and answers whether it was kept. The status line
// is the contract's element: <p data-shipsite-status role="status">.
// Labels and status lines come from lib/ui-strings.ts, branched by the
// page's language, which ContactPage passes in.
import { useState } from "react";

import { uiStringsFor } from "@/lib/ui-strings";

export default function ContactForm({ language = "en" }: { language?: string }) {
  const t = uiStringsFor(language);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus(t.contactSending);
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && body.ok) {
        setStatus(t.contactSent);
        form.reset();
      } else {
        setStatus(body.error ? `${t.contactError} (${body.error})` : t.contactError);
      }
    } catch {
      setStatus(t.contactError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="contact-form" data-shipsite-contact="" onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="contact-email">{t.contactEmail}</label>
        <input id="contact-email" type="email" name="email" required placeholder={t.contactEmailPh} />
      </div>
      <div className="field textarea-field">
        <label htmlFor="contact-message">{t.contactMessage}</label>
        <textarea
          id="contact-message"
          name="message"
          rows={6}
          required
          placeholder={t.contactMessagePh}
        />
      </div>
      <button type="submit" className="btn btn-primary btn-lg" aria-busy={busy}>
        {busy ? t.contactSending : t.contactSubmit}
      </button>
      <p className="status-line" data-shipsite-status="" role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
