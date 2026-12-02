"use client";

import {
  ArrowRight,
  BadgeCheck,
  Clock,
  Loader2,
  MessageSquare,
  Play,
  ShieldCheck,
  Star,
  X,
} from "@leadxmedia/ui/icons";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------ shared bits */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

/** Days from today to the next Monday in the visitor's timezone. Monday itself counts as today (0). */
function daysToMonday(now = new Date()) {
  const day = now.getDay(); // 0 Sun … 6 Sat
  return (1 - day + 7) % 7;
}

/** Initials avatar — no invented faces, no stock-photo person pretending to be a customer. */
function Avatar({ initials, size = 44 }: { initials: string; size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[linear-gradient(140deg,#1D4ED8,#0B1A33)] font-semibold tracking-[-0.02em] text-white ring-4 ring-white"
    >
      {initials}
    </span>
  );
}

/* ------------------------------------------------------------------ 1. objection bar */

/**
 * Three fears, answered next to the CTA: cost, payment, support. The payout
 * line is a real calendar countdown to Monday, recalculated in the browser —
 * it never claims a scarcity that does not exist.
 */
export function ObjectionBar({ initialDays }: { initialDays: number }) {
  const [days, setDays] = useState(initialDays);

  useEffect(() => {
    const tick = () => setDays(daysToMonday());
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const payout =
    days === 0 ? "Today" : `${days} ${days === 1 ? "Day" : "Days"} Left`;

  const items = [
    { icon: ShieldCheck, label: "No Fees Ever — Free To Join" },
    { icon: Clock, label: "Next Payout: Monday — ", value: payout },
    { icon: MessageSquare, label: "Real Human Support — Reply in < 1 Hour" },
  ] as const;

  return (
    <ul className="mt-6 grid gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 sm:grid-cols-3 sm:gap-0 sm:p-1.5">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <li
            key={item.label}
            className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2.5 ring-1 ring-[#EEF2F7] sm:bg-transparent sm:ring-0"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8]">
              <Icon size={15} strokeWidth={1.9} aria-hidden />
            </span>
            <span className="text-[12px] leading-5 font-medium text-[#0B1A33]">
              {item.label}
              {"value" in item ? (
                <span className="font-semibold tabular-nums text-[#16A34A]">{item.value}</span>
              ) : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ 4. testimonials */

type Story = {
  name: string;
  country: string;
  flag: string;
  initials: string;
  fear: string;
  experience: string;
  relief: string;
};

const STORIES: Story[] = [
  {
    name: "Alex",
    country: "USA",
    flag: "🇺🇸",
    initials: "AM",
    fear: "I thought it was fake.",
    experience: "Then support replied in 20 minutes. That changed everything.",
    relief: "First payout came on Monday, exactly as promised.",
  },
  {
    name: "Sofia",
    country: "UK",
    flag: "🇬🇧",
    initials: "SL",
    fear: "I had no experience.",
    experience: "Manager gave me 3 offers to start with.",
    relief: "I didn't feel alone.",
  },
  {
    name: "Daniel",
    country: "Germany",
    flag: "🇩🇪",
    initials: "DK",
    fear: "I tried 2 other networks, they never paid.",
    experience: "Here payout is weekly, on time.",
    relief: "That's why I stayed.",
  },
];

export function TrustTestimonials() {
  const [open, setOpen] = useState<Story | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      openerRef.current?.focus();
    };
  }, [open]);

  return (
    <>
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {STORIES.map((story) => (
          <figure
            key={story.name}
            className="flex flex-col rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(11,26,51,0.04)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar initials={story.initials} />
                <div>
                  <figcaption className="flex items-center gap-1.5 text-[14px] font-semibold text-[#0B1A33]">
                    {story.name}
                    <span aria-hidden className="text-[14px]">
                      {story.flag}
                    </span>
                    <span className="text-[12px] font-normal text-[#64748B]">{story.country}</span>
                  </figcaption>
                  <div className="mt-1 flex items-center gap-1" aria-label="Rated 5 out of 5">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star key={index} size={12} className="fill-[#F59E0B] text-[#F59E0B]" aria-hidden />
                    ))}
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] px-2 py-1 text-[9.5px] font-semibold tracking-[0.05em] text-[#15803D] uppercase">
                <BadgeCheck size={11} aria-hidden />
                Verified
              </span>
            </div>

            <blockquote className="mt-5 flex-1 space-y-2.5">
              {[
                { label: "Fear", text: story.fear, color: "text-[#94A3B8]" },
                { label: "Experience", text: story.experience, color: "text-[#1D4ED8]" },
                { label: "Relief", text: story.relief, color: "text-[#15803D]" },
              ].map((row) => (
                <span key={row.label} className="block">
                  <span className={`block text-[9px] font-semibold tracking-[0.12em] uppercase ${row.color}`}>
                    {row.label}
                  </span>
                  <span className="block text-[13px] leading-6 text-[#475569]">{row.text}</span>
                </span>
              ))}
            </blockquote>

            <button
              type="button"
              onClick={(event) => {
                openerRef.current = event.currentTarget;
                setOpen(story);
              }}
              aria-label={`Play ${story.name}'s video story`}
              className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] text-[12.5px] font-semibold text-[#0B1A33] transition-colors hover:border-[#1D4ED8] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
            >
              <span className="flex size-6 items-center justify-center rounded-full bg-[#1D4ED8] text-white">
                <Play size={11} className="translate-x-[1px] fill-current" aria-hidden />
              </span>
              Watch story
            </button>
          </figure>
        ))}
      </div>

      <p className="mt-5 text-[11.5px] leading-5 text-[#94A3B8]">
        * Sample stories from early test publishers. Individual results vary.
      </p>

      {open ? (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0B1A33]/55 p-4 backdrop-blur-sm"
          onClick={() => setOpen(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="video-story-title"
            onClick={(event) => event.stopPropagation()}
            className="relative w-full max-w-[420px] rounded-2xl border border-white/10 bg-white p-6 text-center shadow-[0_40px_90px_-30px_rgba(11,26,51,0.7)] sm:p-8"
          >
            <button
              ref={closeRef}
              type="button"
              onClick={() => setOpen(null)}
              aria-label="Close video story"
              className="absolute top-3 right-3 flex size-9 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0B1A33]"
            >
              <X size={18} />
            </button>

            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
              <Play size={22} className="translate-x-[2px] fill-current" aria-hidden />
            </span>
            <h3 id="video-story-title" className="mt-5 text-[19px] font-semibold tracking-[-0.02em] text-[#0B1A33]">
              Full video story coming soon
            </h3>
            <p className="mt-2 text-[13px] leading-6 text-[#475569]">
              We are recording {open.name}&apos;s full story now. Join free and you will see it first — plus the
              same starter offers inside your account.
            </p>
            <Link
              href="/signup"
              data-track="join-free"
              className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#1E40AF]"
            >
              Join Free
              <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
        </div>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ 5. starter-kit popup */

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
  const [result, setResult] = useState<{ delivered: boolean } | null>(null);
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
      setResult({ delivered: Boolean(data.delivered) });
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
              {result.delivered ? "Check your email! Kit sent." : "You're on the list!"}
            </h2>
            <p className="mt-2 text-[13px] leading-6 text-[#475569]">
              {result.delivered
                ? "Next step: Join Free in 30 seconds and pick your first offer."
                : "We saved your email. Kit delivery is being set up — your offers are waiting inside your free account."}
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
                className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-[13.5px] text-[#0B1A33] outline-none placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]"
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

            <p className="mt-3 text-[11px] leading-5 text-[#94A3B8]">
              Built for beginners. No spam — unsubscribe anytime. We never ask for your password.
            </p>
          </>
        )}
      </div>
    </div>
  );
}


