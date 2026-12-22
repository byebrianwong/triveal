"use client";

import { useSyncExternalStore } from "react";
import {
  addEntry,
  currentSessionEntries,
  type HistoryEntry,
} from "@/lib/game/history";

/**
 * The play history, saved in this browser's localStorage. It lasts until the
 * player clears site data; it is not tied to an account, so it does not follow
 * them to another device or browser.
 *
 * Components read it with useHistory(), which re-renders them whenever a
 * round is recorded, including from another tab.
 */

export const HISTORY_KEY = "triveal:history";

export interface HistorySnapshot {
  /** Every saved round, oldest first. */
  entries: HistoryEntry[];
  /** The rounds in the session that is still open, oldest first. */
  session: HistoryEntry[];
}

const EMPTY: HistorySnapshot = { entries: [], session: [] };

let snapshot: HistorySnapshot | null = null;
const listeners = new Set<() => void>();

function read(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

function build(entries: HistoryEntry[], now: number): HistorySnapshot {
  return { entries, session: currentSessionEntries(entries, now) };
}

function getSnapshot(): HistorySnapshot {
  // The session is worked out when the history is loaded or changed, not on
  // every render, so the snapshot stays the same object between changes.
  if (!snapshot) snapshot = build(read(), Date.now());
  return snapshot;
}

function getServerSnapshot(): HistorySnapshot {
  return EMPTY;
}

function notify() {
  for (const l of listeners) l();
}

function onStorage(e: StorageEvent) {
  if (e.key !== null && e.key !== HISTORY_KEY) return;
  snapshot = null;
  notify();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/** Save a finished round and tell every reader. */
export function recordRound(entry: HistoryEntry) {
  const entries = addEntry(read(), entry);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
  } catch {
    // Storage full or blocked: keep it for this page view at least.
  }
  snapshot = build(entries, entry.playedAt);
  notify();
}

/** Drop the cached copy so the next read comes from storage. For tests and stories. */
export function resetHistoryCache() {
  snapshot = null;
}

export function useHistory(): HistorySnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
