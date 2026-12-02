"use client";

import { useState } from "react";

import { uiStringsFor } from "@/lib/ui-strings";

export default function ContactForm({ language }: { language: string }) {
  const t = uiStringsFor(language);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatus(t.contactSending ?? "正在发送…");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, message, page: window.location.pathname }),
      });
      const body = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (response.ok && body.ok) {
        setStatus(t.contactSent);
        setMessage("");
      } else {
        setStatus(body.error === "rate_limited" ? t.contactRate : t.contactFailed);
      }
    } catch {
      setStatus(t.contactFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="contact-form" data-shipsite-contact onSubmit={submit}>
      <div className="field-wrap no-arrow">
        <label className="field-label" htmlFor="contact-email">
          {t.contactEmailLabel}
        </label>
        <input
          className="field"
          id="contact-email"
          type="email"
          name="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <div className="field-wrap no-arrow">
        <label className="field-label" htmlFor="contact-message">
          {t.contactMessageLabel}
        </label>
        <textarea
          className="field textarea-field"
          id="contact-message"
          name="message"
          required
          rows={6}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>

      <button className="btn btn-primary" type="submit" aria-disabled={busy}>
        {busy ? t.contactSending : t.contactSubmit}
      </button>
      <p className="contact-status" data-shipsite-status role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
