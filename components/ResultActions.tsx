"use client";

import { ComicButton } from "./comic/ui";
import { useIsWide } from "./comic/useIsWide";
import { EnterHint, useEnterKey } from "./keyboard";

export interface ResultAction {
  label: string;
  onClick: () => void;
}

/**
 * The two buttons on a finished round. `main` is the one that keeps you
 * playing, so it comes first and Enter presses it.
 */
export function ResultActions({
  main,
  other,
}: {
  main: ResultAction;
  other: ResultAction;
}) {
  const wide = useIsWide();
  useEnterKey(() => main.onClick());

  return (
    <>
      <ComicButton
        onTang={!wide}
        onClick={main.onClick}
        aria-keyshortcuts="Enter"
        className="min-h-[58px] flex-auto text-[18px]"
      >
        {main.label}
        <EnterHint />
      </ComicButton>
      <ComicButton
        tone="sun"
        onTang={!wide}
        onClick={other.onClick}
        className="min-h-[58px] flex-auto"
      >
        {other.label}
      </ComicButton>
    </>
  );
}
