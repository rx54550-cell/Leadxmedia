"use server";

import { redirect } from "next/navigation";
import { writeAudit } from "@/server/cpa-core";
import { getLocker } from "@/server/publisher";

/** Real unlock: writes an audit row, then forwards to the locked URL when one is configured. */
export async function unlockLockerAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const locker = id ? await getLocker(id) : null;
  if (!locker) redirect("/");

  await writeAudit(locker.userId, "unlock", { lockerId: locker.id, type: locker.type, name: locker.name });

  if (locker.lockedUrl) redirect(locker.lockedUrl);
  redirect(`/locker/${locker.id}?unlocked=1`);
}
