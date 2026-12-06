import { ActionForm, Field, Select, TextArea, type FormAction } from "../_components/action-form";
import type { OfferCreative, OfferGoal } from "@leadxmedia/db";

export type OfferFormValues = {
  id?: string;
  name: string;
  description: string;
  advertiserName: string;
  advertiserId: string;
  category: string;
  type: string;
  payoutModel: string;
  payout: number;
  advertiserRevenue: number;
  budget: number;
  country: string;
  geos: string[];
  device: string;
  os: string;
  carrier: string;
  cap: number | null;
  totalCap: number | null;
  perPublisherCap: number | null;
  trackingUrl: string;
  postbackUrl: string;
  status: string;
  visibility: string;
  managerId: string;
  scheduleStart: Date | null;
  scheduleEnd: Date | null;
  dayParting: string[];
  smartLink: boolean;
  isTop: boolean;
  isTrending: boolean;
  isLockerOnly: boolean;
  isFastPay: boolean;
  allowedTraffic: string;
  prohibitedTraffic: string;
  goals: OfferGoal[];
  creatives: OfferCreative[];
  notes: string;
};

const localDateTime = (d: Date | null) => {
  if (!d) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const goalsText = (goals: OfferGoal[]) => goals.map((g) => `${g.name}|${g.payout}|${g.revenue}`).join("\n");
const creativesText = (creatives: OfferCreative[]) => creatives.map((c) => `${c.type}|${c.name}|${c.url}`).join("\n");

export function OfferForm({
  action,
  values,
  managers,
  advertisers,
  submit,
}: {
  action: FormAction;
  values: OfferFormValues;
  managers: { id: string; label: string }[];
  advertisers: { id: string; label: string }[];
  submit: string;
}) {
  return (
    <ActionForm action={action} submit={submit}>
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="mb-3 text-[14px] font-medium text-fg">Basics</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Offer name" name="name" defaultValue={values.name} required />
          <Field label="Advertiser name" name="advertiserName" defaultValue={values.advertiserName} />
          <Select
            label="Advertiser account"
            name="advertiserId"
            defaultValue={values.advertiserId}
            options={[{ value: "", label: "Unlinked" }, ...advertisers.map((a) => ({ value: a.id, label: a.label }))]}
          />
          <Field label="Category" name="category" defaultValue={values.category} />
          <Select
            label="Offer type"
            name="type"
            defaultValue={values.type}
            options={["Mobile App", "SOI", "DOI", "CPS"].map((t) => ({ value: t, label: t }))}
          />
          <Select
            label="Payout model"
            name="payoutModel"
            defaultValue={values.payoutModel}
            options={["CPA", "CPL", "CPI", "CPS", "CPC", "REVSHARE", "HYBRID"].map((t) => ({ value: t, label: t }))}
          />
          <Field
            label="Publisher payout (USD)"
            name="payout"
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            defaultValue={values.payout}
          />
          <Field
            label="Advertiser revenue (USD)"
            name="advertiserRevenue"
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            defaultValue={values.advertiserRevenue}
          />
          <Field
            label="Budget (USD)"
            name="budget"
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            defaultValue={values.budget}
          />
          <Select
            label="Manager"
            name="managerId"
            defaultValue={values.managerId}
            options={[{ value: "", label: "Unassigned" }, ...managers.map((m) => ({ value: m.id, label: m.label }))]}
          />
          <Select
            label="Status"
            name="status"
            defaultValue={values.status}
            options={["DRAFT", "PENDING", "APPROVED", "PAUSED", "ARCHIVED", "REJECTED"].map((s) => ({ value: s, label: s }))}
          />
          <Select
            label="Visibility"
            name="visibility"
            defaultValue={values.visibility}
            options={["PUBLIC", "PRIVATE", "REQUEST"].map((s) => ({ value: s, label: s }))}
          />
        </div>
        <div className="mt-3">
          <TextArea label="Description" name="description" defaultValue={values.description} rows={3} />
        </div>
      </section>

      <section className="mt-4 rounded-xl border border-border bg-surface p-5">
        <h2 className="mb-3 text-[14px] font-medium text-fg">Targeting &amp; caps</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Primary GEO (ISO-2 or All)" name="country" defaultValue={values.country} placeholder="US" />
          <Field label="Extra GEOs (comma separated)" name="geos" defaultValue={values.geos.join(", ")} placeholder="US, GB, CA" />
          <Select label="Device" name="device" defaultValue={values.device} options={["iOS", "Android", "Desktop", "All"].map((d) => ({ value: d, label: d }))} />
          <Field label="OS" name="os" defaultValue={values.os} placeholder="All" />
          <Field label="Carrier" name="carrier" defaultValue={values.carrier} placeholder="All" />
          <Field
            label="Daily cap (conversions)"
            name="cap"
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            hint="Whole conversions; decimals are rounded."
            defaultValue={values.cap ?? ""}
          />
          <Field
            label="Total cap (conversions)"
            name="totalCap"
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            hint="Whole conversions; decimals are rounded."
            defaultValue={values.totalCap ?? ""}
          />
          <Field
            label="Per-publisher cap (conversions)"
            name="perPublisherCap"
            type="number"
            step="1"
            min="0"
            inputMode="numeric"
            defaultValue={values.perPublisherCap ?? ""}
          />
          <Field label="Schedule start" name="scheduleStart" type="datetime-local" defaultValue={localDateTime(values.scheduleStart)} />
          <Field label="Schedule end" name="scheduleEnd" type="datetime-local" defaultValue={localDateTime(values.scheduleEnd)} />
          <Field label="Day parting (UTC, comma separated)" name="dayParting" defaultValue={values.dayParting.join(", ")} placeholder="09:00-17:00" />
        </div>
      </section>

      <section className="mt-4 rounded-xl border border-border bg-surface p-5">
        <h2 className="mb-3 text-[14px] font-medium text-fg">Links &amp; traffic rules</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tracking URL" name="trackingUrl" defaultValue={values.trackingUrl} placeholder="https://…" required />
          <Field label="Advertiser postback URL (optional)" name="postbackUrl" defaultValue={values.postbackUrl} placeholder="https://…" />
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <TextArea label="Allowed traffic" name="allowedTraffic" defaultValue={values.allowedTraffic} rows={3} />
          <TextArea label="Prohibited traffic" name="prohibitedTraffic" defaultValue={values.prohibitedTraffic} rows={3} />
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-[12px] text-fg">
          <Check name="smartLink" label="Smart link" checked={values.smartLink} />
          <Check name="isTop" label="Top offer" checked={values.isTop} />
          <Check name="isTrending" label="Trending" checked={values.isTrending} />
          <Check name="isLockerOnly" label="Locker only" checked={values.isLockerOnly} />
          <Check name="isFastPay" label="Fast pay" checked={values.isFastPay} />
        </div>
      </section>

      <section className="mt-4 rounded-xl border border-border bg-surface p-5">
        <h2 className="mb-3 text-[14px] font-medium text-fg">Goals &amp; creatives</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextArea
            label="Goals — one per line: Name|payout|revenue"
            name="goals"
            defaultValue={goalsText(values.goals)}
            rows={4}
            placeholder={"Sale|12.5|18\nLead|2|3.5"}
          />
          <TextArea
            label="Creatives — one per line: TYPE|name|URL"
            name="creatives"
            defaultValue={creativesText(values.creatives)}
            rows={4}
            placeholder={"BANNER|300x250|https://…\nLANDING|Pre-lander|https://…"}
          />
        </div>
        <div className="mt-3">
          <TextArea label="Internal notes" name="notes" defaultValue={values.notes} rows={3} />
        </div>
      </section>
    </ActionForm>
  );
}

function Check({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return (
    <label className="inline-flex items-center gap-2">
      <input type="checkbox" name={name} defaultChecked={checked} className="h-4 w-4 rounded border-border" />
      <span>{label}</span>
    </label>
  );
}
