import { redirect } from "next/navigation";

/**
 * The old programme overview (referral workspace) is retired. Every account now starts on the
 * CPA dashboard; deep links into the workspace still work, but the landing page no longer
 * renders the legacy board.
 */
export default function ProgramOverviewPage() {
  redirect("/dashboard");
}
