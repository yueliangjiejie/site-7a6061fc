"use client";

// The contact form: posts to the site's own Worker (/api/_site/contact),
// which stores the message in D1 and answers; the status line reports the
// outcome. Email + message are the only required fields.
import { useState, type FormEvent } from "react";
import { uiStringsFor } from "@/lib/ui-strings";

export default function ContactForm({ language }: { language: string }) {
  const t = uiStringsFor(language);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState(t.contactIdle);
  const [sending, setSending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setStatus(t.contactSending);
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, message, path: window.location.pathname }),
      });
      if (res.ok) {
        setStatus(t.contactSent);
        setMessage("");
      } else if (res.status === 429) {
        setStatus(t.contactRate);
      } else {
        setStatus(t.contactError);
      }
    } catch {
      setStatus(t.contactError);
    } finally {
      setSending(false);
    }
  };

  return (
    <form className="contact-form" data-shipsite-contact="" onSubmit={submit}>
      <label className="field-row">
        <span>{t.contactEmail}</span>
        <input
          className="field"
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder={t.contactEmailPh}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label className="field-row">
        <span>{t.contactMessage}</span>
        <textarea
          className="field textarea-field"
          name="message"
          required
          rows={7}
          placeholder={t.contactMessagePh}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>
      <div className="contact-submit-row">
        <button className="btn btn-primary" type="submit" disabled={sending}>
          {t.contactSubmit}
        </button>
      </div>
      <p className="contact-status" data-shipsite-status="" role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
