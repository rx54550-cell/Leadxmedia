import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { captchaFor } from "@/server/captcha";
import { AdvertiserSignupForm } from "./signup-form";

export const metadata: Metadata = {
  title: "Apply as an Advertiser",
  description: "Apply for a LeadXMedia advertiser account and launch CPA offers.",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

export default async function AdvertiserSignupPage() {
  const session = await getSession();
  if (session?.user.role === "ADVERTISER" || session?.user.role === "ADMIN") {
    redirect("/advertiser/dashboard");
  }

  return <AdvertiserSignupForm captcha={captchaFor(await headers())} />;
}
