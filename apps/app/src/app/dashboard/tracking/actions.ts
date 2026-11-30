"use server";

import { getSession } from "@/server/auth";
import { db } from "@/server/db";
import { cpaClick } from "@leadxmedia/db";
import { z } from "zod";
import { headers } from "next/headers";
import { safe } from "@/server/context";
import { clientIp } from "@/server/ratelimit";

/** Validate tracking link hit payload */
const clickSchema = z.object({
  offerId: z.string(),
  affiliate: z.string().optional(),
});

/** Record a click on a tracking link. */
export async function recordClick(input: z.infer<typeof clickSchema>) {
  const session = await getSession();
  if (!session) return;

  const ip = clientIp({ headers: await headers() }) ?? "unknown";
  const affiliate = input.affiliate || session.user.id;

  try {
    await db().insert(cpaClick).values({
      id: crypto.randomUUID(),
      offerId: input.offerId,
      userId: session.user.id,
      ip,
      userAgent: "",
      subId: affiliate,
    });
  } catch (error) {
    console.error("[tracking] record click failed", error);
  }
}