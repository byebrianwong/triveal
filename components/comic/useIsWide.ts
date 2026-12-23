"use client";

import { useSyncExternalStore } from "react";

/** Tailwind's `lg`. The phone layout is used below it. */
const WIDE = "(min-width: 64rem)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia?.(WIDE);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

/**
 * True on a desktop-width window. For screens where the two layouts show
 * different things, such as one clue panel or all of them. Where only sizes
 * and positions differ, use Tailwind's `lg:` instead.
 */
export function useIsWide(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(WIDE)?.matches ?? false,
    () => false,
  );
}
