"use client";

import { ArrowRight, Check, ShieldCheck } from "@leadxmedia/ui/icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import styles from "@/components/auth/auth-enter.module.css";
import {
  CAPTCHA_ERROR,
  Captcha,
  captchaHeaders,
  isCaptchaError,
  resetCaptcha,
} from "@/components/auth/captcha";
import { authClient } from "@/lib/auth-client";
import { type SignupRole, claimSignupReferral, saveSignupRole } from "./actions";

type SignupSocial = "google" | "facebook";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STRENGTH_LABEL = ["Weak", "Good", "Strong"] as const;

const INPUT =
  "h-12 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-[14px] text-[#0F172A] shadow-[inset_0_1px_2px_rgba(11,26,51,0.03)] transition-colors placeholder:text-[#94A3B8] focus:border-[#16A34A] focus:ring-4 focus:ring-[#16A34A]/10 focus:outline-none";
const INPUT_ERROR =
  "h-12 w-full rounded-xl border border-[#FCA5A5] bg-white px-3.5 text-[14px] text-[#0F172A] shadow-[inset_0_1px_2px_rgba(11,26,51,0.03)] transition-colors placeholder:text-[#94A3B8] focus:border-[#DC2626] focus:ring-4 focus:ring-[#DC2626]/10 focus:outline-none";

function passwordStrength(password: string) {
  if (!password) return 0;
  let score = 1;
  if (password.length >= 8) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  return Math.min(3, score);
}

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

/** Step 1 asks only for an email, so the first ask is small. Step 2 appears in place, no reload. */
export function SignupForm({
  email: initialEmail,
  social,
  captcha,
  via,
  role,
  referrer,
}: {
  email: string;
  social: SignupSocial[];
  captcha?: string;
  via?: string;
  role: SignupRole;
  referrer?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState(initialEmail);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [terms, setTerms] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const honeypot = useRef<HTMLInputElement>(null);

  const home = role === "advertiser" ? "/advertiser/dashboard" : "/dashboard";
  const strength = passwordStrength(password);
  const strengthColor =
    strength === 1 ? "#DC2626" : strength === 2 ? "#D97706" : strength === 3 ? "#16A34A" : "#E2E8F0";

  useEffect(() => {
    if (step === 2) nameRef.current?.focus();
  }, [step]);

  function goToStepTwo() {
    const value = email.trim();
    if (!EMAIL.test(value)) {
      setEmailError("Enter valid email");
      return;
    }
    setEmail(value);
    setEmailError(null);
    setFormError(null);
    setStep(2);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    if (step === 1) {
      goToStepTwo();
      return;
    }
    // Bots fill every field they find; people never see this one.
    if (honeypot.current?.value) return;
    if (!name.trim()) {
      setNameError("Enter your full name");
      return;
    }
    if (password.length < 8) {
      setPasswordError("Password must be at least 8 characters");
      return;
    }
    if (!terms) return;

    setNameError(null);
    setPasswordError(null);
    setLoading(true);
    const res = await authClient.signUp.email({
      name: name.trim(),
      email,
      password,
      fetchOptions: await captchaHeaders(e.currentTarget, captcha),
    });

    if (res.error) {
      setLoading(false);
      resetCaptcha();
      const status = (res.error as { status?: number }).status;
      if (status === 429) {
        setFormError("Too many signup attempts from this network. Please try again in an hour.");
        return;
      }
      if (/USER_ALREADY_EXISTS|EMAIL_ALREADY|already exists/i.test(`${res.error.code} ${res.error.message}`)) {
        setFormError("An account with this email already exists. Log in instead.");
        return;
      }
      setFormError(
        isCaptchaError(res.error.code)
          ? CAPTCHA_ERROR
          : (res.error.message ?? "Could not create the account. Please try again."),
      );
      return;
    }

    const saved = await saveSignupRole(role).catch(() => ({
      ok: false as const,
      error: "Could not save account type. Please try again.",
    }));
    if (referrer) await claimSignupReferral(referrer).catch(() => undefined);
    if (!saved.ok) {
      // Never route an advertiser applicant into the publisher dashboard because the role write
      // failed. The account exists, but we stop here instead of silently downgrading it.
      if (role === "advertiser") {
        await authClient.signOut().catch(() => undefined);
        resetCaptcha();
        setLoading(false);
        setFormError(saved.error || "Could not save account type. Please try again.");
        return;
      }
      toast.error("Your account is ready, but we couldn't save your account type. You can choose it later.");
    }
    toast.success(
      role === "advertiser"
        ? "Welcome to LeadXMedia! Let's set up your first offer."
        : "Welcome to LeadXMedia! Pick your first offer.",
    );
    router.push(home);
    router.refresh();
  }

  async function onGoogle() {
    if (!social.includes("google")) {
      toast.error("Google sign-in isn't set up yet. Create your free account with email above.");
      return;
    }
    setGoogleBusy(true);
    if (via) {
      window.location.assign(`${via}/login?next=${encodeURIComponent(home)}`);
      return;
    }
    const res = await authClient.signIn.social({
      provider: "google",
      callbackURL: home,
      newUserCallbackURL: home,
      errorCallbackURL: "/signup",
    });
    if (res.error) {
      setGoogleBusy(false);
      toast.error(res.error.message ?? "Google sign-in could not start. Try email instead.");
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0FDF4] px-2.5 py-1 text-[9.5px] font-semibold tracking-[0.12em] text-[#15803D] uppercase">
          <span className="size-1.5 rounded-full bg-[#22C55E]" aria-hidden />
          {role === "advertiser" ? "Advertiser account" : "Free account"}
        </span>
        <div className="flex items-center gap-1.5" aria-hidden>
          <span className="h-1.5 w-7 rounded-full bg-[#16A34A]" />
          <span
            className={`h-1.5 w-7 rounded-full transition-colors ${
              step === 2 ? "bg-[#16A34A]" : "bg-[#E2E8F0]"
            }`}
          />
        </div>
      </div>

      {step === 1 ? (
        <div className="mt-4">
          <h2 className="text-[26px] leading-[1.1] font-semibold tracking-[-0.04em] text-[#0B1A33] sm:text-[29px]">
            Create Free Account
          </h2>
          <p className="mt-1.5 text-[13px] leading-5 text-[#64748B]">
            Start with your email. It takes 30 seconds and costs nothing.
          </p>

          <form onSubmit={onSubmit} noValidate className="relative mt-5 flex flex-col gap-3.5">
            <input
              ref={honeypot}
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="pointer-events-none absolute top-0 -left-[9999px] h-px w-px opacity-0"
            />
            <label htmlFor="signup-email" className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-[#334155]">Email address</span>
              <input
                id="signup-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                aria-invalid={!!emailError}
                aria-describedby={emailError ? "signup-email-error" : undefined}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError(null);
                }}
                placeholder="you@example.com"
                className={emailError ? INPUT_ERROR : INPUT}
              />
              {emailError ? (
                <span id="signup-email-error" role="alert" className="text-[11.5px] font-medium text-[#DC2626]">
                  {emailError}
                </span>
              ) : null}
            </label>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 text-[14.5px] font-semibold text-white shadow-[0_14px_30px_-16px_rgba(21,128,61,0.9)] transition-colors hover:bg-[#166534] focus:ring-4 focus:ring-[#15803D]/25 focus:outline-none disabled:pointer-events-none disabled:opacity-60"
            >
              Claim My Free Account →
            </button>

            <p className="text-center text-[11px] leading-5 text-[#94A3B8]">
              No Spam. Unsubscribe anytime. 30 seconds only.
            </p>
          </form>

          <div className="mt-4 flex items-center justify-center gap-4 border-t border-[#EEF2F7] pt-4 text-[10.5px] font-medium text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <Check size={12} className="text-[#16A34A]" aria-hidden />
              No card
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check size={12} className="text-[#16A34A]" aria-hidden />
              No NID
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check size={12} className="text-[#16A34A]" aria-hidden />
              No investment
            </span>
          </div>
        </div>
      ) : (
        <div className={`mt-4 ${styles.enter}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[26px] leading-[1.1] font-semibold tracking-[-0.04em] text-[#0B1A33] sm:text-[29px]">
                Almost there
              </h2>
              <p className="mt-1.5 text-[13px] leading-5 text-[#64748B]">
                Add your name and a password to open your account.
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5">
            <span className="flex min-w-0 items-center gap-2 text-[12px] text-[#334155]">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#16A34A] text-white">
                <Check size={11} weight="bold" aria-hidden />
              </span>
              <span className="truncate">{email}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setFormError(null);
              }}
              className="shrink-0 text-[11.5px] font-semibold text-[#15803D] hover:underline"
            >
              Change
            </button>
          </div>

          <form onSubmit={onSubmit} noValidate className="relative mt-4 flex flex-col gap-4">
            <input
              ref={honeypot}
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="pointer-events-none absolute top-0 -left-[9999px] h-px w-px opacity-0"
            />

            <label htmlFor="signup-name" className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-[#334155]">Full Name</span>
              <input
                ref={nameRef}
                id="signup-name"
                name="name"
                type="text"
                autoComplete="name"
                value={name}
                aria-invalid={!!nameError}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError(null);
                }}
                placeholder="Your full name"
                className={nameError ? INPUT_ERROR : INPUT}
              />
              {nameError ? (
                <span role="alert" className="text-[11.5px] font-medium text-[#DC2626]">
                  {nameError}
                </span>
              ) : null}
            </label>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="signup-password" className="text-[12px] font-semibold text-[#334155]">
                  Password
                </label>
                <div className="flex items-center gap-2">
                  <span className="flex gap-1" aria-hidden>
                    {[1, 2, 3].map((level) => (
                      <span
                        key={level}
                        className="h-1.5 w-4 rounded-full transition-colors"
                        style={{ background: level <= strength ? strengthColor : "#E2E8F0" }}
                      />
                    ))}
                  </span>
                  <span
                    className="min-w-[52px] text-right text-[10px] font-semibold"
                    style={{ color: strength ? strengthColor : "#94A3B8" }}
                  >
                    {password ? STRENGTH_LABEL[strength - 1] : "8+ characters"}
                  </span>
                </div>
              </div>
              <div className="relative">
                <input
                  id="signup-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  value={password}
                  aria-invalid={!!passwordError}
                  aria-describedby={passwordError ? "signup-password-error" : "signup-password-hint"}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError && e.target.value.length >= 8) setPasswordError(null);
                  }}
                  placeholder="Create a strong password"
                  className={`${passwordError ? INPUT_ERROR : INPUT} pr-12`}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-controls="signup-password"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-1 right-1 grid w-10 place-items-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                >
                  <Eye open={showPassword} />
                </button>
              </div>
              {passwordError ? (
                <span id="signup-password-error" role="alert" className="text-[11.5px] font-medium text-[#DC2626]">
                  {passwordError}
                </span>
              ) : (
                <span id="signup-password-hint" className="text-[11px] leading-4 text-[#94A3B8]">
                  Use at least 8 characters. A mix of letters, numbers and symbols is strongest.
                </span>
              )}
            </div>

            <Captcha siteKey={captcha} />

            <label className="flex items-start gap-2.5 text-[11.5px] leading-5 text-[#64748B]">
              <input
                type="checkbox"
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
                className="mt-0.5 size-[17px] shrink-0 rounded border-[#CBD5E1] accent-[#16A34A]"
              />
              <span>
                I agree to{" "}
                <Link href="/terms" target="_blank" className="font-semibold text-[#15803D] hover:underline">
                  Terms
                </Link>{" "}
                &amp;{" "}
                <Link href="/privacy" target="_blank" className="font-semibold text-[#15803D] hover:underline">
                  Privacy
                </Link>
              </span>
            </label>

            {formError ? (
              <p
                role="alert"
                className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[11.5px] leading-5 text-[#B91C1C]"
              >
                {formError}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={loading || !terms}
              className="inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 text-[14.5px] font-semibold text-white shadow-[0_14px_30px_-16px_rgba(21,128,61,0.9)] transition-colors hover:bg-[#166534] focus:ring-4 focus:ring-[#15803D]/25 focus:outline-none disabled:pointer-events-none disabled:bg-[#E2E8F0] disabled:text-[#94A3B8] disabled:shadow-none"
            >
              {loading ? (
                <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : (
                "Create Account"
              )}
            </button>
            {!terms ? (
              <p className="-mt-2 text-center text-[10.5px] text-[#94A3B8]">
                Check the box above to enable the button.
              </p>
            ) : null}
          </form>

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
        </div>
      )}

      <div className="mt-5 border-t border-[#EEF2F7] pt-4">
        <p className="text-center text-[12px] text-[#64748B]">
          Already have account?{" "}
          <Link href="/login" className="font-semibold text-[#15803D] hover:underline">
            Login
          </Link>
        </p>
        <p className="mt-2 text-center text-[10.5px] text-[#94A3B8]">
          <ShieldCheck size={11} className="mr-1 inline-block align-[-1px] text-[#16A34A]" aria-hidden />
          Secure signup. We never ask for your password by email or chat.
        </p>
        <p className="mt-3 text-center text-[10.5px] text-[#B6C2D2]">
          {role === "advertiser" ? (
            <Link href="/signup" className="hover:text-[#64748B]">
              Joining as a publisher instead?
            </Link>
          ) : (
            <Link href="/advertiser/signup" className="hover:text-[#64748B]">
              Advertiser? Apply here
              <ArrowRight size={10} className="ml-0.5 inline-block" aria-hidden />
            </Link>
          )}
        </p>
      </div>
    </div>
  );
}
