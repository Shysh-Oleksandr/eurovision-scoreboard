'use client';
import { createContext, useCallback, useContext } from 'react';

import { useRouter } from 'next/navigation';

import { closeHistoryLayer, isHistoryOnTop } from '../navigation';

import { useGeneralStore } from '@/state/generalStore';

/**
 * Where History is shown. `layer`: over the app (mounted by `HistoryHost` in
 * `Main`), Close steps back to where it was opened. `page`: a History URL
 * visited straight (the website's /history pages), Close goes to the app.
 */
export type HistoryMode = 'layer' | 'page';

export const HistoryModeContext = createContext<HistoryMode>('layer');

export const useHistoryMode = () => useContext(HistoryModeContext);

/**
 * Leaves History for the app, to do something there (start a show, open the
 * setup): over the app, back to where History was opened; on a History page
 * visited straight, to the app's main page (the stores are the same, so an
 * action started right after shows there once it mounts).
 */
export const useLeaveHistory = () => {
  const mode = useHistoryMode();
  const router = useRouter();

  return useCallback(() => {
    if (mode !== 'layer') {
      router.push('/');

      return;
    }
    // Opened from a fan's profile: that would cover what comes next.
    if (isHistoryOnTop()) {
      useGeneralStore.getState().setSelectedProfileUser(null);
    }
    closeHistoryLayer();
  }, [mode, router]);
};
