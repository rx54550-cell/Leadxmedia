import { cpaClick, cpaConversion, cpaOffer, fraudCases, user } from "@leadxmedia/db";
import { desc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createId } from "@/lib/id";
import { db } from "@/server/db";
import { scoreConversion } from "@/server/fraud-engine";

async function fixture(ua = "HeadlessChrome/120", ip = "45.33.12.34", country = "US") {
  const userId = crypto.randomUUID();
  await db().insert(user).values({
    id: userId,
    name: "Publisher",
    email: `publisher-${crypto.randomUUID()}@fraud.test`,
    balance: 0,
    totalEarned: 0,
  });
  const [offer] = await db()
    .insert(cpaOffer)
    .values({
      id: createId("off"),
      name: "Fraud Test Offer",
      payout: 10,
      advertiserName: "Test Advertiser",
      trackingUrl: "https://advertiser.test/offer",
      country: "US",
    })
    .returning();
  const clickId = createId("clk");
  await db().insert(cpaClick).values({
    id: clickId,
    offerId: offer!.id,
    userId,
    ip,
    userAgent: ua,
    country,
    subId: "sub-test",
    trafficSource: "facebook",
    createdAt: new Date(Date.now() - 60_000),
  });
  const conversionId = createId("cnv");
  await db().insert(cpaConversion).values({
    id: conversionId,
    clickId,
    offerId: offer!.id,
    userId,
    payout: 10,
    status: "PENDING",
  });
  return { userId, offer: offer!, conversionId };
}

describe("scoreConversion", () => {
  it("auto-approves a clean conversion and records the case", async () => {
    const f = await fixture("Mozilla/5.0 (Macintosh)", "8.8.8.8");
    const scored = await scoreConversion(f.conversionId);
    expect(scored?.band).toBe("APPROVE");
    expect(scored?.status).toBe("APPROVED");

    const [row] = await db()
      .select()
      .from(fraudCases)
      .where(eq(fraudCases.subjectId, f.conversionId));
    expect(row?.score).toBe(0);
    expect(row?.signals).toEqual([]);
  });

  it("auto-rejects when several layers agree and stores the reason", async () => {
    const f = await fixture("HeadlessChrome/120", "45.33.12.34", "BD");
    const scored = await scoreConversion(f.conversionId);
    expect(scored?.band).toBe("REJECT");
    expect(scored?.status).toBe("REJECTED");

    const [conversion] = await db()
      .select()
      .from(cpaConversion)
      .where(eq(cpaConversion.id, f.conversionId));
    expect(conversion?.status).toBe("REJECTED");
    expect(conversion?.postbackData).toMatchObject({ rejected_by: "fraud-engine" });

    const [row] = await db()
      .select()
      .from(fraudCases)
      .where(eq(fraudCases.subjectId, f.conversionId));
    expect(row?.primaryReason).toContain("Automation user agent");
    expect(row?.score).toBeGreaterThanOrEqual(70);
  });

  it("is idempotent: scoring the same conversion twice keeps one case", async () => {
    const f = await fixture("Mozilla/5.0", "8.8.8.8");
    await scoreConversion(f.conversionId);
    await scoreConversion(f.conversionId);
    const rows = await db()
      .select()
      .from(fraudCases)
      .where(eq(fraudCases.subjectId, f.conversionId))
      .orderBy(desc(fraudCases.createdAt));
    expect(rows).toHaveLength(1);
  });
});
