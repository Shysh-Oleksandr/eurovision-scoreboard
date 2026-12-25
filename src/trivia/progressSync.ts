import { DailyProgress, progressKey } from './daily/progress';

export type TriviaSyncDeps = {
  /** The account's copy, fetched now (not a cached one). */
  fetchRemote: () => Promise<DailyProgress | undefined>;
  /** Replaces the account's copy. */
  save: (progress: DailyProgress) => Promise<void>;
  /** This device's copy. */
  getLocal: () => DailyProgress;
  /** Joins a copy into this device's (`mergeProgress`). */
  mergeRemote: (remote: DailyProgress) => void;
};

const isProgress = (value: unknown): value is DailyProgress =>
  !!value &&
  typeof value === 'object' &&
  !!(value as DailyProgress).results &&
  typeof (value as DailyProgress).results === 'object';

/**
 * One round of syncing the trivia progress (docs/trivia.md §7): fetch the
 * account's copy, join it into this device's, and send the result back when
 * the account is missing anything. The account's section is replaced as a
 * whole, so it is always read just before it's written: a device never
 * sends a copy that lacks what another device saved since it last looked.
 * Resolves to the key of what both now hold; throws when a request fails.
 */
export const syncTriviaProgress = async ({
  fetchRemote,
  save,
  getLocal,
  mergeRemote,
}: TriviaSyncDeps): Promise<string> => {
  const fetched = await fetchRemote();
  const remote = isProgress(fetched) ? fetched : undefined;

  if (remote) mergeRemote(remote);

  const merged = getLocal();
  const key = progressKey(merged);

  // Nothing played anywhere yet: nothing to write.
  const empty = !remote && key === progressKey({ results: {} });

  if (!empty && (!remote || progressKey(remote) !== key)) await save(merged);

  return key;
};

/**
 * Runs `task` one at a time: a call while one is running asks for one more
 * round after it (however many calls came), since the progress may have
 * grown in the meantime.
 */
export const serialized = (task: () => Promise<void>) => {
  let running: Promise<void> | null = null;
  let again = false;

  const run = (): Promise<void> => {
    if (running) {
      again = true;

      return running;
    }
    running = (async () => {
      try {
        do {
          again = false;
          // eslint-disable-next-line no-await-in-loop
          await task();
        } while (again);
      } finally {
        running = null;
      }
    })();

    return running;
  };

  return run;
};
