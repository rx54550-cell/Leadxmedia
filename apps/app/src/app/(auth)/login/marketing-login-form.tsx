"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "@/components/auth/auth-enter.module.css";
import {
  CAPTCHA_ERROR,
  Captcha,
  captchaHeaders,
  isCaptchaError,
  resetCaptcha,
} from "@/components/auth/captcha";
import { authClient } from "@/lib/auth-client";

type Social = "google" | "github";

const INPUT =
  "h-12 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-[14px] text-[#0F172A] shadow-[inset_0_1px_2px_rgba(11,26,51,0.03)] transition-colors placeholder:text-[#94A3B8] focus:border-[#16A34A] focus:ring-4 focus:ring-[#16A34A]/10 focus:outline-none";

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-[18px] shrink-0" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function Eye({ open }: { open: boolean }) {
  return open ? (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M3 3l18 18" strokeLinecap="round" />
      <path
        d="M10.6 10.7a2 2 0 002.7 2.7M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 9 4.5 9 7 0 .8-.6 1.9-1.7 3M6.6 6.8C4.4 8.2 3 10.2 3 12c0 2.5 3.8 7 9 7 1.4 0 2.7-.3 3.8-.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M3 12s3.8-7 9-7 9 7 9 7-3.8 7-9 7-9-7-9-7z" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/**
 * The public login page for the main app. Program partners keep their existing portal form, so
 * this only handles email/password (and the optional second step for two-factor accounts).
 */
export function MarketingLoginForm({
  next,
  twoFactor,
  social,
  initialError,
  notice,
  captcha,
  via,
}: {
  next: string;
  twoFactor: boolean;
  social: Social[];
  initialError: string | null;
  notice?: string | null;
  captcha?: string;
  via?: string;
}) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [loading, setLoading] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const form = e.currentTarget;
    const f = new FormData(form);
    const res = twoFactor
      ? await authClient.twoFactor.verifyTotp({ code: String(f.get("code")), trustDevice: true })
      : await authClient.signIn.email({
          email: String(f.get("email")),
          password: String(f.get("password")),
          fetchOptions: await captchaHeaders(form, captcha),
        });
    setLoading(false);
    if (res.error) {
      resetCaptcha();
      if ((res.error as { status?: number }).status === 429) {
        setError("Too many attempts. Please wait a minute and try again.");
        return;
      }
      setError(
        isCaptchaError(res.error.code) ? CAPTCHA_ERROR : (res.error.message ?? "Could not sign in"),
      );
      return;
    }
    if (!twoFactor && (res.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
      router.push(`/login?2fa=1&next=${encodeURIComponent(next)}`);
      return;
    }
    const legacyApp = next === "/app" || next.startsWith("/app/");
    const dest = next && next !== "/dashboard" && !legacyApp ? next : "/dashboard";
    router.push(dest);
    router.refresh();
  }

  async function onGoogle() {
    if (!social.includes("google")) return;
    setGoogleBusy(true);
    if (via) {
      window.location.assign(`${via}/login?next=${encodeURIComponent(next)}`);
      return;
    }
    const res = await authClient.signIn.social({
      provider: "google",
      callbackURL: next,
      newUserCallbackURL: next === "/app" ? "/onboarding" : next,
      errorCallbackURL: "/login",
    });
    if (res.error) {
      setGoogleBusy(false);
      setError(res.error.message ?? "Google sign-in could not start. Try email instead.");
    }
  }

  return (
    <div className={styles.enter}>
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[9.5px] font-semibold tracking-[0.12em] text-[#1D4ED8] uppercase">
          <span className="size-1.5 rounded-full bg-[#3B82F6]" aria-hidden />
          Welcome back
        </span>
        <h2 className="mt-4 text-[26px] leading-[1.1] font-semibold tracking-[-0.04em] text-[#0B1A33] sm:text-[29px]">
          {twoFactor ? "Two-factor code" : "Log in to your account"}
        </h2>
        <p className="mt-1.5 text-[13px] leading-5 text-[#64748B]">
          {twoFactor
            ? "Enter the 6-digit code from your authenticator app."
            : "Your offers, stats and payouts are right where you left them."}
        </p>
      </div>

      {notice && !error ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-[11.5px] leading-5 text-[#1E40AF]"
        >
          {notice}
        </p>
      ) : null}

      <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4">
        {twoFactor ? (
          <label htmlFor="login-code" className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-[#334155]">Code</span>
            <input
              id="login-code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              autoFocus
              placeholder="123456"
              className={`${INPUT} font-mono tracking-[0.3em]`}
            />
          </label>
        ) : (
          <>
            <label htmlFor="login-email" className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-[#334155]">Email address</span>
              <input
                id="login-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                placeholder="you@example.com"
                className={INPUT}
              />
            </label>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="login-password" className="text-[12px] font-semibold text-[#334155]">
                  Password
                </label>
                <Link
                  href="/forgot"
                  className="text-[11px] font-semibold text-[#15803D] hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="Your password"
                  className={`${INPUT} pr-12`}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-controls="login-password"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-1 right-1 grid w-10 place-items-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                >
                  <Eye open={showPassword} />
                </button>
              </div>
            </div>

            <Captcha siteKey={captcha} />
          </>
        )}

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[11.5px] leading-5 text-[#B91C1C]"
          >
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 text-[14.5px] font-semibold text-white shadow-[0_14px_30px_-16px_rgba(21,128,61,0.9)] transition-colors hover:bg-[#166534] focus:ring-4 focus:ring-[#15803D]/25 focus:outline-none disabled:pointer-events-none disabled:opacity-60"
        >
          {loading ? (
            <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          ) : twoFactor ? (
            "Verify"
          ) : (
            "Login"
          )}
        </button>
      </form>

      {!twoFactor && social.includes("google") ? (
        <>
          <div className="my-4 flex items-center gap-3 text-[10px] font-medium tracking-[0.08em] text-[#94A3B8] uppercase">
            <span className="h-px flex-1 bg-[#E2E8F0]" />
            Or continue with Google
            <span className="h-px flex-1 bg-[#E2E8F0]" />
          </div>
          <button
            type="button"
            onClick={onGoogle}
            disabled={googleBusy}
            className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-[13px] font-semibold text-[#0B1A33] transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC] disabled:pointer-events-none disabled:opacity-60"
          >
            {googleBusy ? (
              <span className="size-4 animate-spin rounded-full border-2 border-[#CBD5E1] border-t-[#0B1A33]" />
            ) : (
              <GoogleMark />
            )}
            Continue with Google
          </button>
        </>
      ) : null}

      <div className="mt-5 border-t border-[#EEF2F7] pt-4">
        <p className="text-center text-[11px] text-[#64748B]">
          <Link href="/advertiser/login" className="font-semibold text-[#15803D] hover:underline">
            Advertiser? Login here
          </Link>
        </p>
        <p className="mt-2 text-center text-[12px] text-[#64748B]">
          {twoFactor ? (
            <Link href="/login" className="font-semibold text-[#15803D] hover:underline">
              Back to login
            </Link>
          ) : (
            <>
              Don&apos;t have account?{" "}
              <Link href="/signup" className="font-semibold text-[#15803D] hover:underline">
                Create Free Account
              </Link>
            </>
          )}
        </p>
        <p className="mt-2 text-center text-[10.5px] text-[#94A3B8]">
          🔒 We never ask for your password by email, chat or phone.
        </p>
      </div>
    </div>
  );
}
