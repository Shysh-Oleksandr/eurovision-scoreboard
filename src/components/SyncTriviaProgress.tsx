'use client';
import { useEffect, useRef } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import {
  fetchMyPreferences,
  useMyPreferencesQuery,
  useUpdatePreferencesMutation,
} from '@/api/profiles';
import { queryKeys } from '@/api/queryKeys';
import { useDebounce } from '@/hooks/useDebounce';
import { onReconnect } from '@/state/connectivityStore';
import type { UserPreferences } from '@/state/syncedSettings';
import { useAuthStore } from '@/state/useAuthStore';
import { DailyProgress, progressKey } from '@/trivia/daily/progress';
import { serialized, syncTriviaProgress } from '@/trivia/progressSync';
import { useTriviaStore } from '@/trivia/triviaStore';

const SAVE_DEBOUNCE_MS = 1000;
/** Coming back to the foreground pulls the account's copy at most this often. */
const FOREGROUND_PULL_MS = 30_000;

/**
 * Headless: keeps trivia's progress (the daily results and games, the
 * boards' rows, the road's tiles) in the account's `trivia` preferences
 * section, so it is the same on every device (docs/trivia.md §7).
 *
 * Unlike the settings, it isn't "the account wins": a puzzle played offline
 * or on another device must never be lost. Every sync fetches the account's
 * copy, merges it into this device's (every day, row and tile from either,
 * the better score) and sends the result back if the account lacks
 * anything (`syncTriviaProgress`). It runs on login, after each change (on
 * a debounce), when the page comes back to the foreground, when the puzzle
 * screen opens and on reconnect. Signed out, the progress stays on the
 * device (the store persists it).
 */
export const SyncTriviaProgress = () => {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  // The cached copy (also restored offline from IndexedDB): merged in as it
  // comes, but never trusted for a save, which always reads the account first.
  const { data } = useMyPreferencesQuery(!!user);
  const updatePrefs = useUpdatePreferencesMutation();
  const progress = useTriviaStore((s) => s.progress);
  const dailyOpen = useTriviaStore((s) => s.dailyOpen);
  /** What this device and the account both held after the last sync. */
  const syncedRef = useRef<string | null>(null);
  const userRef = useRef(user);

  userRef.current = user;

  const syncRef = useRef<(() => Promise<void>) | null>(null);

  syncRef.current ??= serialized(async () => {
    if (!userRef.current) return;
    const { mergeRemote } = useTriviaStore.getState();

    try {
      syncedRef.current = await syncTriviaProgress({
        fetchRemote: async () => {
          const prefs = await queryClient.fetchQuery({
            queryKey: queryKeys.user.preferences(),
            queryFn: fetchMyPreferences,
            staleTime: 0,
          });

          return prefs.trivia;
        },
        save: async (value) => {
          await updatePrefs.mutateAsync({ trivia: value });
          queryClient.setQueryData<UserPreferences>(
            queryKeys.user.preferences(),
            (old) => ({ ...(old ?? {}), trivia: value }),
          );
        },
        getLocal: () => useTriviaStore.getState().progress,
        mergeRemote,
      });
    } catch {
      // Offline or refused: try again at the next change, on reconnect or
      // back in the foreground.
      syncedRef.current = null;
    }
  });

  const sync = () => void syncRef.current?.();

  // Signed in (a login, or a launch with a session): sync now. Signed out:
  // the next login starts over.
  useEffect(() => {
    syncedRef.current = null;
    if (user) sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  // A copy of the account's that came another way (the cache restored at
  // launch, another refetch): merging never loses anything.
  useEffect(() => {
    const remote = data?.trivia as DailyProgress | undefined;

    if (user && remote?.results) {
      useTriviaStore.getState().mergeRemote(remote);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // A change on this device.
  const debounced = useDebounce(progressKey(progress), SAVE_DEBOUNCE_MS);

  useEffect(() => {
    if (!user || debounced === syncedRef.current) return;
    sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, user]);

  // Opening the puzzle screen shows what other devices played.
  useEffect(() => {
    if (user && dailyOpen) sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dailyOpen]);

  // Back in the foreground (an app resumed, a tab returned to), and back
  // online.
  useEffect(() => {
    let pulledAt = 0;
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - pulledAt < FOREGROUND_PULL_MS) return;
      pulledAt = Date.now();
      sync();
    };
    const offReconnect = onReconnect(sync);

    document.addEventListener('visibilitychange', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      offReconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
};
