/**
 * The last store writes before a crash, for the crash page's report. React's
 * "maximum update depth" (minified #185) names only the update that crossed
 * the limit, not the run of updates that led there; this trail shows which
 * stores kept writing, which keys, and how fast.
 */

type Store<T> = {
  subscribe: (listener: (state: T, previous: T) => void) => () => void;
};

/** One write: ms since the trail started, the store, the keys that changed. */
export type TrailEntry = [number, string, string];

const MAX_ENTRIES = 60;

/** Top-level keys whose value changed (by reference), comma-joined. */
export function changedKeys(
  state: Record<string, unknown>,
  previous: Record<string, unknown>,
): string {
  return Object.keys(state)
    .filter((key) => state[key] !== previous[key])
    .join(',');
}

export function createStoreTrail(
  now: () => number = () => performance.now(),
  max = MAX_ENTRIES,
) {
  const start = now();
  const entries: TrailEntry[] = [];

  return {
    watch<T extends object>(name: string, store: Store<T>): () => void {
      return store.subscribe((state, previous) => {
        entries.push([
          Math.round(now() - start),
          name,
          changedKeys(
            state as Record<string, unknown>,
            previous as Record<string, unknown>,
          ).slice(0, 120),
        ]);
        if (entries.length > max) entries.splice(0, entries.length - max);
      });
    },
    /** The entries, oldest first, with times relative to the newest. */
    read(): TrailEntry[] {
      const last = entries[entries.length - 1]?.[0] ?? 0;

      return entries.map(([at, name, keys]) => [at - last, name, keys]);
    },
  };
}

/** The app's trail (the crash page starts it when it loads). */
export const storeTrail = createStoreTrail();
