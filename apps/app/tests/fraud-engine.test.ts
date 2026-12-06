import { describe, expect, it } from "vitest";
import { decideFraudBand, scoreFraudRow } from "@/server/fraud-engine";

const signal = (points: number) => ({ key: "x", label: "x", points, detail: "x" });

const row = (overrides: Record<string, unknown> = {}) => ({
  conversion_id: "cnv_test",
  user_id: "usr_test",
  offer_id: "off_test",
  click_id: "clk_test",
  payout: 10,
  status: "PENDING",
  created_at: new Date("2026-01-01T12:00:10Z"),
  click_created_at: new Date("2026-01-01T12:00:00Z"),
  ip: "8.8.8.8",
  user_agent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
  country: "US",
  sub_id: "sub-1",
  traffic_source: "facebook",
  offer_payout: 10,
  offer_country: "All",
  offer_name: "Test offer",
  publisher_created_at: new Date("2025-06-01T00:00:00Z"),
  ip_clicks_window: 1,
  same_ua_offer_clicks: 1,
  same_ip_offer_conversions: 0,
  pub_clicks_7d: 100,
  pub_conversions_7d: 5,
  pub_conversions_1h: 1,
  pub_rejected_30d: 0,
  pub_fraud_logs_7d: 0,
  ip_countries_7d: 1,
  ip_publishers_7d: 1,
  ...overrides,
});

describe("fraud score bands", () => {
  it("auto-approves below 30", () => {
    expect(decideFraudBand(0, []).band).toBe("APPROVE");
    expect(decideFraudBand(29, [signal(29)]).band).toBe("APPROVE");
  });

  it("holds from 30 to 69", () => {
    expect(decideFraudBand(30, [signal(30)]).band).toBe("HOLD");
    expect(decideFraudBand(69, [signal(35), signal(34)]).band).toBe("HOLD");
  });

  it("rejects at 70 only when two signals agree", () => {
    expect(decideFraudBand(70, [signal(35), signal(35)]).band).toBe("REJECT");
    const lone = decideFraudBand(90, [signal(90)]);
    expect(lone.band).toBe("HOLD");
    expect(lone.score).toBe(69);
    expect(lone.oneSignalCap).toBe(true);
  });

  it("never lets a single layer auto-reject", () => {
    const verdict = scoreFraudRow(row({ user_agent: "Googlebot/2.1" }));
    expect(verdict.band).not.toBe("REJECT");
  });
});

describe("fraud layers", () => {
  it("scores a clean conversion as approved", () => {
    const verdict = scoreFraudRow(row());
    expect(verdict.signals).toHaveLength(0);
    expect(verdict.score).toBe(0);
    expect(verdict.band).toBe("APPROVE");
  });

  it("combines bot, datacenter and duplicate signals into a rejection", () => {
    const verdict = scoreFraudRow(
      row({
        user_agent: "HeadlessChrome/120",
        ip: "45.33.12.34",
        same_ip_offer_conversions: 2,
      }),
    );
    expect(verdict.signals.map((s) => s.key)).toEqual(
      expect.arrayContaining(["bot_user_agent", "datacenter_ip", "duplicate_ip_conversion"]),
    );
    expect(verdict.band).toBe("REJECT");
    expect(verdict.score).toBeGreaterThanOrEqual(70);
  });

  it("flags a GEO mismatch and an instant conversion without rejecting", () => {
    const verdict = scoreFraudRow(
      row({
        country: "BD",
        offer_country: "US",
        created_at: new Date("2026-01-01T12:00:01Z"),
      }),
    );
    expect(verdict.signals.map((s) => s.key)).toEqual(
      expect.arrayContaining(["geo_mismatch", "instant_conversion"]),
    );
    expect(verdict.band).toBe("HOLD");
  });

  it("flags a payout above the offer value", () => {
    const verdict = scoreFraudRow(row({ payout: 50, offer_payout: 10 }));
    expect(verdict.signals.map((s) => s.key)).toContain("payout_anomaly");
    expect(verdict.score).toBe(35);
  });
});
