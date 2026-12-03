import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";

export async function requireAdvertiser() {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fadvertiser%2Fdashboard");
  if (session.user.role !== "ADVERTISER" && session.user.role !== "ADMIN") redirect("/dashboard");
  return session;
}

export async function requireAdmin() {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fadvertiser%2Fbilling");
  if (session.user.role !== "ADMIN") throw new Error("Administrator access is required.");
  return session;
}
