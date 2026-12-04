"use client";

import dynamic from "next/dynamic";

/**
 * Toasts are only needed after a user action (signup, a dashboard mutation), so
 * the sonner runtime is split into its own async chunk. The landing page never
 * downloads it; it is fetched after hydration.
 */
const Toaster = dynamic(() => import("sonner").then((m) => m.Toaster), {
  ssr: false,
  loading: () => null,
});

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster
        position="bottom-right"
        closeButton
        duration={4000}
        toastOptions={{
          className: "!bg-surface !text-fg !border-border !shadow-lg !rounded-xl !text-[13px] !font-sans",
        }}
      />
    </>
  );
}
