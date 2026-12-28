import type { UpdateItem } from './types';

/**
 * Names an entry for the feedback button's dot (`lastSeenUpdate`), the apps'
 * What's new toast and the "New" marks: its id, else its date. The text isn't
 * part of it, so fixing a typo announces nothing.
 */
export const updateKey = (update: UpdateItem): string =>
  update.id ?? update.date ?? '';

/**
 * Whether the entry was already there when `seen` was stored. Until
 * 2026-12-28 keys were `date-text`, which still count as that day's entry.
 */
export const isUpdateSeen = (seen: string | null, key: string): boolean =>
  seen !== null && (seen === key || seen.startsWith(`${key}-`));

/**
 * Whether the entry came after the last visit to What's new (`seenBefore`).
 * Nothing is new on a first visit: everything would be.
 */
export const isNewSince = (
  update: UpdateItem,
  seenBefore: string | null,
): boolean =>
  seenBefore !== null &&
  update.date !== undefined &&
  update.date >= seenBefore.slice(0, 10) &&
  !isUpdateSeen(seenBefore, updateKey(update));
