import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { captchaFor } from "@/server/captcha";
import { AdvertiserLoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Login as Advertiser",
  description: "Sign in to your LeadXMedia advertiser account.",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

export default async function AdvertiserLoginPage() {
  const session = await getSession();
  if (session?.user.role === "ADVERTISER" || session?.user.role === "ADMIN") {
    redirect("/advertiser/dashboard");
  }

  return <AdvertiserLoginForm captcha={captchaFor(await headers())} />;
}
