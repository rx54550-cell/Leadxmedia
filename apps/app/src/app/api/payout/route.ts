import { NextRequest, NextResponse } from "next/server";
import { internationalMethods, roundMoney } from "@/lib/payout-methods";
import { getSession } from "@/server/auth";
import {
  CoreError,
  getWalletSnapshot,
  MIN_PAYOUT,
  requestPayout,
} from "@/server/cpa-core";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStore });
  if (session.user.role === "ADVERTISER") {
    return NextResponse.json({ error: "Publisher account required" }, { status: 403, headers: noStore });
  }

  const wallet = await getWalletSnapshot(session.user.id);
  return NextResponse.json({ wallet, minimum: MIN_PAYOUT, methods: internationalMethods }, { headers: noStore });
}

async function body(req: NextRequest): Promise<Record<string, unknown>> {
  const contentType = req.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) {
      const json = (await req.json()) as unknown;
      if (json && typeof json === "object" && !Array.isArray(json)) return json as Record<string, unknown>;
      return {};
    }
    if (contentType.includes("form")) {
      const form = await req.formData();
      return Object.fromEntries(
        Array.from(form.entries()).map(([key, value]) => [key, typeof value === "string" ? value : ""]),
      );
    }
  } catch {
    return {};
  }
  return {};
}

function amountOf(value: unknown): number | undefined {
  if (value == null || value === "") return undefined;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? roundMoney(n) : Number.NaN;
}

/**
 * POST /api/payout  { amount?, method?, account?, accountName? }
 *
 * The balance is read and locked inside the transaction. A request below $10 is rejected
 * before any row is written. On success the amount leaves Available immediately and the
 * payout row becomes the Pending figure; audit_logs records the move.
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStore });
  if (session.user.role === "ADVERTISER") {
    return NextResponse.json({ error: "Publisher account required" }, { status: 403, headers: noStore });
  }

  const input = await body(req);
  try {
    const payout = await requestPayout(session.user.id, {
      amount: amountOf(input.amount),
      method: input.method == null ? undefined : String(input.method),
      account: input.account == null ? undefined : String(input.account),
      accountName: input.accountName == null ? undefined : String(input.accountName),
    });
    return NextResponse.json({ ok: true, ...payout }, { headers: noStore });
  } catch (error) {
    if (error instanceof CoreError) {
      return NextResponse.json(
        { ok: false, error: error.message, code: error.code },
        { status: error.status, headers: noStore },
      );
    }
    console.error("[cpa] payout failed", error);
    return NextResponse.json({ ok: false, error: "Could not create the payout." }, { status: 500, headers: noStore });
  }
}
