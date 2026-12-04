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
import { completeAdvertiserSignup } from "./actions";
import { COUNTRIES } from "./countries";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const INPUT =
  "h-11 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 text-[13px] text-[#0F2340] outline-none transition-colors placeholder:text-[#9CA3AF] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]";
const LABEL = "mb-1.5 block text-[11px] font-semibold tracking-[0.04em] text-[#374151] uppercase";
const HELP = "mt-1 text-[11px] leading-4 text-[#6B7280]";

const PROMOTE = ["Products", "GEOs", "Conversion", "Budget"] as const;

export function AdvertiserSignupForm({ captcha }: { captcha?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");
    const companyName = String(data.get("companyName") ?? "").trim();
    const website = String(data.get("website") ?? "").trim();
    const country = String(data.get("country") ?? "").trim();
    const phone = String(data.get("phone") ?? "").trim();
    const whatToPromote = data.getAll("promote").map(String);
    const terms = data.get("terms") === "on";

    if (name.length < 2) return setError("Enter your full name.");
    if (!EMAIL.test(email)) return setError("Enter a valid work email.");
    if (password.length < 10) return setError("Use a password with at least 10 characters.");
    if (companyName.length < 2) return setError("Enter your company name.");
    if (!website) return setError("Enter your website URL.");
    if (!country) return setError("Select your country.");
    if (phone.replace(/\D/g, "").length < 7) return setError("Enter a valid phone number.");
    if (!whatToPromote.length) return setError("Select at least one thing you want to promote.");
    if (!terms) return setError("Accept the Advertiser Terms, Refund and Fraud Policy to continue.");

    setBusy(true);
    const signup = await authClient.signUp.email({
      name,
      email,
      password,
      fetchOptions: await captchaHeaders(form, captcha),
    });

    if (signup.error) {
      resetCaptcha();
      const code = signup.error.code ?? "";
      const message = signup.error.message ?? "";
      setBusy(false);
      if (code === "USER_ALREADY_EXISTS" || /already exists/i.test(message)) {
        setError("Use different Work Email");
      } else if (isCaptchaError(code)) {
        setError(CAPTCHA_ERROR);
      } else {
        setError(message || "Could not create your account. Please try again.");
      }
      return;
    }

    const saved = await completeAdvertiserSignup({
      name,
      email,
      companyName,
      website,
      country,
      phone,
      whatToPromote,
    });

    if (!saved.ok) {
      await authClient.signOut().catch(() => undefined);
      resetCaptcha();
      setBusy(false);
      setError(saved.error);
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
          <Link href="/advertiser/login" className="text-[12px] font-medium text-[#2563EB] hover:underline">
            Already an advertiser? Login
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
        <p className="text-[11px] font-semibold tracking-[0.12em] text-[#2563EB] uppercase">
          Advertiser application
        </p>
        <h1 className="mt-2 text-[26px] leading-8 font-semibold tracking-[-0.03em] text-[#0F2340]">
          Apply as an Advertiser
        </h1>
        <p className="mt-2 max-w-2xl text-[13px] leading-6 text-[#6B7280]">
          Tell us about your company and what you want to promote. You can create offers and add
          funds after your website is verified.
        </p>

        <form onSubmit={onSubmit} className="mt-7 space-y-5" noValidate>
          {error ? (
            <div
              role="alert"
              className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-[12px] leading-5 font-medium text-[#B42318]"
            >
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="advertiser-name" className={LABEL}>
                Full Name
              </label>
              <input
                id="advertiser-name"
                name="name"
                autoComplete="name"
                className={INPUT}
                placeholder="Jane Cooper"
                required
              />
            </div>
            <div>
              <label htmlFor="advertiser-email" className={LABEL}>
                Work Email
              </label>
              <input
                id="advertiser-email"
                name="email"
                type="email"
                autoComplete="email"
                className={INPUT}
                placeholder="jane@company.com"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="advertiser-password" className={LABEL}>
              Password
            </label>
            <input
              id="advertiser-password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={10}
              className={INPUT}
              placeholder="At least 10 characters"
              required
            />
            <p className={HELP}>Use 10 or more characters.</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="advertiser-company" className={LABEL}>
                Company Name
              </label>
              <input
                id="advertiser-company"
                name="companyName"
                autoComplete="organization"
                className={INPUT}
                placeholder="Acme Media Ltd"
                required
              />
            </div>
            <div>
              <label htmlFor="advertiser-website" className={LABEL}>
                Website URL
              </label>
              <input
                id="advertiser-website"
                name="website"
                inputMode="url"
                className={INPUT}
                placeholder="example.com"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="advertiser-country" className={LABEL}>
                Country
              </label>
              <select id="advertiser-country" name="country" className={INPUT} defaultValue="" required>
                <option value="" disabled>
                  Select country
                </option>
                {COUNTRIES.map((country) => (
                  <option key={country.code} value={country.name}>
                    {country.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="advertiser-phone" className={LABEL}>
                Phone
              </label>
              <input
                id="advertiser-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                className={INPUT}
                placeholder="+1 555 000 0000"
                required
              />
            </div>
          </div>

          <fieldset>
            <legend className={LABEL}>What to Promote?</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PROMOTE.map((option) => (
                <label
                  key={option}
                  className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#D1D5DB] bg-white px-3 text-[12px] font-medium text-[#374151] transition-colors hover:bg-[#F9FAFB]"
                >
                  <input
                    type="checkbox"
                    name="promote"
                    value={option}
                    className="size-4 rounded border-[#D1D5DB] accent-[#2563EB]"
                  />
                  {option}
                </label>
              ))}
            </div>
            <p className={HELP}>Select every area you plan to promote.</p>
          </fieldset>

          <label className="flex items-start gap-2.5 rounded-lg border border-[#E5E7EB] bg-[#FCFCFD] px-3.5 py-3">
            <input
              type="checkbox"
              name="terms"
              className="mt-0.5 size-4 rounded border-[#D1D5DB] accent-[#2563EB]"
              required
            />
            <span className="text-[12px] leading-5 text-[#374151]">
              I agree to Advertiser Terms, Refund, Fraud Policy
            </span>
          </label>

          <div className="flex flex-col gap-3 border-t border-[#F3F4F6] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[12px] text-[#6B7280]">
              Publisher?{" "}
              <Link href="/signup" className="font-medium text-[#2563EB] hover:underline">
                Join here
              </Link>
            </p>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 items-center justify-center rounded-lg bg-[#2563EB] px-6 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Applying" : "Apply as Advertiser"}
            </button>
          </div>

          <Captcha siteKey={captcha} />
        </form>
      </main>
    </div>
  );
}
