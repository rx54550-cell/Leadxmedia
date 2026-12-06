import "server-only";

import {
  cpaConversion,
  fraudCases,
  type FraudBand,
  type FraudCaseStatus,
  type FraudSignal,
} from "@leadxmedia/db";
import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { createId } from "@/lib/id";
import { BOT_UA, inDatacenter, writeAudit } from "./cpa-core";
import { db, query } from "./db";

/**
 * The 15 independent checks that make up the CPA fraud score. Every layer is explainable and reads
 * only data we already store, so an admin can reproduce a decision months later. Points add up and
 * are capped at 100; a single layer can never auto-reject (see decideFraudBand).
 */
export const FRAUD_LAYERS = [
  {
    key: "bot_user_agent",
    label: "Automation user agent",
    points: 55,
    description: "The click came from a crawler, headless browser or another known automation string.",
  },
  {
    key: "datacenter_ip",
    label: "VPN or datacenter IP",
    points: 35,
    description: "The click IP sits in a hosting range commonly used by VPNs and click farms.",
  },
  {
    key: "ip_velocity",
    label: "IP click velocity",
    points: 25,
    description: "More than 30 clicks from the same IP inside a 40-minute window.",
  },
  {
    key: "fingerprint_reuse",
    label: "Repeated device fingerprint",
    points: 25,
    description: "The same user agent clicked the same offer more than five times in 24 hours.",
  },
  {
    key: "instant_conversion",
    label: "Conversion faster than a human",
    points: 20,
    description: "The conversion landed less than four seconds after the click.",
  },
  {
    key: "duplicate_ip_conversion",
    label: "Second conversion from one IP",
    points: 30,
    description: "Another conversion on the same offer arrived from the same IP in the last 24 hours.",
  },
  {
    key: "missing_attribution",
    label: "Missing sub id and traffic source",
    points: 10,
    description: "The click carries neither a publisher sub id nor a traffic source.",
  },
  {
    key: "impossible_cvr",
    label: "Conversion rate above 80%",
    points: 25,
    description: "The publisher converted more than 80% of at least ten tracked clicks in seven days.",
  },
  {
    key: "payout_anomaly",
    label: "Payout above the offer value",
    points: 35,
    description: "The conversion payout is more than 1.5× the offer payout stored on the campaign.",
  },
  {
    key: "geo_mismatch",
    label: "GEO outside offer targeting",
    points: 25,
    description: "The click country is outside the GEO the offer targets.",
  },
  {
    key: "shared_ip_publishers",
    label: "IP shared by several publishers",
    points: 25,
    description: "The same IP produced clicks for three or more publisher accounts in seven days.",
  },
  {
    key: "conversion_burst",
    label: "Conversion burst",
    points: 20,
    description: "The publisher sent 50 or more conversions in a single hour.",
  },
  {
    key: "new_account_volume",
    label: "New account, high volume",
    points: 20,
    description: "An account younger than seven days already sent 30+ conversions.",
  },
  {
    key: "ip_country_churn",
    label: "One IP, several countries",
    points: 15,
    description: "Geo-IP shows the same address in three or more countries in seven days.",
  },
  {
    key: "prior_fraud",
    label: "Recent fraud history",
    points: 15,
    description: "The publisher has three or more refused clicks or five rejected conversions in 30 days.",
  },
] as const;

export type FraudLayerKey = (typeof FRAUD_LAYERS)[number]["key"];

const layer = (key: FraudLayerKey) => FRAUD_LAYERS.find((l) => l.key === key)!;

function signal(key: FraudLayerKey, detail: string): FraudSignal {
  const l = layer(key);
  return { key, label: l.label, points: l.points, detail };
}

export type FraudVerdict = {
  score: number;
  band: FraudBand;
  signals: FraudSignal[];
  /** True when a single signal scored 70+ and was capped into HOLD by the two-signal rule. */
  oneSignalCap: boolean;
};

/**
 * Turn raw layer hits into a band. A lone signal is capped at 69 no matter how strong it looks:
 * "never auto-block on one signal" is enforced here, not in the UI.
 */
export function decideFraudBand(rawScore: number, signals: FraudSignal[]): FraudVerdict {
  const clamped = Math.max(0, Math.min(100, Math.round(rawScore)));
  const oneSignalCap = signals.length <= 1 && clamped >= 70;
  const score = oneSignalCap ? 69 : clamped;
  const band: FraudBand = score < 30 ? "APPROVE" : score < 70 ? "HOLD" : "REJECT";
  return { score, band, signals, oneSignalCap };
}

type ScoredRow = {
  conversion_id: string;
  user_id: string;
  offer_id: string;
  click_id: string;
  payout: number;
  status: string;
  created_at: string | Date;
  click_created_at: string | Date | null;
  ip: string | null;
  user_agent: string | null;
  country: string | null;
  sub_id: string | null;
  traffic_source: string | null;
  offer_payout: number;
  offer_country: string | null;
  offer_name: string | null;
  publisher_created_at: string | Date;
  ip_clicks_window: number;
  same_ua_offer_clicks: number;
  same_ip_offer_conversions: number;
  pub_clicks_7d: number;
  pub_conversions_7d: number;
  pub_conversions_1h: number;
  pub_rejected_30d: number;
  pub_fraud_logs_7d: number;
  ip_countries_7d: number;
  ip_publishers_7d: number;
};

const toTime = (value: string | Date | null): number => {
  if (!value) return 0;
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
};

/** Pure scoring pass; exported so tests can feed a fixture row without touching the database. */
export function scoreFraudRow(row: ScoredRow): FraudVerdict {
  const signals: FraudSignal[] = [];

  if (row.user_agent && BOT_UA.test(row.user_agent)) {
    signals.push(signal("bot_user_agent", `User agent: ${row.user_agent.slice(0, 120)}`));
  }

  if (row.ip && inDatacenter(row.ip)) {
    signals.push(signal("datacenter_ip", `${row.ip} belongs to a hosting/VPN range.`));
  }

  if (row.ip_clicks_window > 30) {
    signals.push(signal("ip_velocity", `${row.ip_clicks_window} clicks from ${row.ip} in the window.`));
  }

  if (row.same_ua_offer_clicks > 5) {
    signals.push(
      signal("fingerprint_reuse", `Same device clicked this offer ${row.same_ua_offer_clicks} times in 24 hours.`),
    );
  }

  const delay = toTime(row.created_at) - toTime(row.click_created_at);
  if (row.click_created_at && delay >= 0 && delay < 4_000) {
    signals.push(signal("instant_conversion", `Conversion arrived ${Math.max(0, Math.round(delay / 1000))}s after the click.`));
  }

  if (row.same_ip_offer_conversions > 0) {
    signals.push(
      signal("duplicate_ip_conversion", `${row.same_ip_offer_conversions} other conversion(s) from ${row.ip} in 24 hours.`),
    );
  }

  if (!row.sub_id && !row.traffic_source) {
    signals.push(signal("missing_attribution", "This click has no sub id and no traffic source."));
  }

  if (row.pub_clicks_7d >= 10 && row.pub_conversions_7d / Math.max(1, row.pub_clicks_7d) > 0.8) {
    const cr = Math.round((row.pub_conversions_7d / row.pub_clicks_7d) * 100);
    signals.push(signal("impossible_cvr", `${row.pub_conversions_7d}/${row.pub_clicks_7d} clicks converted (${cr}%).`));
  }

  if (row.offer_payout > 0 && row.payout > row.offer_payout * 1.5) {
    signals.push(
      signal("payout_anomaly", `Payout ${row.payout} is above the offer payout ${row.offer_payout}.`),
    );
  }

  const target = row.offer_country?.trim() ?? "";
  if (target && target.toLowerCase() !== "all" && row.country && row.country.toUpperCase() !== target.toUpperCase()) {
    signals.push(signal("geo_mismatch", `Click from ${row.country}, offer targets ${target}.`));
  }

  if (row.ip_publishers_7d >= 3) {
    signals.push(signal("shared_ip_publishers", `${row.ip} served ${row.ip_publishers_7d} publisher accounts.`));
  }

  if (row.pub_conversions_1h >= 50) {
    signals.push(signal("conversion_burst", `${row.pub_conversions_1h} conversions in the last hour.`));
  }

  const accountAge = toTime(row.created_at) - toTime(row.publisher_created_at);
  if (accountAge >= 0 && accountAge < 7 * 86_400_000 && row.pub_conversions_7d >= 30) {
    signals.push(signal("new_account_volume", `Account under a week old already sent ${row.pub_conversions_7d} conversions.`));
  }

  if (row.ip_countries_7d >= 3) {
    signals.push(signal("ip_country_churn", `${row.ip} appeared in ${row.ip_countries_7d} countries this week.`));
  }

  if (row.pub_fraud_logs_7d >= 3 || row.pub_rejected_30d >= 5) {
    signals.push(
      signal(
        "prior_fraud",
        `${row.pub_fraud_logs_7d} refused clicks in 7 days and ${row.pub_rejected_30d} rejected conversions in 30 days.`,
      ),
    );
  }

  return decideFraudBand(
    signals.reduce((total, s) => total + s.points, 0),
    signals,
  );
}

const SCORE_QUERY = (conversionId: string) => sql`
  select
    v.id as conversion_id,
    v.user_id,
    v.offer_id,
    v.click_id,
    v.payout::float8 as payout,
    v.status,
    v.created_at,
    c.created_at as click_created_at,
    c.ip,
    c.user_agent,
    c.country,
    c.sub_id,
    c.traffic_source,
    coalesce(o.payout, 0)::float8 as offer_payout,
    o.country as offer_country,
    o.name as offer_name,
    u.created_at as publisher_created_at,
    (
      select count(*)::int from cpa_click c2
      where c2.ip = c.ip
        and c2.created_at between c.created_at - interval '20 minutes' and c.created_at + interval '20 minutes'
    ) as ip_clicks_window,
    (
      select count(*)::int from cpa_click c2
      where c2.user_agent = c.user_agent
        and c2.offer_id = c.offer_id
        and c2.created_at between c.created_at - interval '24 hours' and c.created_at
    ) as same_ua_offer_clicks,
    (
      select count(*)::int from cpa_conversion v2
      join cpa_click c2 on c2.id = v2.click_id
      where c2.ip = c.ip and v2.offer_id = v.offer_id and v2.id <> v.id
        and v2.created_at >= now() - interval '24 hours'
    ) as same_ip_offer_conversions,
    (
      select count(*)::int from cpa_click c3
      where c3.user_id = v.user_id and c3.created_at >= now() - interval '7 days'
    ) as pub_clicks_7d,
    (
      select count(*)::int from cpa_conversion v3
      where v3.user_id = v.user_id and v3.created_at >= now() - interval '7 days'
    ) as pub_conversions_7d,
    (
      select count(*)::int from cpa_conversion v3
      where v3.user_id = v.user_id and v3.created_at >= now() - interval '1 hour'
    ) as pub_conversions_1h,
    (
      select count(*)::int from cpa_conversion v3
      where v3.user_id = v.user_id and v3.status = 'REJECTED'
        and v3.created_at >= now() - interval '30 days'
    ) as pub_rejected_30d,
    (
      select count(*)::int from fraud_logs f
      where f.user_id = v.user_id and f.created_at >= now() - interval '7 days'
    ) as pub_fraud_logs_7d,
    (
      select count(distinct c2.country)::int from cpa_click c2
      where c2.ip = c.ip and c2.country is not null and c2.created_at >= now() - interval '7 days'
    ) as ip_countries_7d,
    (
      select count(distinct c2.user_id)::int from cpa_click c2
      where c2.ip = c.ip and c2.created_at >= now() - interval '7 days'
    ) as ip_publishers_7d
  from cpa_conversion v
  join cpa_click c on c.id = v.click_id
  join "user" u on u.id = v.user_id
  left join cpa_offer o on o.id = v.offer_id
  where v.id = ${conversionId}
  limit 1
`;

export type ScoredCase = {
  id: string;
  score: number;
  band: FraudBand;
  status: FraudCaseStatus;
  signals: FraudSignal[];
};

/**
 * Score one conversion and persist an idempotent case. Auto-reject only touches a PENDING
 * conversion: money already credited by an advertiser postback is never silently clawed back.
 */
export async function scoreConversion(conversionId: string): Promise<ScoredCase | null> {
  const [row] = await query<ScoredRow>(SCORE_QUERY(conversionId));
  if (!row) return null;

  const verdict = scoreFraudRow(row);
  const status: FraudCaseStatus =
    verdict.band === "APPROVE" ? "APPROVED" : verdict.band === "REJECT" ? "REJECTED" : "HOLD";
  const primary = [...verdict.signals].sort((a, b) => b.points - a.points)[0];

  const caseId = createId("frc");
  const inserted = await db()
    .insert(fraudCases)
    .values({
      id: caseId,
      subjectType: "conversion",
      subjectId: conversionId,
      userId: row.user_id,
      offerId: row.offer_id,
      clickId: row.click_id,
      score: verdict.score,
      band: verdict.band,
      status,
      signals: verdict.signals,
      primaryReason: primary ? `${primary.label}: ${primary.detail}` : "",
      decisionReason:
        verdict.band === "APPROVE"
          ? "Auto-approved: score below 30."
          : verdict.band === "REJECT"
            ? "Auto-rejected: two or more independent layers agreed."
            : "Held for manual review.",
      decidedBy: verdict.band === "HOLD" ? null : "fraud-engine",
      decidedAt: verdict.band === "HOLD" ? null : new Date(),
    })
    .onConflictDoNothing({ target: [fraudCases.subjectType, fraudCases.subjectId] })
    .returning({ id: fraudCases.id });

  if (!inserted.length) {
    const [existing] = await db()
      .select({
        id: fraudCases.id,
        score: fraudCases.score,
        band: fraudCases.band,
        status: fraudCases.status,
        signals: fraudCases.signals,
      })
      .from(fraudCases)
      .where(and(eq(fraudCases.subjectType, "conversion"), eq(fraudCases.subjectId, conversionId)))
      .limit(1);
    return (existing as ScoredCase | undefined) ?? null;
  }

  if (verdict.band === "REJECT") {
    const reason = primary ? `${primary.label}: ${primary.detail}` : "Fraud score above 70.";
    await db()
      .update(cpaConversion)
      .set({
        status: "REJECTED",
        postbackData: sql`coalesce(${cpaConversion.postbackData}, '{}'::jsonb) || jsonb_build_object(
          'rejection_reason', ${reason}::text,
          'rejected_by', 'fraud-engine',
          'fraud_score', ${verdict.score}::int
        )`,
      })
      .where(and(eq(cpaConversion.id, conversionId), eq(cpaConversion.status, "PENDING")));
    await writeAudit(row.user_id, "conversion", {
      conversionId,
      offerId: row.offer_id,
      score: verdict.score,
      status: "REJECTED",
      reason,
      by: "fraud-engine",
    }).catch(() => undefined);
  }

  return { id: caseId, score: verdict.score, band: verdict.band, status, signals: verdict.signals };
}

/** Score recent pending conversions that do not have a case yet. Bounded so one click stays cheap. */
export async function runFraudScan(limit = 100): Promise<{ scanned: number; failures: number }> {
  const since = new Date(Date.now() - 7 * 86_400_000);
  const rows = await db()
    .select({ id: cpaConversion.id })
    .from(cpaConversion)
    .leftJoin(
      fraudCases,
      and(eq(fraudCases.subjectType, "conversion"), eq(fraudCases.subjectId, cpaConversion.id)),
    )
    .where(and(eq(cpaConversion.status, "PENDING"), gte(cpaConversion.createdAt, since), isNull(fraudCases.id)))
    .orderBy(desc(cpaConversion.createdAt))
    .limit(Math.max(1, Math.min(500, limit)));

  let failures = 0;
  for (const row of rows) {
    try {
      await scoreConversion(row.id);
    } catch (error) {
      failures += 1;
      console.error("[fraud] score failed", row.id, error);
    }
  }
  return { scanned: rows.length - failures, failures };
}
