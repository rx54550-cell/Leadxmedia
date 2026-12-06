"use server";

import { cpaConversion, fraudAppeals, fraudCases, user } from "@leadxmedia/db";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdminPermission, recordAdminAudit } from "@/server/admin-rbac";
import { writeAudit } from "@/server/cpa-core";
import { db } from "@/server/db";
import { runFraudScan } from "@/server/fraud-engine";
import type { FormResult } from "../_components/action-form";

const idField = (fd: FormData, key = "id") =>
  z.string().min(1).parse(String(fd.get(key) ?? "").trim());
const reasonField = (fd: FormData, key = "reason") =>
  z.string().trim().min(3, "Write a short reason.").max(500).parse(String(fd.get(key) ?? ""));

const revalidate = () => {
  revalidatePath("/admin/fraud");
  revalidatePath("/admin/tracking");
  revalidatePath("/admin/dashboard");
  revalidatePath("/dashboard/fraud");
};

export async function runFraudScanFormAction(_prev: FormResult | null): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("fraud.write");
    const result = await runFraudScan(150);
    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "fraud.scan",
      targetType: "fraud",
      detail: result,
    });
    revalidate();
    return { ok: true, message: `Scored ${result.scanned} conversions${result.failures ? `, ${result.failures} failed` : ""}.` };
  } catch (error) {
    console.error("[admin fraud] scan failed", error);
    return { ok: false, error: "Could not run the fraud scan." };
  }
}

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];

/**
 * Credit a conversion exactly once and mark it approved. PENDING covers a normal hold; REJECTED
 * covers a fraud rejection that was overturned (a rejected conversion was never credited).
 */
async function approvePendingConversion(tx: Tx, conversionId: string) {
  const [row] = await tx
    .select()
    .from(cpaConversion)
    .where(eq(cpaConversion.id, conversionId))
    .for("update");
  if (!row || (row.status !== "PENDING" && row.status !== "REJECTED")) {
    return { credited: false, publisherId: row?.userId ?? null };
  }
  await tx.update(cpaConversion).set({ status: "APPROVED" }).where(eq(cpaConversion.id, conversionId));
  await tx
    .update(user)
    .set({
      balance: sql`${user.balance} + ${row.payout}`,
      totalEarned: sql`${user.totalEarned} + ${row.payout}`,
    })
    .where(eq(user.id, row.userId));
  await writeAudit(
    row.userId,
    "conversion",
    { conversionId, offerId: row.offerId, payout: Number(row.payout), status: "APPROVED", by: "fraud-review" },
    tx,
  );
  return { credited: true, publisherId: row.userId, payout: Number(row.payout) };
}

export async function approveFraudCaseFormAction(_prev: FormResult | null, fd: FormData): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("fraud.write");
    const id = idField(fd);
    const note = String(fd.get("note") ?? "").trim().slice(0, 500);

    const outcome = await db().transaction(async (tx) => {
      const [row] = await tx.select().from(fraudCases).where(eq(fraudCases.id, id)).for("update");
      if (!row) return { ok: false as const, error: "Case not found." };
      if (row.status === "APPROVED" || row.status === "OVERTURNED") {
        return { ok: false as const, error: "This case is already cleared." };
      }
      if (row.status === "UPHELD") {
        return { ok: false as const, error: "This rejection was upheld after appeal." };
      }
      const clearingAppeal = row.status === "APPEALED";
      await tx
        .update(fraudCases)
        .set({
          status: clearingAppeal ? "OVERTURNED" : "APPROVED",
          decisionReason: note || (clearingAppeal ? "Appeal accepted during case review." : "Cleared by manual review."),
          decidedBy: actor.user.email,
          decidedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(fraudCases.id, id));
      if (clearingAppeal) {
        await tx
          .update(fraudAppeals)
          .set({
            status: "ACCEPTED",
            resolutionNote: note || "Case cleared during review.",
            resolvedBy: actor.user.email,
            resolvedAt: new Date(),
          })
          .where(and(eq(fraudAppeals.caseId, id), eq(fraudAppeals.status, "PENDING")));
      }
      const cleared = await approvePendingConversion(tx, row.subjectId);
      return { ok: true as const, conversionCleared: cleared.credited, publisherId: row.userId };
    });
    if (!outcome.ok) return outcome;

    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "fraud.approve",
      targetType: "fraud_case",
      targetId: id,
      detail: { note, conversionCleared: outcome.conversionCleared, publisherId: outcome.publisherId },
    });
    revalidate();
    return { ok: true, message: "Case approved." };
  } catch (error) {
    console.error("[admin fraud] approve failed", error);
    return { ok: false, error: "Could not approve this case." };
  }
}

export async function rejectFraudCaseFormAction(_prev: FormResult | null, fd: FormData): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("fraud.write");
    const id = idField(fd);
    const reason = reasonField(fd);

    const outcome = await db().transaction(async (tx) => {
      const [row] = await tx.select().from(fraudCases).where(eq(fraudCases.id, id)).for("update");
      if (!row) return { ok: false as const, error: "Case not found." };
      if (row.status === "REJECTED" || row.status === "UPHELD") {
        return { ok: false as const, error: "This case is already rejected." };
      }
      if (row.status !== "HOLD" && row.status !== "APPEALED") {
        return { ok: false as const, error: "Only a held or appealed case can be rejected." };
      }
      const upholdingAppeal = row.status === "APPEALED";
      await tx
        .update(fraudCases)
        .set({
          status: upholdingAppeal ? "UPHELD" : "REJECTED",
          decisionReason: reason,
          primaryReason: `Manual review: ${reason}`,
          decidedBy: actor.user.email,
          decidedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(fraudCases.id, id));
      if (upholdingAppeal) {
        await tx
          .update(fraudAppeals)
          .set({
            status: "REJECTED",
            resolutionNote: reason,
            resolvedBy: actor.user.email,
            resolvedAt: new Date(),
          })
          .where(and(eq(fraudAppeals.caseId, id), eq(fraudAppeals.status, "PENDING")));
      }
      await tx
        .update(cpaConversion)
        .set({
          status: "REJECTED",
          postbackData: sql`coalesce(${cpaConversion.postbackData}, '{}'::jsonb) || jsonb_build_object(
            'rejection_reason', ${reason}::text,
            'rejected_by', ${actor.user.email}::text
          )`,
        })
        .where(and(eq(cpaConversion.id, row.subjectId), eq(cpaConversion.status, "PENDING")));
      await writeAudit(row.userId, "conversion", {
        conversionId: row.subjectId,
        offerId: row.offerId,
        status: "REJECTED",
        reason,
        by: actor.user.email,
      });
      return { ok: true as const, publisherId: row.userId };
    });
    if (!outcome.ok) return outcome;

    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "fraud.reject",
      targetType: "fraud_case",
      targetId: id,
      detail: { reason, publisherId: outcome.publisherId },
    });
    revalidate();
    return { ok: true, message: "Case rejected. The publisher can appeal." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Write a short reason." };
    }
    console.error("[admin fraud] reject failed", error);
    return { ok: false, error: "Could not reject this case." };
  }
}

export async function resolveFraudAppealFormAction(
  _prev: FormResult | null,
  fd: FormData,
): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("fraud.write");
    const appealId = idField(fd, "appealId");
    const accept = String(fd.get("decision") ?? "") === "accept";
    const note = reasonField(fd, "note");

    const outcome = await db().transaction(async (tx) => {
      const [appeal] = await tx.select().from(fraudAppeals).where(eq(fraudAppeals.id, appealId)).for("update");
      if (!appeal) return { ok: false as const, error: "Appeal not found." };
      if (appeal.status !== "PENDING") return { ok: false as const, error: "This appeal is already resolved." };

      const [row] = await tx.select().from(fraudCases).where(eq(fraudCases.id, appeal.caseId)).for("update");
      if (!row) return { ok: false as const, error: "Case not found." };

      let credited = false;
      if (accept) {
        const result = await approvePendingConversion(tx, row.subjectId);
        credited = result.credited;
        await tx
          .update(fraudCases)
          .set({
            status: "OVERTURNED",
            decisionReason: `Appeal accepted: ${note}`,
            decidedBy: actor.user.email,
            decidedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(fraudCases.id, row.id));
      } else {
        await tx
          .update(fraudCases)
          .set({
            status: "UPHELD",
            decisionReason: `Appeal rejected: ${note}`,
            decidedBy: actor.user.email,
            decidedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(fraudCases.id, row.id));
      }

      await tx
        .update(fraudAppeals)
        .set({
          status: accept ? "ACCEPTED" : "REJECTED",
          resolutionNote: note,
          resolvedBy: actor.user.email,
          resolvedAt: new Date(),
        })
        .where(eq(fraudAppeals.id, appealId));

      return { ok: true as const, publisherId: row.userId, credited };
    });
    if (!outcome.ok) return outcome;

    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: accept ? "fraud.appeal.accept" : "fraud.appeal.reject",
      targetType: "fraud_appeal",
      targetId: appealId,
      detail: { note, credited: outcome.credited, publisherId: outcome.publisherId },
    });
    revalidate();
    return { ok: true, message: accept ? "Appeal accepted, case overturned." : "Appeal rejected." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Write a short note." };
    }
    console.error("[admin fraud] appeal failed", error);
    return { ok: false, error: "Could not resolve this appeal." };
  }
}
