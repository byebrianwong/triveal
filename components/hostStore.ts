"use client";

import { isCastId } from "@/lib/cast/cast";
import { continueVisit, type HostVisit } from "@/lib/cast/session";

/**
 * Which character is hosting this visit, saved in this browser's
 * localStorage. The rule for when it changes is in lib/cast/session.ts.
 */

export const HOST_KEY = "triveal:host";

/** Used when storage is blocked, so the character still lasts this page view. */
let unsaved: HostVisit | null = null;

function read(): HostVisit | null {
  try {
    const raw = localStorage.getItem(HOST_KEY);
    if (!raw) return unsaved;
    const saved = JSON.parse(raw) as Partial<HostVisit> | null;
    if (!saved || !isCastId(saved.who) || typeof saved.at !== "number") return unsaved;
    return {
      who: saved.who,
      at: saved.at,
      ...(isCastId(saved.fillingInFor) ? { fillingInFor: saved.fillingInFor } : {}),
    };
  } catch {
    return unsaved;
  }
}

function save(visit: HostVisit) {
  try {
    localStorage.setItem(HOST_KEY, JSON.stringify(visit));
    unsaved = null;
  } catch {
    unsaved = visit;
  }
}

/** The character for a question that is opening now. */
export function hostForQuestion(): HostVisit {
  const visit = continueVisit(read(), Date.now());
  save(visit);
  return visit;
}

/**
 * The player guessed, skipped or finished. This restarts the hour, and ends
 * the "filling in for" greeting.
 */
export function noteMove() {
  const visit = read();
  if (visit) save({ who: visit.who, at: Date.now() });
}

/** What a character says when it takes over from another one. */
export function greeting(visit: HostVisit): string | undefined {
  return visit.fillingInFor
    ? `The ${visit.who} is filling in for the ${visit.fillingInFor}.`
    : undefined;
}
