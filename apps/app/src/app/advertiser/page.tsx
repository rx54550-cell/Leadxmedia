import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { AdvertiserSignOut } from "./_components/sign-out";

export const metadata: Metadata = {
  title: "Advertiser",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdvertiserRootPage() {
  const session = await getSession();
  if (!session) redirect("/advertiser/login");

  const role = session.user.role ?? "PUBLISHER";
  if (role === "ADVERTISER" || role === "ADMIN") redirect("/advertiser/dashboard");

  return (
    <div className="flex min-h-dvh items-center justify-center bg-white px-4 py-10 text-[#0F2340]">
      <div className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-7 text-center">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F2340] text-[11px] font-bold tracking-[-0.04em] text-white">
          LX
        </span>
        <h1 className="mt-4 text-[22px] leading-7 font-semibold tracking-[-0.03em] text-[#0F2340]">
          Advertiser access
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-[#4B5563]">
          You are logged in as Publisher. Sign Out to login as Advertiser.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <AdvertiserSignOut
            redirectTo="/advertiser/login"
            label="Sign Out"
            variant="primary"
          />
          <Link
            href="/dashboard"
            className="inline-flex h-11 items-center justify-center rounded-lg border border-[#D1D5DB] bg-white px-5 text-[13px] font-semibold text-[#0F2340] transition-colors hover:bg-[#F9FAFB]"
          >
            Go to Publisher Dashboard
          </Link>
        </div>
        <p className="mt-5 text-[11px] leading-5 text-[#6B7280]">
          Want an advertiser account? Sign out, then{" "}
          <Link href="/advertiser/signup" className="font-medium text-[#2563EB] hover:underline">
            apply as an advertiser
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
