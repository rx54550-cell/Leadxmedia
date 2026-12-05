import "server-only";

import { adminAuditLog } from "@leadxmedia/db";
import { and, desc, eq, gte, ilike, lte, or, type SQL } from "drizzle-orm";
import { db } from "./db";

export type AuditFilters = {
  q?: string;
  action?: string;
  targetType?: string;
  actor?: string;
  from?: string;
  to?: string;
};

export type AuditRow = {
  id: string;
  actorId: string | null;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  detail: Record<string, unknown>;
  ip: string | null;
  createdAt: Date;
};

const clean = (v: string | undefined) => v?.trim() || undefined;

export async function listAuditLog(f: AuditFilters = {}): Promise<AuditRow[]> {
  const q = clean(f.q);
  const action = clean(f.action);
  const targetType = clean(f.targetType);
  const actor = clean(f.actor);
  const from = clean(f.from);
  const to = clean(f.to);

  const where: SQL[] = [];
  if (q) {
    const like = `%${q}%`;
    where.push(or(ilike(adminAuditLog.actorEmail, like), ilike(adminAuditLog.action, like), ilike(adminAuditLog.targetId, like))!);
  }
  if (action) where.push(eq(adminAuditLog.action, action));
  if (targetType) where.push(eq(adminAuditLog.targetType, targetType));
  if (actor) where.push(eq(adminAuditLog.actorId, actor));
  if (from) {
    const d = new Date(from);
    if (!Number.isNaN(d.getTime())) where.push(gte(adminAuditLog.createdAt, d));
  }
  if (to) {
    const d = new Date(to);
    if (!Number.isNaN(d.getTime())) where.push(lte(adminAuditLog.createdAt, new Date(d.getTime() + 86_400_000)));
  }

  return db()
    .select()
    .from(adminAuditLog)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(adminAuditLog.createdAt))
    .limit(2000);
}

export async function auditFacets() {
  const [actions, targetTypes] = await Promise.all([
    db().selectDistinct({ value: adminAuditLog.action }).from(adminAuditLog).orderBy(adminAuditLog.action),
    db().selectDistinct({ value: adminAuditLog.targetType }).from(adminAuditLog).orderBy(adminAuditLog.targetType),
  ]);
  return {
    actions: actions.map((r) => r.value).filter(Boolean),
    targetTypes: targetTypes.map((r) => r.value).filter(Boolean),
  };
}
