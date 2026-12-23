import Image from "next/image";
import { pictureFit, printSize, type Picture } from "./picture";

/** The answer's picture, pinned up at an angle behind a character. */
export function PinnedPrint({
  picture,
  top,
  space,
}: {
  picture: Picture;
  top: number;
  /** The room there is for it. */
  space: { width: number; height: number };
}) {
  const { width, height } = printSize(picture, space);
  return (
    <div
      className="absolute left-1/2 -translate-x-1/2 -rotate-2 overflow-hidden border-4 border-ink bg-paper"
      style={{ top: top + (space.height - height) / 2, width, height }}
    >
      <Image
        src={picture.src}
        alt={picture.alt}
        fill
        sizes="(min-width: 64rem) 480px, 300px"
        style={pictureFit(picture, width / height)}
      />
    </div>
  );
}
