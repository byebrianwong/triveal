import type { AnswerInfo } from "@/lib/questions/answerInfo";

/** Wikipedia text is CC BY-SA 4.0: reusing a summary means linking the license. */
const TEXT_LICENSE_URL = "https://creativecommons.org/licenses/by-sa/4.0/";

const LINK = "press rounded underline underline-offset-2";

/**
 * What to know about a revealed answer: the opening lines of its Wikipedia
 * article, and the credit for the picture the character is holding. Shows
 * nothing when Wikipedia has neither.
 */
export function AnswerNotes({ info }: { info: AnswerInfo | null | undefined }) {
  if (!info) return null;
  const { image, summary, pageUrl } = info;

  return (
    <div className="px-0.5">
      {summary && (
        <p className="mb-1 text-[15.5px] font-medium leading-[1.4] text-pretty lg:text-[16.5px]">{summary}</p>
      )}
      <p className="text-[14px] leading-[1.4]">
        <a
          href={pageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`${LINK} inline-block py-1.5 font-bold text-link`}
        >
          Read more on Wikipedia<span className="sr-only"> (opens in a new tab)</span>
        </a>
        {summary && (
          <>
            {" · text "}
            <a
              href={TEXT_LICENSE_URL}
              target="_blank"
              rel="noopener noreferrer license"
              className={LINK}
            >
              CC BY-SA 4.0
            </a>
          </>
        )}
      </p>
      {image && (
        <p className="text-[12.5px] leading-[1.35] text-dim [overflow-wrap:anywhere]">
          Picture:{" "}
          <a href={image.creditUrl} target="_blank" rel="noopener noreferrer" className={LINK}>
            {image.credit}
          </a>
        </p>
      )}
    </div>
  );
}
