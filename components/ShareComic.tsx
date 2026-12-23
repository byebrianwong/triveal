"use client";

import { useEffect, useRef, useState } from "react";
import type { CastId } from "@/lib/cast/cast";
import type { RoundState } from "@/lib/game/roundState";
import { buildShareText } from "@/lib/game/shareCard";
import { drawSharePicture } from "./comic/sharePicture";
import { BOX, ComicButton, TextButton } from "./comic/ui";
import { hasFinePointer } from "./keyboard";

/** What the browser can do with a picture. */
type Way = "send" | "copy" | "none";

function wayToShare(file: File): Way {
  // A phone's own share sheet. Desktop browsers have one too, but pasting
  // into a chat is quicker there.
  if (!hasFinePointer() && navigator.canShare?.({ files: [file] })) return "send";
  // Missing on a page served without https, whatever the types say.
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard) return "copy";
  return "none";
}

/**
 * Shows the picture of a finished daily and sends or copies it. The older
 * text version is still here, for chats that only take text.
 */
export function ShareComic({
  who,
  dailyNumber,
  round,
  clueCount,
  streak,
  onClose,
}: {
  who: CastId;
  dailyNumber: number;
  round: RoundState;
  clueCount: number;
  streak: number;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [picture, setPicture] = useState<{ file: File; url: string; way: Way } | null>(null);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<"picture" | "text" | null>(null);

  // showModal keeps Tab inside the dialog and closes it on Escape.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute("open", "");
  }, []);

  // Drawn before the button is pressed, because browsers only open a share
  // sheet, or write to the clipboard, straight after a tap.
  useEffect(() => {
    let active = true;
    let url: string | null = null;
    drawSharePicture({ who, dailyNumber, round, clueCount })
      .catch(() => null)
      .then((blob) => {
        if (!active) return;
        if (!blob) return setFailed(true);
        const file = new File([blob], `triveal-${dailyNumber}.png`, { type: "image/png" });
        url = URL.createObjectURL(blob);
        setPicture({ file, url, way: wayToShare(file) });
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [who, dailyNumber, round, clueCount]);

  const text = buildShareText({
    dailyNumber,
    round,
    clueCount,
    streak,
    url: typeof window === "undefined" ? undefined : window.location.origin,
  });

  async function sharePicture() {
    if (!picture) return;
    try {
      if (picture.way === "send") {
        await navigator.share({ files: [picture.file], text });
      } else {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": picture.file })]);
        setDone("picture");
      }
    } catch {
      // They closed the share sheet, or the browser said no. The text button
      // is still there.
    }
  }

  async function shareText() {
    try {
      if (!hasFinePointer() && navigator.share) {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(text);
        setDone("text");
      }
    } catch {
      // As above.
    }
  }

  // Closing the element, rather than only unmounting it, puts focus back on
  // the button that opened it. It then fires onClose.
  function close() {
    if (dialogRef.current?.close) dialogRef.current.close();
    else onClose();
  }

  const solved =
    round.status === "won"
      ? `solved on clue ${(round.solvedClueIndex ?? 0) + 1} for ${round.score} points`
      : "not solved";

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby="share-title"
      onClose={onClose}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-tang text-ink backdrop:bg-ink/60 lg:m-auto lg:h-fit lg:max-h-[96dvh] lg:w-[468px] lg:rounded-md lg:border-4 lg:border-ink"
    >
      <div className="mx-auto flex min-h-full max-w-[400px] flex-col justify-center gap-3 p-4 lg:max-w-none">
        <h2 id="share-title" className="text-[30px] font-extrabold leading-[1.1]">
          Share your comic
        </h2>
        {failed ? (
          <pre className={`${BOX} bg-paper p-3 text-[16px] font-bold whitespace-pre-wrap [font-family:inherit]`}>
            {text}
          </pre>
        ) : (
          <div
            className={`${BOX} mx-auto flex aspect-[600/698] max-h-[58dvh] max-w-full items-center justify-center overflow-hidden bg-paper [width:min(100%,calc(58dvh*.86))]`}
          >
            {picture ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={picture.url}
                alt={`Triveal No. ${dailyNumber} as four comic panels, ${solved}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <p className="font-bold">Drawing it…</p>
            )}
          </div>
        )}
        <p className="text-[16px] font-bold leading-[1.35]">
          {failed
            ? "No spoilers. The answer isn’t shown."
            : "No spoilers. Wrong guesses are scribbled out and the answer isn’t shown."}
        </p>
        <p aria-live="polite" className="sr-only-live">
          {done && "Copied"}
        </p>
        {!failed && picture?.way !== "none" && (
          <ComicButton onTang onClick={sharePicture} disabled={!picture} className="min-h-[56px]">
            {done === "picture"
              ? "Copied!"
              : picture?.way === "copy" || (!picture && hasFinePointer())
                ? "Copy picture"
                : "Send picture"}
          </ComicButton>
        )}
        <div className="flex gap-2.5">
          <ComicButton tone="sun" onTang onClick={shareText} className="flex-1">
            {done === "text" ? "Copied!" : hasFinePointer() ? "Copy as text" : "Send as text"}
          </ComicButton>
          <TextButton onTang onClick={close} className="flex-none px-4">
            Back
          </TextButton>
        </div>
      </div>
    </dialog>
  );
}
