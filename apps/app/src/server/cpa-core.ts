import {
  auditLogs,
  cpaClick,
  cpaConversion,
  cpaOffer,
  cpaPayoutRequest,
  fraudLogs,
  postbackLogs,
  user,
  type AuditAction,
  type CpaPayoutMethod,
  type FraudReason,
} from "@leadxmedia/db";
import { and, desc, eq, gte, inArray, isNotNull, or, sql } from "drizzle-orm";
import { BlockList, isIP } from "node:net";
import { createId } from "@/lib/id";
import { feeFor, payoutMethod, roundMoney } from "@/lib/payout-methods";
import { db, type Tx } from "./db";

/* ------------------------------------------------------------------ periods and dates */

export const PERIODS = ["today", "7d", "30d"] as const;
export type Period = (typeof PERIODS)[number];

export const periodFrom = (value: string | null | undefined): Period =>
  value === "7d" || value === "30d" ? value : "today";

const startOfUtcDay = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

/** Inclusive UTC start for the selected reporting window. */
export function periodStart(period: Period, now = new Date()): Date {
  const start = startOfUtcDay(now);
  if (period === "7d") start.setUTCDate(start.getUTCDate() - 6);
  if (period === "30d") start.setUTCDate(start.getUTCDate() - 29);
  return start;
}

/* ------------------------------------------------------------------ fraud signals */

const DATACENTER_RANGES = [
  // AWS
  "3.0.0.0/8", "13.32.0.0/13", "13.224.0.0/12", "18.0.0.0/8", "52.0.0.0/8", "54.0.0.0/8", "35.72.0.0/13",
  // Google Cloud
  "34.0.0.0/8", "35.0.0.0/8", "104.196.0.0/14", "130.211.0.0/16", "146.148.0.0/17",
  // Azure
  "13.64.0.0/11", "20.0.0.0/8", "40.0.0.0/8", "51.104.0.0/15", "52.96.0.0/12",
  // DigitalOcean
  "104.131.0.0/16", "138.197.0.0/16", "142.93.0.0/16", "143.198.0.0/16", "159.203.0.0/16",
  "164.90.0.0/16", "165.227.0.0/16", "167.99.0.0/16", "174.138.0.0/16", "178.128.0.0/16",
  "188.166.0.0/16", "206.189.0.0/16",
  // Hetzner
  "5.9.0.0/16", "78.46.0.0/15", "88.198.0.0/16", "116.202.0.0/16", "138.201.0.0/16",
  "159.69.0.0/16", "176.9.0.0/16", "213.239.0.0/18",
  // OVH
  "51.38.0.0/16", "51.68.0.0/16", "51.75.0.0/16", "51.83.0.0/16", "51.89.0.0/16",
  "51.91.0.0/16", "54.36.0.0/16", "137.74.0.0/16", "145.239.0.0/16", "146.59.0.0/16",
  "149.202.0.0/16", "158.69.0.0/16", "178.32.0.0/15", "188.165.0.0/16",
  // Linode / Akamai
  "45.33.0.0/16", "45.56.0.0/16", "45.79.0.0/16", "50.116.0.0/16", "139.144.0.0/16",
  "143.42.0.0/16", "172.104.0.0/15", "173.255.192.0/18", "192.155.80.0/20",
  "194.195.208.0/20", "198.58.96.0/19",
  // Vultr
  "45.32.0.0/16", "45.63.0.0/16", "45.76.0.0/16", "45.77.0.0/16", "64.176.0.0/16",
  "66.42.0.0/16", "78.141.192.0/18", "95.179.128.0/17", "108.61.0.0/16", "136.244.64.0/18",
  "139.180.128.0/17", "149.28.0.0/16", "155.138.0.0/17", "158.247.0.0/16", "167.179.0.0/16",
  "173.199.64.0/18", "207.148.0.0/19", "209.222.0.0/18", "216.128.128.0/17",
];

const datacenter = new BlockList();
for (const range of DATACENTER_RANGES) {
  const [addr, bits] = range.split("/");
  if (!addr || !bits) continue;
  try {
    datacenter.addSubnet(addr, Number(bits), "ipv4");
  } catch {
    // a malformed range must never take tracking down
  }
}

export const BOT_UA =
  /(bot\b|crawler|spider|headlesschrome|headless browser|phantomjs|selenium|puppeteer|playwright|lighthouse|pagespeed|pingdom|uptime|monitor(?:ing)?|facebookexternalhit|slackbot|telegrambot|discordbot|googlebot|bingbot|yandex|baiduspider|semrush|ahrefs|mj12bot|dotbot|petalbot|bytespider|applebot|ia_archiver)/i;

export type FraudCheck = { reason: FraudReason; detail: string } | null;

export function inDatacenter(ip: string): boolean {
  const addr = ip.replace(/^::ffff:/i, "");
  const version = isIP(addr);
  return version === 4 && datacenter.check(addr, "ipv4");
}

/** Best-effort classification from the request itself. Cheap, deterministic and explainable. */
export function classifyFraud(input: {
  ip: string | null;
  userAgent: string | null;
  headers?: Headers;
}): FraudCheck {
  if (input.userAgent && BOT_UA.test(input.userAgent)) {
    return { reason: "bot", detail: "Known crawler or automation user agent" };
  }

  const headers = input.headers;
  const proxyId = headers?.get("x-proxy-id") ?? headers?.get("proxy-connection");
  if (proxyId) {
    return { reason: "proxy", detail: "Explicit proxy header present" };
  }

  if (input.ip && inDatacenter(input.ip)) {
    return { reason: "vpn", detail: "Hosting or datacenter network range" };
  }

  return null;
}

/* ------------------------------------------------------------------ click tracking */

export type TrackInput = {
  userId: string;
  offerId: string;
  /** Explicit click id from a generated /r/<click_id> link. */
  clickId?: string | null;
  linkId?: string | null;
  subId?: string | null;
  sub1?: string | null;
  sub2?: string | null;
  sub3?: string | null;
  sub4?: string | null;
  sub5?: string | null;
  trafficSource?: string | null;
  creative?: string | null;
  landingPage?: string | null;
  ip: string | null;
  userAgent: string | null;
  country: string | null;
  headers?: Headers;
};

export type TrackResult =
  | { ok: true; counted: true; clickId: string; destination: string; reason?: never }
  | { ok: true; counted: false; clickId: string; destination: string; reason: FraudReason }
  | { ok: false; error: string; status: number };

export function countryFromHeaders(headers: Headers): string | null {
  const raw =
    headers.get("x-vercel-ip-country") ??
    headers.get("cf-ipcountry") ??
    headers.get("x-country-code") ??
    "";
  const value = raw.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(value) ? value : null;
}

function destinationFor(raw: string, clickId: string | null, subs: (string | null | undefined)[]): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (clickId) url.searchParams.set("subId", clickId);
    subs.forEach((value, index) => {
      const clean = value?.trim().slice(0, 120);
      if (clean) url.searchParams.set(`sub${index + 1}`, clean);
    });
    return url.toString();
  } catch {
    return null;
  }
}

const allSubs = (input: TrackInput) => [
  input.sub1 ?? input.subId,
  input.sub2,
  input.sub3,
  input.sub4,
  input.sub5,
];

const fraudClickId = () => createId("frd");

async function logFraud(input: {
  clickId: string;
  userId: string;
  offerId: string;
  reason: FraudReason;
  ip: string | null;
}) {
  await db()
    .insert(fraudLogs)
    .values({
      id: createId("frd"),
      clickId: input.clickId,
      userId: input.userId,
      offerId: input.offerId,
      reason: input.reason,
      ip: input.ip,
    })
    .catch((error) => {
      console.error("[cpa] fraud log insert failed", error);
    });
}

/**
 * Record a click for a publisher, or refuse it as fraud.
 *
 * The order matters: cheap request signals first, then the 60-second IP + offer duplicate
 * window, and only then a real cpa_click row. Refused clicks never enter cpa_click, so every
 * revenue query stays clean without extra filters.
 */
export async function recordClick(input: TrackInput): Promise<TrackResult> {
  const [row] = await db()
    .select({
      offer: cpaOffer,
      publisher: user.id,
    })
    .from(cpaOffer)
    .innerJoin(user, eq(user.id, input.userId))
    .where(and(eq(cpaOffer.id, input.offerId), eq(cpaOffer.isActive, true)))
    .limit(1);

  if (!row) return { ok: false, error: "Offer or publisher not found", status: 404 };

  const fallbackDestination = destinationFor(row.offer.trackingUrl, null, allSubs(input));
  if (!fallbackDestination) return { ok: false, error: "Offer destination unavailable", status: 502 };

  const signal = classifyFraud({
    ip: input.ip,
    userAgent: input.userAgent,
    headers: input.headers,
  });
  if (signal) {
    const clickId = fraudClickId();
    await logFraud({
      clickId,
      userId: input.userId,
      offerId: input.offerId,
      reason: signal.reason,
      ip: input.ip,
    });
    return { ok: true, counted: false, clickId, destination: fallbackDestination, reason: signal.reason };
  }

  const clickId = input.clickId?.trim() || createId("clk");
  const destination = destinationFor(row.offer.trackingUrl, clickId, allSubs(input));
  if (!destination) return { ok: false, error: "Offer destination unavailable", status: 502 };

  try {
    const outcome = await db().transaction(async (tx) => {
      if (input.ip) {
        // Serialise the 60-second window per offer + IP, so two simultaneous requests cannot
        // both pass the duplicate check and insert a second valid click.
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtext(${`${input.offerId}:${input.ip}`})::bigint)`,
        );
        const since = new Date(Date.now() - 60_000);
        const [dupe] = await tx
          .select({ id: cpaClick.id })
          .from(cpaClick)
          .where(
            and(
              eq(cpaClick.offerId, input.offerId),
              eq(cpaClick.ip, input.ip),
              gte(cpaClick.createdAt, since),
            ),
          )
          .limit(1);
        if (dupe) {
          const fraudClickIdValue = fraudClickId();
          await tx.insert(fraudLogs).values({
            id: fraudClickId(),
            clickId: fraudClickIdValue,
            userId: input.userId,
            offerId: input.offerId,
            reason: "duplicate",
            ip: input.ip,
          });
          return { counted: false as const, clickId: fraudClickIdValue };
        }
      }

      await tx.insert(cpaClick).values({
        id: clickId,
        offerId: input.offerId,
        userId: input.userId,
        ip: input.ip,
        userAgent: input.userAgent?.slice(0, 500) ?? null,
        country: input.country,
        subId: (input.sub1 ?? input.subId)?.slice(0, 120) || null,
        sub1: input.sub1?.slice(0, 120) || null,
        sub2: input.sub2?.slice(0, 120) || null,
        sub3: input.sub3?.slice(0, 120) || null,
        sub4: input.sub4?.slice(0, 120) || null,
        sub5: input.sub5?.slice(0, 120) || null,
        trafficSource: input.trafficSource?.slice(0, 40) || null,
        creative: input.creative?.slice(0, 80) || null,
        landingPage: input.landingPage?.slice(0, 200) || null,
        linkId: input.linkId ?? null,
      });
      return { counted: true as const, clickId };
    });

    if (!outcome.counted) {
      return {
        ok: true,
        counted: false,
        clickId: outcome.clickId,
        destination: fallbackDestination,
        reason: "duplicate",
      };
    }

    return { ok: true, counted: true, clickId, destination };
  } catch (error) {
    console.error("[cpa] click insert failed", error);
    return { ok: false, error: "Could not record click", status: 500 };
  }
}

/* ------------------------------------------------------------------ stats */

export type StatsFilters = { period?: Period; geo?: string | null; device?: string | null };

export type PublisherStats = {
  period: Period;
  since: string;
  filters: { geo: string | null; device: string | null };
  validClicks: number;
  fraudBlocked: number;
  conversions: { pending: number; approved: number; rejected: number; total: number };
  approvedEarnings: number;
  pendingEarnings: number;
  epc: number;
  cr: number;
};

const deviceMatch = (device: string) => or(eq(cpaOffer.device, device as "iOS" | "Android" | "Desktop" | "All"), eq(cpaOffer.device, "All"));

function clickFilters(userId: string, since: Date, filters: StatsFilters) {
  const where = [eq(cpaClick.userId, userId), gte(cpaClick.createdAt, since)];
  if (filters.geo) where.push(eq(cpaClick.country, filters.geo));
  return where;
}

function conversionFilters(userId: string, since: Date, filters: StatsFilters) {
  const where = [eq(cpaConversion.userId, userId), gte(cpaConversion.createdAt, since)];
  if (filters.geo) where.push(eq(cpaClick.country, filters.geo));
  return where;
}

/** Every number here is a database aggregate for the signed-in publisher. */
export async function getPublisherStats(userId: string, filters: StatsFilters = {}): Promise<PublisherStats> {
  const period = filters.period ?? "today";
  const since = periodStart(period);
  const geo = filters.geo?.trim().toUpperCase() || null;
  const device = filters.device?.trim() || null;

  const clickWhere = clickFilters(userId, since, { geo });
  const conversionWhere = conversionFilters(userId, since, { geo });

  const clickQuery = db()
    .select({ n: sql<number>`count(*)::int` })
    .from(cpaClick)
    .innerJoin(cpaOffer, eq(cpaClick.offerId, cpaOffer.id))
    .where(and(...clickWhere, ...(device ? [deviceMatch(device)] : [])));

  const fraudQuery = db()
    .select({ n: sql<number>`count(*)::int` })
    .from(fraudLogs)
    .innerJoin(cpaOffer, eq(fraudLogs.offerId, cpaOffer.id))
    .where(
      and(
        eq(fraudLogs.userId, userId),
        gte(fraudLogs.createdAt, since),
        ...(geo ? [eq(cpaOffer.country, geo)] : []),
        ...(device ? [deviceMatch(device)] : []),
      ),
    );

  const conversionQuery = db()
    .select({
      pending: sql<number>`count(*) filter (where ${cpaConversion.status} = 'PENDING')::int`,
      approved: sql<number>`count(*) filter (where ${cpaConversion.status} = 'APPROVED')::int`,
      rejected: sql<number>`count(*) filter (where ${cpaConversion.status} = 'REJECTED')::int`,
      total: sql<number>`count(*)::int`,
      approvedEarnings: sql<number>`coalesce(sum(case when ${cpaConversion.status} = 'APPROVED' then ${cpaConversion.payout} else 0 end), 0)::float8`,
      pendingEarnings: sql<number>`coalesce(sum(case when ${cpaConversion.status} = 'PENDING' then ${cpaConversion.payout} else 0 end), 0)::float8`,
    })
    .from(cpaConversion)
    .innerJoin(cpaClick, eq(cpaConversion.clickId, cpaClick.id))
    .innerJoin(cpaOffer, eq(cpaConversion.offerId, cpaOffer.id))
    .where(and(...conversionWhere, ...(device ? [deviceMatch(device)] : [])));

  const [[clicks], [fraud], [conversions]] = await Promise.all([clickQuery, fraudQuery, conversionQuery]);

  const validClicks = Number(clicks?.n ?? 0);
  const approvedEarnings = Number(conversions?.approvedEarnings ?? 0);
  const pendingEarnings = Number(conversions?.pendingEarnings ?? 0);
  const total = Number(conversions?.total ?? 0);

  return {
    period,
    since: since.toISOString(),
    filters: { geo, device },
    validClicks,
    fraudBlocked: Number(fraud?.n ?? 0),
    conversions: {
      pending: Number(conversions?.pending ?? 0),
      approved: Number(conversions?.approved ?? 0),
      rejected: Number(conversions?.rejected ?? 0),
      total,
    },
    approvedEarnings,
    pendingEarnings,
    epc: validClicks > 0 ? approvedEarnings / validClicks : 0,
    cr: validClicks > 0 ? (total / validClicks) * 100 : 0,
  };
}

export type StatsFacets = { countries: string[]; devices: string[] };

/** Filter options come from rows the publisher actually has, never hard-coded guesses. */
export async function getStatsFacets(userId: string): Promise<StatsFacets> {
  const [countries, devices] = await Promise.all([
    db()
      .selectDistinct({ value: cpaClick.country })
      .from(cpaClick)
      .where(and(eq(cpaClick.userId, userId), isNotNull(cpaClick.country)))
      .orderBy(cpaClick.country),
    db()
      .selectDistinct({ value: cpaOffer.device })
      .from(cpaOffer)
      .where(eq(cpaOffer.isActive, true))
      .orderBy(cpaOffer.device),
  ]);
  return {
    countries: countries.map((r) => r.value).filter((v): v is string => Boolean(v)),
    devices: Array.from(new Set(devices.map((r) => r.value))),
  };
}

/* ------------------------------------------------------------------ wallet and history */

export type WalletSnapshot = {
  available: number;
  /** Payout requests that are in review or approved but not paid yet (money moved out of available). */
  pending: number;
  /** Conversion earnings still waiting for advertiser approval. */
  hold: number;
  lifetimeEarned: number;
  openPayouts: number;
};

export async function getWalletSnapshot(userId: string): Promise<WalletSnapshot> {
  const [[wallet], [payouts], [holds]] = await Promise.all([
    db()
      .select({ balance: user.balance, totalEarned: user.totalEarned })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1),
    db()
      .select({
        amount: sql<number>`coalesce(sum(${cpaPayoutRequest.amount}), 0)::float8`,
        n: sql<number>`count(*)::int`,
      })
      .from(cpaPayoutRequest)
      .where(and(eq(cpaPayoutRequest.userId, userId), inArray(cpaPayoutRequest.status, ["PENDING", "APPROVED"]))),
    db()
      .select({
        amount: sql<number>`coalesce(sum(${cpaConversion.payout}), 0)::float8`,
      })
      .from(cpaConversion)
      .where(and(eq(cpaConversion.userId, userId), eq(cpaConversion.status, "PENDING"))),
  ]);

  return {
    available: Number(wallet?.balance ?? 0),
    pending: Number(payouts?.amount ?? 0),
    hold: Number(holds?.amount ?? 0),
    lifetimeEarned: Number(wallet?.totalEarned ?? 0),
    openPayouts: Number(payouts?.n ?? 0),
  };
}

export async function getAuditLogs(userId: string, limit = 5) {
  return db()
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.userId, userId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(Math.max(1, Math.min(50, limit)));
}

export async function getPayoutHistory(userId: string, limit = 10) {
  return db()
    .select()
    .from(cpaPayoutRequest)
    .where(eq(cpaPayoutRequest.userId, userId))
    .orderBy(desc(cpaPayoutRequest.createdAt))
    .limit(Math.max(1, Math.min(50, limit)));
}

export async function writeAudit(
  userId: string,
  action: AuditAction,
  details: Record<string, unknown>,
  tx?: Tx,
) {
  const run = (tx ?? db())
    .insert(auditLogs)
    .values({ id: createId("aud"), userId, action, details });
  await run;
}

/** Login/sign-up trail. Deliberately swallowed: an audit failure must never block authentication. */
export async function logLogin(userId: string, details: Record<string, unknown>) {
  try {
    await writeAudit(userId, "login", details);
  } catch (error) {
    console.error("[cpa] login audit failed", error);
  }
}

/* ------------------------------------------------------------------ payout */

export class CoreError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 400, code = "bad_request") {
    super(message);
    this.name = "CoreError";
    this.status = status;
    this.code = code;
  }
}

export type PayoutInput = {
  amount?: number;
  method?: string;
  account?: string;
  accountName?: string;
};

export type PayoutResult = {
  payoutId: string;
  amount: number;
  fee: number;
  netAmount: number;
  method: CpaPayoutMethod;
  balance: number;
};

export const MIN_PAYOUT = 10;

/** Atomically move up to the requested amount from Available to Pending. */
export async function requestPayout(userId: string, input: PayoutInput = {}): Promise<PayoutResult> {
  const method = input.method ? payoutMethod(input.method) : payoutMethod("Binance");
  if (!method) throw new CoreError("Unknown payout method.", 400, "invalid_method");

  const account = (input.account ?? "").trim().slice(0, 200);
  const accountName = (input.accountName ?? "").trim().slice(0, 200);

  const result = await db().transaction(async (tx) => {
    const [wallet] = await tx
      .select({ balance: user.balance })
      .from(user)
      .where(eq(user.id, userId))
      .for("update");
    if (!wallet) throw new CoreError("Account not found.", 404, "user_not_found");

    const balance = Number(wallet.balance);
    if (balance < MIN_PAYOUT) {
      throw new CoreError(
        `A payout needs at least $${MIN_PAYOUT.toFixed(2)} available. You have $${balance.toFixed(2)}.`,
        400,
        "below_minimum",
      );
    }

    const requested = input.amount == null ? balance : roundMoney(Number(input.amount));
    if (!Number.isFinite(requested) || requested <= 0) {
      throw new CoreError("Enter a valid payout amount.", 400, "invalid_amount");
    }
    const minimum = Math.max(MIN_PAYOUT, method.min);
    if (requested < minimum) {
      throw new CoreError(
        `The minimum payout for ${method.name} is $${minimum.toFixed(2)}.`,
        400,
        "below_minimum",
      );
    }
    if (requested > balance) {
      throw new CoreError(`You can request up to $${balance.toFixed(2)} right now.`, 400, "over_balance");
    }

    const { fee, net } = feeFor(method, requested);
    const payoutId = createId("prq");

    await tx.insert(cpaPayoutRequest).values({
      id: payoutId,
      userId,
      amount: requested,
      method: method.id as CpaPayoutMethod,
      account,
      accountName,
      fee,
      netAmount: net,
      status: "PENDING",
    });

    await tx
      .update(user)
      .set({ balance: sql`${user.balance} - ${requested}` })
      .where(eq(user.id, userId));

    await writeAudit(
      userId,
      "payout_request",
      {
        payoutRequestId: payoutId,
        amount: requested,
        fee,
        netAmount: net,
        method: method.id,
        balanceBefore: balance,
        balanceAfter: roundMoney(balance - requested),
      },
      tx,
    );

    return {
      payoutId,
      amount: requested,
      fee,
      netAmount: net,
      method: method.id as CpaPayoutMethod,
      balance: roundMoney(balance - requested),
    };
  });

  return result;
}

/* ------------------------------------------------------------------ test conversion */

export type SimulatedConversion = {
  clickId: string;
  conversionId: string;
  offerId: string;
  offerName: string;
  payout: number;
};

/**
 * Test-only helper for the dashboard. It writes a real click and conversion so the next page
 * load proves the database path works; nothing is stored in a browser or mocked.
 */
export async function simulateConversion(userId: string, offerId?: string | null): Promise<SimulatedConversion> {
  const [offer] = await db()
    .select()
    .from(cpaOffer)
    .where(
      offerId
        ? and(eq(cpaOffer.id, offerId), eq(cpaOffer.isActive, true))
        : eq(cpaOffer.isActive, true),
    )
    .orderBy(cpaOffer.createdAt)
    .limit(1);
  if (!offer) throw new CoreError("No active offer is available to test.", 404, "no_offer");

  const clickId = createId("clk");
  const conversionId = createId("cnv");

  await db().transaction(async (tx) => {
    await tx.insert(cpaClick).values({
      id: clickId,
      offerId: offer.id,
      userId,
      ip: null,
      userAgent: "LeadXMedia test conversion",
      country: offer.country === "All" ? null : offer.country,
      subId: "test-only",
    });

    await tx.insert(cpaConversion).values({
      id: conversionId,
      clickId,
      offerId: offer.id,
      userId,
      payout: offer.payout,
      status: "APPROVED",
      postbackData: { test: true, source: "dashboard" },
    });

    await tx
      .update(user)
      .set({
        balance: sql`${user.balance} + ${offer.payout}`,
        totalEarned: sql`${user.totalEarned} + ${offer.payout}`,
      })
      .where(eq(user.id, userId));

    await writeAudit(
      userId,
      "conversion",
      {
        test: true,
        clickId,
        conversionId,
        offerId: offer.id,
        offerName: offer.name,
        payout: offer.payout,
        status: "APPROVED",
      },
      tx,
    );
  });

  return {
    clickId,
    conversionId,
    offerId: offer.id,
    offerName: offer.name,
    payout: offer.payout,
  };
}

/* ------------------------------------------------------------------ postback log helper */

export async function writePostbackLog(input: {
  clickId: string | null;
  userId: string | null;
  offerId: string | null;
  rawData: Record<string, unknown>;
  status: string;
}) {
  try {
    await db().insert(postbackLogs).values({
      id: createId("pbl"),
      clickId: input.clickId ?? "",
      userId: input.userId,
      offerId: input.offerId,
      rawData: input.rawData,
      status: input.status,
    });
  } catch (error) {
    console.error("[cpa] postback log insert failed", error);
  }
}
