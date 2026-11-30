import { redirect } from "next/navigation";

/** Old advertiser landing page: the shared CPA dashboard now renders this role's workspace. */
export default function AdvertiserDashboardPage() {
  redirect("/dashboard");
}
