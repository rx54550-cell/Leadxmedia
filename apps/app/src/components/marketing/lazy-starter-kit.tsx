"use client";

import dynamic from "next/dynamic";

/**
 * The starter-kit popup is an exit-intent/timed modal. It has no business being
 * in the first-load bundle: the component (and its form state) is fetched only
 * after hydration, and kept out of SSR entirely.
 */
const StarterKitPopup = dynamic(
  () => import("./starter-kit-popup").then((m) => m.StarterKitPopup),
  { ssr: false, loading: () => null },
);

export function LazyStarterKitPopup() {
  return <StarterKitPopup />;
}
