"use client";

import { useRef } from "react";
import { SiteLinks } from "./chrome";
import { useFitAboveKeyboard } from "./useFitAboveKeyboard";

/**
 * The full-window background every screen sits on. The home page wraps the
 * game in it, and the Storybook screen stories use the same frame so their
 * snapshots match what players see.
 */
export function StageFrame({ children }: { children: React.ReactNode }) {
  const frameRef = useRef<HTMLDivElement>(null);
  useFitAboveKeyboard(frameRef);
  return (
    // The background fills the whole window at every size. The game sits
    // straight on it rather than inside a bordered card, so the browser
    // window is the only frame. While a phone keyboard is up it is held over
    // the part of the screen that is still visible (see useFitAboveKeyboard).
    // It is also the "stage" container the stage-short variant measures.
    <div
      ref={frameRef}
      className="stage relative flex h-dvh w-full flex-col overflow-hidden [container:stage/size]"
    >
      {/* Below desktop width the game keeps a phone-width column. */}
      <div className="relative mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col lg:max-w-none">
        {children}
      </div>
      {/* Desktop only. Phones show these at the end of the result screens. Under
          a screen with its own orange footer, this carries on from it. */}
      <div className="hidden flex-none border-t-4 border-ink bg-tang lg:block [:has(footer)+&]:-mt-px [:has(footer)+&]:border-t-0">
        <SiteLinks className="mx-auto flex max-w-[1344px] items-center justify-between px-8 py-1" />
      </div>
    </div>
  );
}
