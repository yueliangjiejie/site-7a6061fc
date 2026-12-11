"use client";

// The contact form: posts to the site's own Worker (/api/contact), which
// stores the message in D1 and answers whether it was kept. The status line
// is the contract's element: <p data-shipsite-status role="status">.
import { useState } from "react";

export default function ContactForm() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus("正在发送…");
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
        setStatus("留言已收到并存档，我们会尽快回复。");
        form.reset();
      } else {
        setStatus(body.error ? `发送失败：${body.error}` : "发送失败，请稍后再试。");
      }
    } catch {
      setStatus("发送失败，请检查网络后重试。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="contact-form" data-shipsite-contact="" onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="contact-email">你的邮箱（用于回复）</label>
        <input id="contact-email" type="email" name="email" required placeholder="you@example.com" />
      </div>
      <div className="field textarea-field">
        <label htmlFor="contact-message">留言内容</label>
        <textarea
          id="contact-message"
          name="message"
          rows={6}
          required
          placeholder="请说明你遇到的问题或建议，尽量写清使用的功能、输入和期望结果。"
        />
      </div>
      <button type="submit" className="btn btn-primary btn-lg" aria-busy={busy}>
        {busy ? "正在发送…" : "发送留言"}
      </button>
      <p className="status-line" data-shipsite-status="" role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
