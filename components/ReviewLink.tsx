"use client";

/** Small text button under the result stats that opens the answer history. */
export function ReviewLink({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-2 rounded px-1 text-[13px] font-medium text-lav-lt underline decoration-purple-line underline-offset-4 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold lg:text-[15px]"
    >
      Review your answers
    </button>
  );
}
