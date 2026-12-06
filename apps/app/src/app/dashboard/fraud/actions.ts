"use server";

import { fraudAppeals, fraudCases } from "@leadxmedia/db";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createId } from "@/lib/id";
import { getSession } from "@/server/auth";
import { db } from "@/server/db";
import { writeAudit } from "@/server/cpa-core";

export type AppealState = { ok?: boolean; error?: string };

export async function submitFraudAppealAction(_prev: AppealState | null, fd: FormData): Promise<AppealState> {
  const session = await getSession().catch(() => null);
  if (!session) return { error: "Please sign in again." };

  try {
    const caseId = z.string().min(1).parse(String(fd.get("caseId") ?? "").trim());
    const message = z
      .string()
      .trim()
      .min(20, "Add at least 20 characters so the reviewer can check your case.")
      .max(2000)
      .parse(String(fd.get("message") ?? ""));

    const outcome = await db().transaction(async (tx) => {
      const [row] = await tx.select().from(fraudCases).where(eq(fraudCases.id, caseId)).for("update");
      if (!row || row.userId !== session.user.id) return { ok: false as const, error: "Case not found." };
      if (row.status === "APPEALED") return { ok: false as const, error: "This case already has an open appeal." };
      if (row.status !== "REJECTED") return { ok: false as const, error: "Only a rejected case can be appealed." };

      const [open] = await tx
        .select({ id: fraudAppeals.id })
        .from(fraudAppeals)
        .where(and(eq(fraudAppeals.caseId, caseId), eq(fraudAppeals.status, "PENDING")))
        .limit(1);
      if (open) return { ok: false as const, error: "This case already has an open appeal." };

      await tx.insert(fraudAppeals).values({
        id: createId("fap"),
        caseId,
        userId: session.user.id,
        message,
      });
      await tx
        .update(fraudCases)
        .set({ status: "APPEALED", updatedAt: new Date() })
        .where(eq(fraudCases.id, caseId));
      await writeAudit(
        session.user.id,
        "conversion",
        { fraudCaseId: caseId, status: "APPEALED", appeal: message.slice(0, 200) },
        tx,
      );
      return { ok: true as const };
    });

    if (!outcome.ok) return outcome;
    revalidatePath("/dashboard/fraud");
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { error: error.issues[0]?.message ?? "Could not send the appeal." };
    console.error("[publisher fraud] appeal failed", error);
    return { error: "Could not send the appeal. Please try again." };
  }
}
