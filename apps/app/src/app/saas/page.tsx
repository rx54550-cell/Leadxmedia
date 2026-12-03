import { redirect } from "next/navigation";

/**
 * LeadXMedia is CPA-only. The SaaS affiliate-programme product was removed, so the old
 * /saas entry point permanently funnels visitors back to the CPA landing page.
 */
export default function SaasRemovedPage() {
  redirect("/");
}
