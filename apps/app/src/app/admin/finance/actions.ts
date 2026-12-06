"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdvertiserError, confirmAdvertiserDeposit, failAdvertiserDeposit } from "@/server/advertiser";
import { assertAdminPermission, recordAdminAudit } from "@/server/admin-rbac";
import type { FormResult } from "../_components/action-form";

const idField = (fd: FormData) => z.string().min(1).parse(String(fd.get("id") ?? ""));

const message = (error: unknown, fallback: string) =>
  error instanceof AdvertiserError ? error.message : fallback;

export async function confirmDepositFormAction(
  _prev: FormResult | null,
  fd: FormData,
): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("finance.write");
    const id = idField(fd);
    const result = await confirmAdvertiserDeposit(actor.user.id, id);
    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "finance.deposit.confirm",
      targetType: "invoice",
      targetId: id,
      detail: { balance: result.balance },
    });
    revalidatePath("/admin/finance");
    revalidatePath("/admin/dashboard");
    revalidatePath("/advertiser");
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: "Missing invoice id." };
    console.error("[admin finance] confirm deposit failed", error);
    return { ok: false, error: message(error, "Could not confirm this deposit.") };
  }
}

export async function failDepositFormAction(
  _prev: FormResult | null,
  fd: FormData,
): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("finance.write");
    const id = idField(fd);
    await failAdvertiserDeposit(actor.user.id, id);
    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "finance.deposit.fail",
      targetType: "invoice",
      targetId: id,
    });
    revalidatePath("/admin/finance");
    revalidatePath("/admin/dashboard");
    revalidatePath("/advertiser");
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: "Missing invoice id." };
    console.error("[admin finance] fail deposit failed", error);
    return { ok: false, error: message(error, "Could not mark this deposit as failed.") };
  }
}
