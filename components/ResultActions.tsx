"use client";

import { ComicButton } from "./comic/ui";
import { useIsWide } from "./comic/useIsWide";
import { EnterHint, useEnterKey } from "./keyboard";

export interface ResultAction {
  label: string;
  onClick: () => void;
}

/**
 * The two buttons on a finished round. Enter presses the one that keeps you
 * playing, wherever it is: a share sheet is a detour nobody wants to open by
 * accident.
 */
export function ResultActions({
  main,
  other,
  enter,
}: {
  main: ResultAction;
  other: ResultAction;
  enter: "main" | "other";
}) {
  const wide = useIsWide();
  useEnterKey(() => (enter === "main" ? main : other).onClick());

  return (
    <>
      <ComicButton
        onTang={!wide}
        onClick={main.onClick}
        aria-keyshortcuts={enter === "main" ? "Enter" : undefined}
        className="min-h-[58px] flex-auto text-[18px]"
      >
        {main.label}
        {enter === "main" && <EnterHint />}
      </ComicButton>
      <ComicButton
        tone="sun"
        onTang={!wide}
        onClick={other.onClick}
        aria-keyshortcuts={enter === "other" ? "Enter" : undefined}
        className="min-h-[58px] flex-auto"
      >
        {other.label}
        {enter === "other" && <EnterHint />}
      </ComicButton>
    </>
  );
}
