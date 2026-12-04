"use client";

import {
  ArrowRight,
  BadgeCheck,
  Loader2,
  MessageSquare,
  X,
} from "@leadxmedia/ui/icons-marketing";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

const SEEN_KEY = "lxm-starter-kit-seen";

/**
 * Reciprocity popup: one email field, shown at most once per browser, after 25
 * seconds or on exit intent. The address is posted to /api/starter-kit, which
 * stores it and sends the kit; the success copy only says "sent" when the mail
 * transport confirmed delivery.
 */
export function StarterKitPopup() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState(""); // honeypot
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: true } | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let seen = false;
    try {
      seen = window.localStorage.getItem(SEEN_KEY) === "1";
    } catch {
      seen = false;
    }
    // ?kit=1 opens the popup immediately so the team can screenshot or QA it.
    // Normal visitors never carry that parameter and still see it at most once.
    const preview = new URLSearchParams(window.location.search).get("kit") === "1";
    if (seen && !preview) return;

    let fired = false;
    const show = () => {
      if (fired) return;
      fired = true;
      try {
        window.localStorage.setItem(SEEN_KEY, "1");
      } catch {
        // storage blocked: still show this once, per page view
      }
      setOpen(true);
    };

    const timer = window.setTimeout(show, preview ? 300 : 25_000);
    const onExit = (event: MouseEvent) => {
      if (event.relatedTarget || event.clientY > 8) return;
      window.clearTimeout(timer);
      show();
    };
    document.addEventListener("mouseout", onExit);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mouseout", onExit);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    emailRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const clean = email.trim();
    if (!EMAIL_RE.test(clean)) {
      setError("Please enter a valid email address.");
      return;
    }

    setSending(true);
    try {
      const response = await fetch("/api/starter-kit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: clean, company }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        delivered?: boolean;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        return;
      }
      setResult({ ok: true });
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0B1A33]/45 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="starter-kit-title"
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-[440px] rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_40px_90px_-30px_rgba(11,26,51,0.7)] sm:p-7"
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close starter kit popup"
          className="absolute top-3 right-3 flex size-9 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0B1A33]"
        >
          <X size={18} />
        </button>

        {result ? (
          <div className="py-2 text-center" role="status" aria-live="polite">
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#F0FDF4] text-[#16A34A]">
              <BadgeCheck size={26} aria-hidden />
            </span>
            <h2 id="starter-kit-title" className="mt-4 text-[21px] leading-tight font-semibold tracking-[-0.025em] text-[#0B1A33]">
              Check your email! Kit sent.
            </h2>
            <p className="mt-2 text-[13px] leading-6 text-[#475569]">
              Next step: Join Free in 30 seconds and pick your first offer. If it does not arrive in two
              minutes, check your spam folder.
            </p>
            <Link
              href="/signup"
              data-track="join-free"
              className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#1E40AF]"
            >
              Join Free in 30 Seconds
              <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
        ) : (
          <>
            <span className="flex size-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
              <MessageSquare size={20} strokeWidth={1.9} aria-hidden />
            </span>
            <h2 id="starter-kit-title" className="mt-4 pr-8 text-[22px] leading-tight font-semibold tracking-[-0.03em] text-[#0B1A33]">
              Wait! Get The Free Starter Kit
            </h2>
            <p className="mt-2 text-[13px] leading-6 text-[#475569]">
              The 5 Offers That Pay $10+ + 1 Page TikTok Script — Free PDF. No spam.
            </p>

            <form onSubmit={submit} noValidate className="mt-5">
              {/* honeypot: hidden from people, tempting to bots */}
              <input
                type="text"
                name="company"
                value={company}
                onChange={(event) => setCompany(event.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />
              <label htmlFor="starter-kit-email" className="sr-only">
                Email address
              </label>
              <input
                ref={emailRef}
                id="starter-kit-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                aria-invalid={Boolean(error)}
                className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-[13.5px] text-[#0B1A33] outline-none placeholder:text-[#64748B] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]"
              />
              {error ? (
                <p role="alert" className="mt-2 text-[11.5px] font-medium text-[#B91C1C]">
                  {error}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={sending}
                className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {sending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
                {sending ? "Sending…" : "Send My Free Kit"}
              </button>
            </form>

            <p className="mt-3 text-[11px] leading-5 text-[#64748B]">
              Built for beginners. No spam — unsubscribe anytime. We never ask for your password.
            </p>
          </>
        )}
      </div>
    </div>
  );
}


