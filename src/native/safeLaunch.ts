/**
 * The apps' safe relaunch (ticket 11, docs/native-apps.md §14). On iPhones
 * the web content process can die seconds after a stage starts (mostly the
 * Grand Final), and every relaunch restores the same board and dies again
 * before it has drawn: the app won't open. A launch that finds the last page
 * died like that holds the board back and asks first. The show then goes on
 * with the board's heavy parts off for this launch (the flip animation, the
 * theme's douze overlay), and the crash watch notes it (`safe:` crumbs), so
 * the next reports tell whether those parts or the rows themselves kill it.
 *
 * Decided once, when this module loads: before the crash watch starts this
 * launch's record and before the board can mount.
 */

import { create } from 'zustand';

import {
  PAGE_SESSION_KEY,
  readSessionRecord,
  stageEntryCrash,
  type StageEntryCrash,
} from './crashWatch/core';
import { IS_NATIVE_APP } from './platform';

import { setActiveThemeSpecificsOverride } from '@/theme/themeSpecifics';

/**
 * `off`: a normal launch. `held`: the board waits for the fan's go-ahead.
 * `lite`: the board is on, without its heavy parts, until the next launch.
 */
export type SafeLaunchMode = 'off' | 'held' | 'lite';

type SafeLaunchState = {
  mode: SafeLaunchMode;
  /** Why this launch is safe (`stageEntryCrash`), null when it isn't. */
  reason: StageEntryCrash | null;
  /** Mounts the board (lite). */
  continueShow: () => void;
};

function decide(): StageEntryCrash | null {
  if (!IS_NATIVE_APP || typeof window === 'undefined') return null;

  try {
    const previous = readSessionRecord(window.localStorage);
    const sameWebView =
      !!previous &&
      window.sessionStorage.getItem(PAGE_SESSION_KEY) ===
        String(previous.startedAt);

    return stageEntryCrash(
      previous,
      sameWebView,
      process.env.NEXT_PUBLIC_LIVE_UPDATE_VERSION || 'built-in',
    );
  } catch {
    return null;
  }
}

const reason = decide();

if (reason) {
  setActiveThemeSpecificsOverride({
    boardAnimationMode: 'teleport',
    douzePointsAnimationMode: 'heartsGrid',
  });
}

export const useSafeLaunchStore = create<SafeLaunchState>()((set) => ({
  mode: reason ? 'held' : 'off',
  reason,
  continueShow: () =>
    set((state) => (state.mode === 'held' ? { mode: 'lite' } : state)),
}));
