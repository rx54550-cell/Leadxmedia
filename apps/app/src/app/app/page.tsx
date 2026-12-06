import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";

export const dynamic = "force-dynamic";

/**
 * Legacy entry point. Older links, emails and bookmarks point at /app from the retired SaaS workspace;
 * keep them working by sending signed-in users to their dashboard and everyone else to sign in.
 */
export default async function LegacyAppRedirectPage() {
  const session = await getSession().catch(() => null);
  redirect(session ? "/dashboard" : "/login?next=%2Fdashboard");
}
