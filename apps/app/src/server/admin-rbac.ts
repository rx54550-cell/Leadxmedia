import "server-only";

import { adminAuditLog, adminUsers, type AdminConsoleRole } from "@leadxmedia/db";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { createId } from "@/lib/id";
import { requireAdmin } from "./admin";
import { db } from "./db";

/**
 * Admin console permissions. Every page and server action names the permission it needs, so a
 * narrower staff role can never reach a screen it was not granted. ADMIN_EMAILS owners are always
 * SUPER_ADMIN; admin_users rows only ever narrow access.
 */
export type AdminPermission =
  | "dashboard.read"
  | "advertiser.read"
  | "advertiser.write"
  | "publisher.read"
  | "publisher.write"
  | "offer.read"
  | "offer.write"
  | "tracking.read"
  | "tracking.write"
  | "report.read"
  | "finance.read"
  | "finance.write"
  | "compliance.read"
  | "compliance.write"
  | "fraud.read"
  | "fraud.write"
  | "audit.read"
  | "team.write"
  | "system.write";

const ALL: AdminPermission[] = [
  "dashboard.read",
  "advertiser.read",
  "advertiser.write",
  "publisher.read",
  "publisher.write",
  "offer.read",
  "offer.write",
  "tracking.read",
  "tracking.write",
  "report.read",
  "finance.read",
  "finance.write",
  "compliance.read",
  "compliance.write",
  "fraud.read",
  "fraud.write",
  "audit.read",
  "team.write",
  "system.write",
];

export const ADMIN_ROLE_MATRIX: Record<AdminConsoleRole, AdminPermission[]> = {
  SUPER_ADMIN: ALL,
  ADMIN: ALL.filter((p) => p !== "system.write"),
  FINANCE: [
    "dashboard.read",
    "advertiser.read",
    "publisher.read",
    "offer.read",
    "tracking.read",
    "report.read",
    "finance.read",
    "finance.write",
    "compliance.read",
    "fraud.read",
    "audit.read",
  ],
  SUPPORT: [
    "dashboard.read",
    "advertiser.read",
    "publisher.read",
    "offer.read",
    "tracking.read",
    "report.read",
    "compliance.read",
    "fraud.read",
    "audit.read",
  ],
  AFFILIATE_MANAGER: [
    "dashboard.read",
    "publisher.read",
    "publisher.write",
    "offer.read",
    "tracking.read",
    "tracking.write",
    "report.read",
    "finance.read",
    "compliance.read",
    "compliance.write",
    "fraud.read",
    "fraud.write",
    "audit.read",
  ],
  ADVERTISER_MANAGER: [
    "dashboard.read",
    "advertiser.read",
    "advertiser.write",
    "offer.read",
    "offer.write",
    "tracking.read",
    "report.read",
    "finance.read",
    "compliance.read",
    "compliance.write",
    "fraud.read",
    "audit.read",
  ],
};

export type AdminContext = {
  user: { id: string; email: string; name: string | null };
  role: AdminConsoleRole;
  permissions: Set<AdminPermission | "*">;
  isSuper: boolean;
};

/** Resolves the signed-in admin's staff role. Throws 404 for non-admins via requireAdmin. */
export async function adminContext(): Promise<AdminContext> {
  const u = await requireAdmin();
  const [row] = await db().select().from(adminUsers).where(eq(adminUsers.userId, u.id)).limit(1);
  // A disabled staff row locks the account out even if the email is still in ADMIN_EMAILS.
  if (row && !row.active) notFound();
  const role: AdminConsoleRole = row?.role ?? "SUPER_ADMIN";
  const permissions = new Set<AdminPermission | "*">(ADMIN_ROLE_MATRIX[role]);
  for (const p of row?.permissions ?? []) permissions.add(p as AdminPermission);
  if (role === "SUPER_ADMIN") permissions.add("*");
  return {
    user: { id: u.id, email: u.email, name: u.name ?? null },
    role,
    permissions,
    isSuper: role === "SUPER_ADMIN",
  };
}

export const canAdmin = (ctx: AdminContext, permission: AdminPermission) =>
  ctx.permissions.has("*") || ctx.permissions.has(permission);

/** Page guard: 404 (not 403) so an unprivileged staff member cannot probe the console. */
export async function requireAdminPermission(permission: AdminPermission): Promise<AdminContext> {
  const ctx = await adminContext();
  if (!canAdmin(ctx, permission)) notFound();
  return ctx;
}

/** Action guard: throws a plain error the action wrapper can turn into a toast. */
export async function assertAdminPermission(permission: AdminPermission): Promise<AdminContext> {
  const ctx = await adminContext();
  if (!canAdmin(ctx, permission)) throw new Error("Your admin role cannot do this.");
  return ctx;
}

async function clientIp(): Promise<string | null> {
  try {
    const h = await headers();
    return (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || h.get("x-real-ip") || null;
  } catch {
    return null;
  }
}

/** Append-only audit row for every privileged change. Never throws into the caller's happy path. */
export async function recordAdminAudit(input: {
  actorId: string;
  actorEmail: string;
  action: string;
  targetType?: string;
  targetId?: string;
  detail?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db()
      .insert(adminAuditLog)
      .values({
        id: createId("aud"),
        actorId: input.actorId,
        actorEmail: input.actorEmail,
        action: input.action,
        targetType: input.targetType ?? "",
        targetId: input.targetId ?? "",
        detail: input.detail ?? {},
        ip: await clientIp(),
      });
  } catch (error) {
    console.error("[admin audit] write failed", error);
  }
}
