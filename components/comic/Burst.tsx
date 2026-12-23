const POINTS =
  "M60 0L70.7 13.2L86.0 5.9L89.9 22.5L106.9 22.6L103.2 39.2L118.5 46.6L108.0 60.0L118.5 73.4L103.2 80.8L106.9 97.4L89.9 97.5L86.0 114.1L70.7 106.8L60.0 120.0L49.3 106.8L34.0 114.1L30.1 97.5L13.1 97.4L16.8 80.8L1.5 73.4L12.0 60.0L1.5 46.6L16.8 39.2L13.1 22.6L30.1 22.5L34.0 5.9L49.3 13.2Z";

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** A starburst with a score in it. `plus` marks points already won. */
export function Burst({
  points,
  plus = false,
  size = 92,
  className = "",
}: {
  points: number;
  plus?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`} style={{ width: size, height: size }}>
      <svg aria-hidden viewBox="-4 -4 128 128" className="absolute inset-0 h-full w-full">
        <path d={POINTS} fill="#ffffff" stroke="#16130f" strokeWidth="5" strokeLinejoin="round" />
      </svg>
      <p
        className="absolute inset-0 flex flex-col items-center justify-center text-center text-ink"
        style={{ paddingBottom: size * 0.03 }}
      >
        <span className="font-extrabold leading-none" style={{ fontSize: size * 0.345 }}>
          {plus ? "+" : ""}
          {points}
        </span>{" "}
        <span className="font-bold leading-[1.05]" style={{ fontSize: Math.max(11, size * 0.15) }}>
          {points === 1 ? "point" : "points"}
        </span>
      </p>
    </div>
  );
}
