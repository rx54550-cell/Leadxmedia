import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OfferForm, type OfferFormValues } from "@/app/admin/offers/form";

const values: OfferFormValues = {
  name: "Decimal offer",
  description: "",
  advertiserName: "Acme",
  advertiserId: "",
  category: "Mobile App",
  type: "SOI",
  payoutModel: "CPA",
  payout: 1.6,
  advertiserRevenue: 2,
  budget: 100.5,
  country: "US",
  geos: [],
  device: "All",
  os: "All",
  carrier: "All",
  cap: 10,
  totalCap: 200,
  perPublisherCap: null,
  trackingUrl: "https://advertiser.test/offer",
  postbackUrl: "",
  status: "DRAFT",
  visibility: "PUBLIC",
  managerId: "",
  scheduleStart: null,
  scheduleEnd: null,
  dayParting: [],
  smartLink: false,
  isTop: false,
  isTrending: false,
  isLockerOnly: false,
  isFastPay: false,
  allowedTraffic: "",
  prohibitedTraffic: "",
  goals: [{ name: "Sale", payout: 12.5, revenue: 18 }],
  creatives: [],
  notes: "",
};

async function renderOfferForm() {
  const html = renderToStaticMarkup(
    createElement(OfferForm, {
      action: async () => ({ ok: true }),
      values,
      managers: [],
      advertisers: [],
      submit: "Save offer",
    }),
  );
  return html;
}

const field = (html: string, name: string) => {
  const match = html.match(new RegExp(`<input[^>]*name="${name}"[^>]*>`));
  if (!match) throw new Error(`input ${name} not found`);
  return match[0];
};

describe("offer money fields", () => {
  it("accepts decimals for payout, revenue and budget", async () => {
    const html = await renderOfferForm();
    expect(field(html, "payout")).toContain('step="0.01"');
    expect(field(html, "advertiserRevenue")).toContain('step="0.01"');
    expect(field(html, "budget")).toContain('step="0.01"');
    expect(field(html, "payout")).toContain('value="1.6"');
    expect(field(html, "advertiserRevenue")).toContain('value="2"');
    expect(field(html, "budget")).toContain('value="100.5"');
  });

  it("does not block decimal input on caps", async () => {
    const html = await renderOfferForm();
    expect(field(html, "cap")).toContain('step="0.01"');
    expect(field(html, "totalCap")).toContain('step="0.01"');
  });
});
