"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CAPTCHA_ERROR,
  Captcha,
  captchaHeaders,
  isCaptchaError,
  resetCaptcha,
} from "@/components/auth/captcha";
import { authClient } from "@/lib/auth-client";
import { confirmAdvertiserSession } from "./actions";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const INPUT =
  "h-11 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 text-[13px] text-[#0F2340] outline-none transition-colors placeholder:text-[#9CA3AF] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]";
const LABEL = "mb-1.5 block text-[11px] font-semibold tracking-[0.04em] text-[#374151] uppercase";

export function AdvertiserLoginForm({ captcha }: { captcha?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");

    if (!EMAIL.test(email)) return setError("Enter a valid work email.");
    if (!password) return setError("Enter your password.");

    setBusy(true);
    const res = await authClient.signIn.email({
      email,
      password,
      fetchOptions: await captchaHeaders(form, captcha),
    });

    if (res.error) {
      resetCaptcha();
      setBusy(false);
      if ((res.error as { status?: number }).status === 429) {
        setError("Too many attempts. Please wait a minute and try again.");
        return;
      }
      setError(
        isCaptchaError(res.error.code)
          ? CAPTCHA_ERROR
          : (res.error.message ?? "Could not sign in. Please try again."),
      );
      return;
    }

    if ((res.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
      router.push("/login?2fa=1&next=%2Fadvertiser%2Fdashboard");
      return;
    }

    const allowed = await confirmAdvertiserSession();
    if (!allowed.ok) {
      await authClient.signOut().catch(() => undefined);
      resetCaptcha();
      setBusy(false);
      setError(allowed.error);
      return;
    }

    router.push("/advertiser/dashboard");
    router.refresh();
  }

  return (
    <div className="min-h-dvh bg-white text-[#0F2340]">
      <header className="border-b border-[#E5E7EB]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5" aria-label="LeadXMedia home">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F2340] text-[10px] font-bold tracking-[-0.04em] text-white">
              LX
            </span>
            <span className="leading-tight">
              <span className="block text-[14px] font-semibold tracking-[-0.02em] text-[#0F2340]">
                LeadXMedia
              </span>
              <span className="block text-[9px] font-semibold tracking-[0.14em] text-[#6B7280] uppercase">
                Advertiser
              </span>
            </span>
          </Link>
          <Link href="/advertiser/signup" className="text-[12px] font-medium text-[#2563EB] hover:underline">
            New advertiser? Apply here
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md px-4 py-14 sm:px-6">
        <p className="text-[11px] font-semibold tracking-[0.12em] text-[#2563EB] uppercase">
          Advertiser account
        </p>
        <h1 className="mt-2 text-[26px] leading-8 font-semibold tracking-[-0.03em] text-[#0F2340]">
          Login as Advertiser
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-[#6B7280]">
          Manage offers, budgets and publisher payouts from your advertiser dashboard.
        </p>

        <form onSubmit={onSubmit} className="mt-7 space-y-4" noValidate>
          {error ? (
            <div
              role="alert"
              className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-[12px] leading-5 font-medium text-[#B42318]"
            >
              {error}
            </div>
          ) : null}

          <div>
            <label htmlFor="advertiser-login-email" className={LABEL}>
              Work Email
            </label>
            <input
              id="advertiser-login-email"
              name="email"
              type="email"
              autoComplete="email"
              className={INPUT}
              placeholder="jane@company.com"
              required
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="advertiser-login-password"
                className="block text-[11px] font-semibold tracking-[0.04em] text-[#374151] uppercase"
              >
                Password
              </label>
              <Link href="/forgot" className="text-[11px] font-medium text-[#2563EB] hover:underline">
                Forgot Password
              </Link>
            </div>
            <input
              id="advertiser-login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              className={INPUT}
              placeholder="Your password"
              required
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#2563EB] px-6 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "Logging in" : "Login as Advertiser"}
          </button>

          <Captcha siteKey={captcha} />
        </form>

        <div className="mt-6 border-t border-[#F3F4F6] pt-4 text-[12px] text-[#6B7280]">
          <p>
            Publisher?{" "}
            <Link href="/login" className="font-medium text-[#2563EB] hover:underline">
              Go to /login
            </Link>
          </p>
          <p className="mt-1.5">
            New to LeadXMedia?{" "}
            <Link href="/advertiser/signup" className="font-medium text-[#2563EB] hover:underline">
              Apply as an Advertiser
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
