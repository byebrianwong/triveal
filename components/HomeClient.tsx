"use client";

import { useCallback, useState } from "react";
import { DailyGame } from "./DailyGame";
import { HistorySheet } from "./HistorySheet";
import { PracticeGame } from "./PracticeGame";
import { PartyGame } from "./PartyGame";

type Mode = "daily" | "practice" | "party";

export function HomeClient() {
  const [mode, setMode] = useState<Mode>("daily");
  const [historyOpen, setHistoryOpen] = useState(false);
  const openHistory = useCallback(() => setHistoryOpen(true), []);
  const closeHistory = useCallback(() => setHistoryOpen(false), []);

  let screen: React.ReactNode;
  if (mode === "practice") {
    screen = (
      <PracticeGame
        onExit={() => setMode("daily")}
        onEnterParty={() => setMode("party")}
        onOpenHistory={openHistory}
      />
    );
  } else if (mode === "party") {
    screen = <PartyGame onExit={() => setMode("daily")} />;
  } else {
    screen = (
      <DailyGame
        onEnterPractice={() => setMode("practice")}
        onEnterParty={() => setMode("party")}
        onOpenHistory={openHistory}
      />
    );
  }

  return (
    <>
      {/* inert while the history is open, so Tab and clicks stay in the sheet. */}
      <div className="flex min-h-0 flex-1 flex-col" inert={historyOpen}>
        {screen}
      </div>
      {historyOpen && <HistorySheet onClose={closeHistory} />}
    </>
  );
}
