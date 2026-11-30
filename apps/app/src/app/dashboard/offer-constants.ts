import type { CpaOfferType } from "@leadxmedia/db";

/** The labels advertisers see; the network stores its own offer types. */
export const OFFER_CATEGORIES = ["Survey", "App", "Trial", "Lead"] as const;
export type OfferCategory = (typeof OFFER_CATEGORIES)[number];

export const CATEGORY_TO_TYPE: Record<OfferCategory, CpaOfferType> = {
  Survey: "SOI",
  App: "Mobile App",
  Trial: "CPS",
  Lead: "DOI",
};

const TYPE_TO_CATEGORY: Record<string, OfferCategory> = {
  SOI: "Survey",
  "Mobile App": "App",
  CPS: "Trial",
  DOI: "Lead",
};

export const categoryForType = (type: string): OfferCategory => TYPE_TO_CATEGORY[type] ?? "Survey";
