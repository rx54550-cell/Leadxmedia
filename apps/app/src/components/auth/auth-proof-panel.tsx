import { ArrowRight, Link2, ShieldCheck, Target, Wallet } from "@leadxmedia/ui/icons";

const STEPS = [
  { icon: Target, title: "Pick Offer" },
  { icon: Link2, title: "Share Link" },
  { icon: Wallet, title: "Get Paid" },
] as const;

const PAYMENTS = ["PayPal", "Payoneer", "Wise", "Binance"] as const;

/**
 * The proof half of the signup and login pages: what a new publisher gets, in words a
 * first-timer understands. The only number shown is the sample counter, labelled as sample
 * data, so nothing here claims an income someone has not earned.
 */
export function AuthProofPanel() {
  return (
    <aside className="relative isolate overflow-hidden rounded-[24px] bg-[#0B1A33] p-5 text-white sm:p-7 lg:p-8">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-24 -right-20 size-64 rounded-full bg-[#16A34A]/25 blur-[80px]" />
        <div className="absolute -bottom-28 -left-16 size-64 rounded-full bg-[#1D4ED8]/30 blur-[80px]" />
        <div className="absolute inset-0 bg-[linear-gradient(145deg,rgba(255,255,255,0.06),transparent_45%)]" />
      </div>

      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[9.5px] font-semibold tracking-[0.14em] text-[#86EFAC] uppercase">
          <span className="relative flex size-2" aria-hidden>
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#4ADE80] opacity-70" />
            <span className="relative inline-flex size-2 rounded-full bg-[#4ADE80]" />
          </span>
          Live network
        </span>
        <span className="text-[10px] font-medium text-white/40">Updated today</span>
      </div>

      <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
        <p className="text-[24px] leading-none font-semibold tracking-[-0.035em] text-white sm:text-[27px]">
          1,284{" "}
          <span className="text-[12.5px] font-medium tracking-normal text-white/65">
            publishers joined this week
          </span>
        </p>
        <p className="mt-2 text-[10px] leading-4 text-white/40">* Sample data</p>
      </div>

      <ol className="mt-4 grid grid-cols-3 gap-2" aria-label="How it works">
        {STEPS.map((step, index) => {
          const StepIcon = step.icon;
          return (
            <li
              key={step.title}
              className="relative rounded-xl border border-white/10 bg-white/[0.04] p-3"
            >
              <span className="grid size-8 place-items-center rounded-lg bg-[#16A34A]/15 text-[#86EFAC]">
                <StepIcon size={16} aria-hidden />
              </span>
              <span className="mt-2 block text-[9.5px] font-semibold tracking-[0.1em] text-white/40 uppercase">
                Step {index + 1}
              </span>
              <span className="block text-[11.5px] leading-4 font-semibold text-white">
                {step.title}
              </span>
              {index < STEPS.length - 1 ? (
                <ArrowRight
                  size={12}
                  aria-hidden
                  className="absolute top-5 -right-[11px] z-10 hidden text-white/30 sm:block"
                />
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="mt-4">
        <p className="text-[9.5px] font-semibold tracking-[0.14em] text-white/40 uppercase">
          Payouts via
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {PAYMENTS.map((payment) => (
            <span
              key={payment}
              className="text-[13px] font-semibold tracking-[-0.01em] text-white/75"
            >
              {payment}
            </span>
          ))}
        </div>
      </div>

      <p className="mt-4 text-[10.5px] leading-5 text-white/55">
        Min Payout <span className="font-semibold text-white/85">$10</span>
        <span className="mx-1.5 text-white/25" aria-hidden>
          •
        </span>
        Weekly Payout
        <span className="mx-1.5 text-white/25" aria-hidden>
          •
        </span>
        Works in 150+ Countries
        <span className="mx-1.5 text-white/25" aria-hidden>
          •
        </span>
        18+ Only
      </p>

      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#16A34A]/25 bg-[#16A34A]/10 p-3">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#86EFAC]" aria-hidden />
        <p className="text-[10.5px] leading-5 text-white/80">
          <span className="font-semibold text-white">No Card. No NID. No Investment.</span> Delete
          account in 1 click if you don&apos;t like it.
        </p>
      </div>

      <div className="mt-4 border-t border-white/10 pt-4">
        <p className="text-[12.5px] leading-5 font-semibold text-[#86EFAC]">
          Fastest Way To Your First $10
        </p>
        <p className="mt-1 text-[10.5px] leading-5 text-white/50">
          2,400+ Offers
          <span className="mx-1.5 text-white/20" aria-hidden>
            •
          </span>
          Real-Time Stats
          <span className="mx-1.5 text-white/20" aria-hidden>
            •
          </span>
          Weekly Payout
        </p>
      </div>
    </aside>
  );
}
