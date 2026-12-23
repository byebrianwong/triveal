import type { AnswerInfo } from "@/lib/questions/answerInfo";

export type Picture = NonNullable<AnswerInfo["image"]>;

/**
 * How a picture fills a frame. Most are cropped to fill it, keeping the top of
 * a portrait, where the face is. One far wider or taller than the frame, such
 * as a wordmark, is shown whole instead.
 */
export function pictureFit(picture: Picture, frameRatio: number): React.CSSProperties {
  const ratio = picture.width / picture.height;
  if (ratio > frameRatio * 1.9 || ratio < frameRatio * 0.45) return { objectFit: "contain" };
  return { objectFit: "cover", objectPosition: ratio < frameRatio ? "50% 22%" : "50% 50%" };
}

/**
 * The size of a print pinned up in the space given: the picture's own shape,
 * but never thinner than half the space, so a very long or tall one still
 * makes a decent frame.
 */
export function printSize(
  picture: Picture,
  space: { width: number; height: number },
): { width: number; height: number } {
  const ratio = picture.width / picture.height;
  return {
    width: Math.min(space.width, Math.max(space.width / 2, space.height * ratio)),
    height: Math.min(space.height, Math.max(space.height / 2, space.width / ratio)),
  };
}
