import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { safeNext } from "@/lib/url";
import { signupSocialProviders } from "@/server/auth";
import { captchaFor, isAppHost } from "@/server/captcha";
import { env } from "@/server/env";
import { partnerProgram } from "@/server/partner-auth";
import { programBase } from "@/server/program-base";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = {
  title: "Create your free account",
  description:
    "Join LeadXMedia free. Pick an offer, share your link and get paid weekly. No card, no NID, no experience needed.",
  robots: { index: false, follow: true },
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; email?: string; message?: string; role?: string; ref?: string }>;
}) {
  const sp = await searchParams;
  // No default destination: after signup the chosen account type decides between /dashboard and
  // /advertiser/dashboard. An explicit ?next= (invites, program links) only identifies a partner program.
  const next = sp.next ? safeNext(sp.next, "") : "";
  // partners join through the program's application, which creates their account; this page is for founders
  const p = await partnerProgram(next, await headers());
  if (p) redirect(`${await programBase(p)}/apply${sp.email ? `?email=${encodeURIComponent(sp.email)}` : ""}`);
  const h = await headers();
  return (
    <AuthShell
      switchLabel="Log in"
      switchHref="/login"
      notice={sp.message === "offers" ? "Signup Free to View Offers" : null}
    >
      <SignupForm
        email={sp.email ?? ""}
        social={signupSocialProviders}
        captcha={captchaFor(h)}
        via={isAppHost(h) ? undefined : env.APP_URL}
        role={sp.role === "advertiser" ? "advertiser" : "publisher"}
        referrer={sp.ref ?? ""}
      />
    </AuthShell>
  );
}
