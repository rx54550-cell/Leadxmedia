import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Friendly URL: /tracking is the publisher's tracking links page. */
export default function TrackingShortcutPage() {
  redirect("/dashboard/tracking");
}
