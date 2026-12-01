"use server";

import { cpaClick } from "@leadxmedia/db";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getSession } from "@/server/auth";
import { db } from "@/server/db";

export type ClearClicksResult = { ok?: boolean; deleted?: number; error?: string };

/**
 * Deletes every click recorded for the signed-in publisher. Publishers use this to wipe their
 * own test clicks before real traffic starts; conversions cascade with the clicks.
 */
export async function clearMyClicks(): Promise<ClearClicksResult> {
  let userId: string | null = null;
  try {
    const session = await getSession();
    userId = session?.user.id ?? null;
  } catch (error) {
    console.error("[tracking] clear clicks session failed", error);
  }
  if (!userId) return { error: "Please sign in again." };

  try {
    const deleted = await db()
      .delete(cpaClick)
      .where(eq(cpaClick.userId, userId))
      .returning({ id: cpaClick.id });
    revalidatePath("/dashboard/tracking");
    revalidatePath("/dashboard");
    return { ok: true, deleted: deleted.length };
  } catch (error) {
    console.error("[tracking] clear clicks failed", error);
    return { error: "Could not delete clicks. Please try again." };
  }
}
