'use client';
import { useEffect, useRef } from 'react';

import { isNetworkError } from '@/api/client';
import {
  useMyPreferencesQuery,
  useUpdatePreferencesMutation,
} from '@/api/profiles';
import { useDebounce } from '@/hooks/useDebounce';
import { onReconnect } from '@/state/connectivityStore';
import { useAuthStore } from '@/state/useAuthStore';
import { DailyProgress, progressKey } from '@/trivia/daily/progress';
import { useTriviaStore } from '@/trivia/triviaStore';

const SAVE_DEBOUNCE_MS = 1000;

/**
 * Headless: keeps the daily puzzle's progress (results and today's game) in
 * the account's `trivia` preferences section, so a streak follows the player
 * to every device (docs/trivia.md §7).
 *
 * Unlike the settings, it isn't "the account wins": a puzzle played offline
 * or on another device must never be lost. On login the account's copy is
 * merged into this device's (every day from either, the better score, the
 * longer game), and the result is sent back if it holds anything the account
 * didn't. After that, changes save on a debounce. Signed out, the progress
 * stays on the device (the store persists it).
 */
export const SyncTriviaProgress = () => {
  const user = useAuthStore((s) => s.user);
  const { data } = useMyPreferencesQuery(!!user);
  const updatePrefs = useUpdatePreferencesMutation();
  const progress = useTriviaStore((s) => s.progress);
  const mergeRemote = useTriviaStore((s) => s.mergeRemote);
  const hydratedRef = useRef(false);
  const lastSentRef = useRef<string | null>(null);

  const send = (value: DailyProgress) => {
    const key = progressKey(value);

    lastSentRef.current = key;
    updatePrefs.mutate(
      { trivia: value },
      {
        onError: (error) => {
          // Offline: try again at the next change or when back online.
          if (isNetworkError(error)) lastSentRef.current = null;
        },
      },
    );
  };

  // Signed out: the next login hydrates again.
  useEffect(() => {
    if (!user) {
      hydratedRef.current = false;
      lastSentRef.current = null;
    }
  }, [user]);

  // Once per login, as soon as the account's preferences arrive.
  useEffect(() => {
    if (!user || hydratedRef.current || !data) return;
    hydratedRef.current = true;

    const remote = data.trivia;

    if (remote) mergeRemote(remote);

    const merged = useTriviaStore.getState().progress;

    // Send it back only when it holds more than the account has.
    if (!remote || progressKey(remote) !== progressKey(merged)) {
      send(merged);
    } else {
      lastSentRef.current = progressKey(merged);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, data]);

  const serialized = JSON.stringify(progress);
  const debounced = useDebounce(serialized, SAVE_DEBOUNCE_MS);

  useEffect(() => {
    if (!user || !hydratedRef.current) return;
    const value = JSON.parse(debounced) as DailyProgress;

    if (progressKey(value) === lastSentRef.current) return;
    send(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, user]);

  // Back online after a save that got no answer.
  useEffect(
    () =>
      onReconnect(() => {
        if (!hydratedRef.current || lastSentRef.current !== null) return;
        send(useTriviaStore.getState().progress);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return null;
};
