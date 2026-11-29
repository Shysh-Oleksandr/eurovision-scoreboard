/** Where the crash page notes when it last reloaded for a failed chunk. */
export const CHUNK_RELOAD_KEY = 'failedToLoadChunkErrorAt';

const RELOAD_GUARD_MS = 60 * 1000;

/**
 * Whether a failed chunk load may reload the page: not when the page already
 * reloaded for one in the last minute, or a chunk that keeps failing
 * (gone after a deploy, blocked) reloads forever. `stored` is the saved
 * timestamp in milliseconds, as a string.
 */
export function shouldReloadForChunkError(
  stored: string | null,
  now: number,
): boolean {
  if (!stored) return true;

  const at = Number(stored);

  if (!Number.isFinite(at)) return true;

  return now - at >= RELOAD_GUARD_MS || at > now;
}
