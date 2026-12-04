import "server-only";

import { advertiserActivity } from "@leadxmedia/db";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/server/db";

export type AdminStatus = "pending" | "approved" | "rejected";

export type ApprovalState = {
  status: AdminStatus;
  reason: string;
  at: Date | null;
};

const APPROVED = "admin.approved";
const REJECTED = "admin.rejected";
const KINDS = [APPROVED, REJECTED];

const PENDING: ApprovalState = { status: "pending", reason: "", at: null };

function toState(row: { kind: string; detail: string; createdAt: Date } | undefined): ApprovalState {
  if (!row) return PENDING;
  return {
    status: row.kind === APPROVED ? "approved" : "rejected",
    reason: row.detail,
    at: row.createdAt,
  };
}

/** The owner's latest decision for one advertiser. The activity log is the source of truth. */
export async function approvalFor(advertiserId: string): Promise<ApprovalState> {
  const [row] = await db()
    .select({
      kind: advertiserActivity.kind,
      detail: advertiserActivity.detail,
      createdAt: advertiserActivity.createdAt,
    })
    .from(advertiserActivity)
    .where(and(eq(advertiserActivity.advertiserId, advertiserId), inArray(advertiserActivity.kind, KINDS)))
    .orderBy(desc(advertiserActivity.createdAt))
    .limit(1);
  return toState(row);
}

/** Latest decision for many advertisers, one query for the admin list. */
export async function approvalsFor(advertiserIds: string[]): Promise<Map<string, ApprovalState>> {
  const out = new Map<string, ApprovalState>();
  if (!advertiserIds.length) return out;
  const rows = await db()
    .select({
      advertiserId: advertiserActivity.advertiserId,
      kind: advertiserActivity.kind,
      detail: advertiserActivity.detail,
      createdAt: advertiserActivity.createdAt,
    })
    .from(advertiserActivity)
    .where(inArray(advertiserActivity.advertiserId, advertiserIds))
    .orderBy(desc(advertiserActivity.createdAt));
  for (const row of rows) {
    if (!KINDS.includes(row.kind) || out.has(row.advertiserId)) continue;
    out.set(row.advertiserId, toState(row));
  }
  return out;
}

export { APPROVED as ADMIN_APPROVED_KIND, REJECTED as ADMIN_REJECTED_KIND };
