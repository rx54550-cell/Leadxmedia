import {
  cpaClick,
  cpaConversion,
  cpaLead,
  cpaOffer,
  click,
  kvStore,
  offer,
  user,
} from "@leadxmedia/db";
import { and, eq, gte, sql } from "drizzle-orm";
import { timingSafeEqual } from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { createId } from "@/lib/id";
import { db } from "@/server/db";
import { writeAudit, writePostbackLog } from "@/server/cpa-core";
import { scoreConversion } from "@/server/fraud-engine";
import { sendConversionWebhook } from "@/server/publisher";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store, max-age=0" };

/**
 * The postback secret normally comes from CPA_POSTBACK_SECRET. Vercel projects that were
 * created before that variable existed can still be secured without a redeploy: the same
 * secret may live in the kv table under this key. The environment wins when both are set.
 */
const POSTBACK_SECRET_KEY = "cpa:postback_secret";
const SECRET_CACHE_MS = 60_000;
let secretCache: { value: string; at: number } | null = null;

async function postbackSecret(): Promise<string | undefined> {
  const env = process.env.CPA_POSTBACK_SECRET?.trim();
  if (env) return env;

  if (secretCache && Date.now() - secretCache.at < SECRET_CACHE_MS) return secretCache.value;

  try {
    const [row] = await db()
      .select({ value: kvStore.value })
      .from(kvStore)
      .where(eq(kvStore.key, POSTBACK_SECRET_KEY))
      .limit(1);
    const value = typeof row?.value?.secret === "string" ? row.value.secret.trim() : "";
    if (value) {
      secretCache = { value, at: Date.now() };
      return value;
    }
  } catch (error) {
    console.error("[cpa] postback secret lookup failed", error);
  }
  return undefined;
}

type Status = "PENDING" | "APPROVED" | "REJECTED";

const conversionStatus = (raw: string | null): Status => {
  const value = (raw ?? "approved").trim().toLowerCase();
  if (["approved", "approve", "1", "true", "ok", "completed", "paid"].includes(value)) return "APPROVED";
  if (["rejected", "reject", "declined", "chargeback", "0", "false"].includes(value)) return "REJECTED";
  return "PENDING";
};

const startOfUtcDay = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
};

function secretMatches(given: string | null, expected: string | undefined): boolean {
  if (!given || !expected) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function requestParams(req: NextRequest): Promise<URLSearchParams> {
  const params = new URLSearchParams(req.nextUrl.searchParams);
  if (req.method !== "POST") return params;

  const contentType = req.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) {
      const json = (await req.json()) as unknown;
      if (json && typeof json === "object" && !Array.isArray(json)) {
        for (const [key, value] of Object.entries(json)) {
          if (value == null) continue;
          if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            params.set(key, String(value));
          }
        }
      }
    } else {
      const form = await req.formData();
      for (const [key, value] of form.entries()) {
        if (typeof value === "string") params.set(key, value);
      }
    }
  } catch {
    // a malformed body still gets the query params, so the attempt is logged and judged
  }
  return params;
}

/** Raw postback payload without the shared secret, safe to keep forever. */
function rawPayload(params: URLSearchParams): Record<string, unknown> {
  const raw: Record<string, unknown> = {};
  for (const [key, value] of params.entries()) {
    if (key.toLowerCase() === "secret") continue;
    raw[key] = value;
  }
  return raw;
}

async function log(clickId: string | null, userId: string | null, offerId: string | null, raw: Record<string, unknown>, status: string) {
  await writePostbackLog({ clickId, userId, offerId, rawData: raw, status });
}

class CapReached extends Error {}

type NetworkOutcome = {
  ok: true;
  conversionId: string;
  clickId: string;
  status: Status;
  payout: number;
  duplicate: boolean;
};

/**
 * GET|POST /api/postback?secret=...&click_id=...&status=approved&payout=1.45
 *
 * Server-to-server conversion callback. The shared secret is mandatory. Every attempt is written
 * to postback_logs before a response leaves, including a wrong secret, an unknown click and a
 * duplicate retry. A click can be converted once: the unique click_id index, plus a row lock
 * for the pending -> approved transition, makes retries financially safe.
 */
export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}

async function handle(req: NextRequest) {
  const params = await requestParams(req);
  const raw = rawPayload(params);
  const clickId = (
    params.get("clickId") ??
    params.get("clickid") ??
    params.get("click_id") ??
    params.get("subid") ??
    params.get("subId") ??
    ""
  ).trim();

  const secret = await postbackSecret();
  if (!secret) {
    await log(clickId || null, null, null, raw, "secret_not_configured");
    return NextResponse.json({ error: "Postback is not configured" }, { status: 503, headers: noStore });
  }

  const given = params.get("secret") ?? req.headers.get("x-postback-secret");
  if (!secretMatches(given, secret)) {
    await log(clickId || null, null, null, raw, "invalid_secret");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStore });
  }

  if (!clickId) {
    await log(null, null, null, raw, "invalid_params");
    return NextResponse.json({ error: "click_id is required" }, { status: 400, headers: noStore });
  }

  const payoutRaw = params.get("payout") ?? params.get("amount");
  let requestedPayout: number | null = null;
  if (payoutRaw !== null && payoutRaw !== "") {
    const value = Number(payoutRaw);
    if (!Number.isFinite(value) || value < 0 || value > 1_000_000) {
      await log(clickId, null, null, raw, "invalid_params");
      return NextResponse.json({ error: "Invalid payout" }, { status: 400, headers: noStore });
    }
    requestedPayout = value;
  }

  const [row] = await db()
    .select({ click: cpaClick, offer: cpaOffer })
    .from(cpaClick)
    .innerJoin(cpaOffer, eq(cpaClick.offerId, cpaOffer.id))
    .where(eq(cpaClick.id, clickId))
    .limit(1);

  if (row) return networkPostback({ clickId, row, params, raw, requestedPayout });

  // Legacy CPAHouse-style callback. Only used when the click is not a network cpa_click.
  const transactionId =
    params.get("txid") ?? params.get("transaction_id") ?? params.get("sale_id") ?? "";
  if (transactionId) return legacyPostback({ clickId, transactionId, params, raw, requestedPayout });

  await log(clickId, null, null, raw, "unknown_click");
  return NextResponse.json({ error: "Unknown click_id" }, { status: 404, headers: noStore });
}

async function networkPostback(input: {
  clickId: string;
  row: { click: typeof cpaClick.$inferSelect; offer: typeof cpaOffer.$inferSelect };
  params: URLSearchParams;
  raw: Record<string, unknown>;
  requestedPayout: number | null;
}) {
  const { clickId, row, params, raw } = input;
  const status = conversionStatus(params.get("status"));
  const payout = input.requestedPayout ?? row.offer.payout;

  if (!Number.isFinite(payout) || payout < 0 || payout > 1_000_000) {
    await log(clickId, row.click.userId, row.offer.id, raw, "invalid_params");
    return NextResponse.json({ error: "Invalid payout" }, { status: 400, headers: noStore });
  }

  try {
    const outcome = await db().transaction<NetworkOutcome>(async (tx) => {
      const [existing] = await tx
        .select()
        .from(cpaConversion)
        .where(eq(cpaConversion.clickId, clickId))
        .for("update");

      // Same status again: a normal retry, never a second credit.
      if (existing && existing.status === status) {
        return {
          ok: true,
          conversionId: existing.id,
          clickId,
          status: existing.status,
          payout: Number(existing.payout),
          duplicate: true,
        };
      }

      // Pending can still settle to approved or rejected. Only the pending -> approved
      // transition credits the wallet, and the row lock makes that happen exactly once.
      if (existing) {
        if (existing.status !== "PENDING") {
          return {
            ok: true,
            conversionId: existing.id,
            clickId,
            status: existing.status,
            payout: Number(existing.payout),
            duplicate: true,
          };
        }

        await tx
          .update(cpaConversion)
          .set({ status, postbackData: raw })
          .where(and(eq(cpaConversion.id, existing.id), eq(cpaConversion.status, "PENDING")));

        if (status === "APPROVED") {
          await tx
            .update(user)
            .set({
              balance: sql`${user.balance} + ${existing.payout}`,
              totalEarned: sql`${user.totalEarned} + ${existing.payout}`,
            })
            .where(eq(user.id, existing.userId));
        }

        await writeAudit(
          existing.userId,
          "conversion",
          {
            conversionId: existing.id,
            clickId,
            offerId: existing.offerId,
            payout: Number(existing.payout),
            status,
            transition: "PENDING",
          },
          tx,
        );

        return {
          ok: true,
          conversionId: existing.id,
          clickId,
          status,
          payout: Number(existing.payout),
          duplicate: false,
        };
      }

      if (status === "APPROVED" && row.offer.cap != null) {
        const [counted] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(cpaConversion)
          .where(
            and(
              eq(cpaConversion.offerId, row.offer.id),
              eq(cpaConversion.status, "APPROVED"),
              gte(cpaConversion.createdAt, startOfUtcDay()),
            ),
          );
        if (Number(counted?.n ?? 0) >= row.offer.cap) throw new CapReached();
      }

      const conversionId = createId("cnv");
      await tx.insert(cpaConversion).values({
        id: conversionId,
        clickId,
        offerId: row.offer.id,
        userId: row.click.userId,
        payout,
        status,
        postbackData: raw,
      });

      if (status === "APPROVED") {
        await tx
          .update(user)
          .set({
            balance: sql`${user.balance} + ${payout}`,
            totalEarned: sql`${user.totalEarned} + ${payout}`,
          })
          .where(eq(user.id, row.click.userId));
      }

      await writeAudit(
        row.click.userId,
        "conversion",
        {
          conversionId,
          clickId,
          offerId: row.offer.id,
          offerName: row.offer.name,
          payout,
          status,
        },
        tx,
      );

      return { ok: true, conversionId, clickId, status, payout, duplicate: false };
    });

    await log(clickId, row.click.userId, row.offer.id, raw, outcome.status.toLowerCase());
    if (!outcome.duplicate) {
      // Run after the response so a slow fraud query can never delay the advertiser's postback.
      after(() =>
        scoreConversion(outcome.conversionId).catch((error) =>
          console.error("[cpa] fraud scoring failed", outcome.conversionId, error),
        ),
      );
      void sendConversionWebhook(row.click.userId, {
        event: "conversion",
        conversionId: outcome.conversionId,
        clickId,
        offerId: row.offer.id,
        offerName: row.offer.name,
        status: outcome.status,
        payout: outcome.payout,
      }).catch(() => undefined);
    }
    return NextResponse.json(outcome, { headers: noStore });
  } catch (error) {
    if (error instanceof CapReached) {
      await log(clickId, row.click.userId, row.offer.id, raw, "cap_reached");
      return NextResponse.json({ error: "Daily cap reached for this offer" }, { status: 409, headers: noStore });
    }
    if (error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "23505") {
      await log(clickId, row.click.userId, row.offer.id, raw, "duplicate");
      return NextResponse.json({ ok: true, duplicate: true, clickId, status }, { headers: noStore });
    }
    console.error("[cpa] postback failed", error);
    await log(clickId, row.click.userId, row.offer.id, raw, "error");
    return NextResponse.json({ error: "Could not process postback" }, { status: 500, headers: noStore });
  }
}

async function legacyPostback(input: {
  clickId: string;
  transactionId: string;
  params: URLSearchParams;
  raw: Record<string, unknown>;
  requestedPayout: number | null;
}) {
  const { clickId, transactionId, params, raw } = input;
  const status = (params.get("status") ?? "").toLowerCase();
  const payout = input.requestedPayout ?? Number(params.get("payout") ?? "0");
  if (!Number.isFinite(payout) || payout < 0 || payout > 1_000_000) {
    await log(clickId, null, null, raw, "invalid_params");
    return NextResponse.json({ error: "Invalid postback parameters" }, { status: 400, headers: noStore });
  }

  const [row] = await db()
    .select({ click, offer })
    .from(click)
    .innerJoin(offer, eq(click.offerId, offer.id))
    .where(eq(click.id, clickId))
    .limit(1);
  if (!row) {
    await log(clickId, null, null, raw, "unknown_click");
    return NextResponse.json({ error: "Unknown click_id" }, { status: 404, headers: noStore });
  }

  const leadStatus =
    status === "approved" || status === "1" || status === "true"
      ? "approved"
      : status === "rejected" || status === "declined" || status === "0" || status === "false"
        ? "rejected"
        : "pending";

  try {
    await db().insert(cpaLead).values({
      id: createId("lead"),
      offerId: row.offer.id,
      partnerId: row.click.partnerId,
      clickId,
      transactionId,
      status: leadStatus,
      payoutAmount: Math.round(payout * 100),
      currency: row.offer.currency,
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "23505") {
      await log(clickId, null, row.offer.id, raw, "duplicate");
      return NextResponse.json({ ok: true, duplicate: true }, { headers: noStore });
    }
    console.error("[cpa] legacy postback failed", error);
    await log(clickId, null, row.offer.id, raw, "error");
    return NextResponse.json({ error: "Could not process postback" }, { status: 500, headers: noStore });
  }

  await log(clickId, null, row.offer.id, raw, leadStatus);
  return NextResponse.json({ ok: true, lead_id: transactionId }, { headers: noStore });
}
