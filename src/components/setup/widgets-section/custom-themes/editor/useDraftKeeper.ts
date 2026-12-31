import { useEffect, useMemo, useRef } from 'react';

import { createDraftKeeper, type DraftKeeper } from '../draft/draftKeeper';
import { useThemeDraftStore } from '../draft/ThemeDraftProvider';

import { useAuthStore } from '@/state/useAuthStore';

/**
 * Keeps the open draft on the device while it's edited
 * (`draft/draftKeeper.ts`). Signed out there's nobody to keep it for.
 */
export const useDraftKeeper = (subject: string) => {
  const store = useThemeDraftStore();
  const userId = useAuthStore((s) => s.user?._id);
  const keeperRef = useRef<DraftKeeper | null>(null);
  const subjectRef = useRef(subject);

  useEffect(() => {
    if (!userId) return undefined;

    const keeper = createDraftKeeper(store, userId, subjectRef.current);

    keeperRef.current = keeper;

    return () => {
      keeper.close();
      keeperRef.current = null;
    };
  }, [store, userId]);

  useEffect(() => {
    subjectRef.current = subject;
    keeperRef.current?.moveTo(subject);
  }, [subject]);

  return useMemo(
    () => ({
      canKeep: !!userId,
      /** False when the device didn't take it. */
      keep: async () => (await keeperRef.current?.flush()) ?? false,
      discard: () => void keeperRef.current?.discard(),
    }),
    [userId],
  );
};
