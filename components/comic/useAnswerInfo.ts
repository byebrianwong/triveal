"use client";

import { useEffect, useState } from "react";
import { fetchAnswerInfo } from "@/app/actions";
import type { AnswerInfo } from "@/lib/questions/answerInfo";

/**
 * The picture and summary for a revealed answer, from Wikipedia.
 *
 * `undefined` while loading, `null` when there is nothing to show. Fetched
 * after the reveal, so the result never waits on Wikipedia.
 */
export function useAnswerInfo(questionId: string | null): AnswerInfo | null | undefined {
  // Keyed by question so a party round that advances in place never shows the
  // previous answer's picture while the next one loads.
  const [loaded, setLoaded] = useState<{ questionId: string; info: AnswerInfo | null } | null>(
    null,
  );

  useEffect(() => {
    if (!questionId) return;
    let active = true;
    fetchAnswerInfo(questionId)
      .catch(() => null)
      .then((info) => {
        if (active) setLoaded({ questionId, info });
      });
    return () => {
      active = false;
    };
  }, [questionId]);

  return loaded?.questionId === questionId ? loaded?.info : undefined;
}
