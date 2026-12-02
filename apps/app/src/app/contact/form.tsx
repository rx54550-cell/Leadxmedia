"use client";

import { useState } from "react";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

type Errors = { name?: string; email?: string; message?: string };

/**
 * Validated contact form. Validation runs in the browser and again before the
 * mailto link is built, so "abc" can never be treated as an email address.
 * There is no hidden backend and no API key: the message opens in the user's
 * own mail app, which keeps the form honest and spam-free.
 */
export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("Publisher support");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState(false);

  const validate = (): Errors => {
    const next: Errors = {};
    if (name.trim().length < 2) next.name = "Please enter your name.";
    if (!EMAIL_RE.test(email.trim())) next.email = "Please enter a valid email address.";
    if (message.trim().length < 20) next.message = "Please write at least 20 characters.";
    return next;
  };

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const to = topic === "Report fraud" ? "report@leadxmedia.com" : "support@leadxmedia.com";
    const subject = encodeURIComponent(`[${topic}] Message from ${name.trim()}`);
    const body = encodeURIComponent(`${message.trim()}\n\nFrom: ${name.trim()} <${email.trim()}>`);
    setSent(true);
    window.location.href = `mailto:${to}?subject=${subject}&body=${body}`;
  };

  return (
    <form onSubmit={onSubmit} noValidate className="rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
      {sent ? (
        <p
          role="status"
          className="mb-5 rounded-xl border border-[#DCFCE7] bg-[#F0FDF4] px-4 py-3 text-[12.5px] leading-6 text-[#166534]"
        >
          Your email app should open with the message ready to send. If it does not, email
          support@leadxmedia.com directly.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-[12px] font-semibold text-[#0B1A33]">Your name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Your name"
            aria-invalid={Boolean(errors.name)}
            autoComplete="name"
            className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-[13.5px] text-[#0B1A33] outline-none placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]"
            placeholder="Alex Morgan"
          />
          {errors.name ? (
            <span role="alert" className="mt-1 block text-[11.5px] font-medium text-[#B91C1C]">
              {errors.name}
            </span>
          ) : null}
        </label>

        <label className="block">
          <span className="text-[12px] font-semibold text-[#0B1A33]">Email address</span>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            inputMode="email"
            aria-label="Email address"
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
            className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-[13.5px] text-[#0B1A33] outline-none placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]"
            placeholder="you@company.com"
          />
          {errors.email ? (
            <span role="alert" className="mt-1 block text-[11.5px] font-medium text-[#B91C1C]">
              {errors.email}
            </span>
          ) : null}
        </label>
      </div>

      <label className="mt-4 block">
        <span className="text-[12px] font-semibold text-[#0B1A33]">Topic</span>
        <select
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          aria-label="Topic"
          className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-[13.5px] text-[#0B1A33] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]"
        >
          <option>Publisher support</option>
          <option>Advertiser enquiry</option>
          <option>Payout question</option>
          <option>Report fraud</option>
        </select>
      </label>

      <label className="mt-4 block">
        <span className="text-[12px] font-semibold text-[#0B1A33]">Message</span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-label="Message"
          aria-invalid={Boolean(errors.message)}
          rows={5}
          className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-[13.5px] leading-6 text-[#0B1A33] outline-none placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]"
          placeholder="Tell us what you need. Include your account email and any offer or sub-ID if relevant."
        />
        {errors.message ? (
          <span role="alert" className="mt-1 block text-[11.5px] font-medium text-[#B91C1C]">
            {errors.message}
          </span>
        ) : null}
      </label>

      <button
        type="submit"
        aria-label="Send message"
        className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#1D4ED8] px-6 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#1E40AF] sm:w-auto"
      >
        Send message
      </button>
      <p className="mt-3 text-[11.5px] leading-5 text-[#94A3B8]">
        We never ask for your password. Never send passwords, private keys or one-time codes by email.
      </p>
    </form>
  );
}
