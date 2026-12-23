import type { RoundState } from "@/lib/game/roundState";
import type { PlayerStats } from "@/lib/game/stats";
import { BOX } from "./comic/ui";

/** Streak, best and played, and a bar for how often each clue was the one. */
export function DailyStats({
  stats,
  round,
  clueCount,
}: {
  stats: PlayerStats;
  round: RoundState;
  clueCount: number;
}) {
  const counts = Array.from({ length: clueCount }, (_, i) => stats.solveDistribution[i] ?? 0);
  const most = Math.max(1, ...counts);
  return (
    <section className={`${BOX} px-3.5 pt-3 pb-3.5`}>
      <dl className="flex justify-between text-center">
        {(
          [
            ["streak", stats.currentStreak],
            ["best", stats.maxStreak],
            ["played", stats.gamesPlayed],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className="flex flex-1 flex-col-reverse">
            <dt className="text-[15px] font-bold leading-[1.2]">{label}</dt>
            <dd className="text-[30px] font-extrabold leading-none">{n}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-3 text-[16px] font-extrabold leading-[1.2]">Where you usually get it</h3>
      <ul className="mt-1.5 flex flex-col gap-[5px]">
        {counts.map((n, i) => {
          const today = round.status === "won" && round.solvedClueIndex === i;
          return (
            <li key={i} className="flex items-center gap-2 text-[15px] font-bold">
              <span className="w-[52px] flex-none">Clue {i + 1}</span>
              <span className="flex-1">
                <span
                  className={`block h-5 border-[3px] border-ink ${today ? "bg-tang" : "bg-sky"} ${n === 0 ? "border-r-0" : ""}`}
                  style={{ width: n === 0 ? 0 : `${Math.max(8, (n / most) * 100)}%` }}
                />
              </span>
              <span className="w-7 flex-none text-right tabular-nums">{n}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
