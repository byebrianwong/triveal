/** Buttons and boxes shared by every comic screen. */

const TONES = {
  ink: "bg-ink text-paper",
  sun: "bg-sun text-ink",
  paper: "bg-paper text-ink",
} as const;

export function ComicButton({
  tone = "ink",
  onTang = false,
  className = "",
  type = "button",
  ...props
}: React.ComponentProps<"button"> & {
  tone?: keyof typeof TONES;
  /** The button sits on the orange footer. */
  onTang?: boolean;
}) {
  return (
    <button
      type={type}
      className={`${onTang ? "press-on-tang" : "press"} min-h-12 rounded-lg border-4 border-ink px-3.5 text-[17px] font-extrabold leading-[1.1] ${TONES[tone]} disabled:opacity-60 ${className}`}
      {...props}
    />
  );
}

/** An underlined text button, such as a link to another mode. */
export function TextButton({
  onTang = false,
  className = "",
  ...props
}: React.ComponentProps<"button"> & { onTang?: boolean }) {
  return (
    <button
      type="button"
      className={`${onTang ? "press-on-tang" : "press"} min-h-11 rounded-md px-1.5 text-[16px] font-bold leading-none underline underline-offset-4 ${className}`}
      {...props}
    />
  );
}

/**
 * An area that scrolls. Give it `tabIndex={0}` and a label when it may hold no
 * link or button, because the keyboard can only scroll what it can reach.
 */
export const SCROLLER =
  "scroll-thin overflow-y-auto focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-focus";

/** A bordered box, the shape of a comic panel. */
export const BOX = "rounded-md border-4 border-ink";

/** The orange strip along the bottom of a phone screen, for its main buttons. */
export const FOOTER = "flex-none border-t-4 border-ink bg-tang px-4 pt-3";
