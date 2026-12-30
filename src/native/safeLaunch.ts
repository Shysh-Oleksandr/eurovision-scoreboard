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
 * A second crash on a flip board within 30 minutes, at any point of the show,
 * makes the next launch lite too, without asking (`repeat`). Android has only
 * this one: its process deaths leave less evidence (`isSecondFlipBoardCrash`).
 *
 * Decided once, when this module loads: before the crash watch starts this
 * launch's record and before the board can mount.
 */

import { create } from 'zustand';

import {
  diedOnFlipBoard,
  flipBoardCrash,
  isSecondFlipBoardCrash,
  nextFlipBoardCrashes,
  PAGE_SESSION_KEY,
  readFlipBoardCrashes,
  readSessionRecord,
  stageEntryCrash,
  writeFlipBoardCrashes,
  type StageEntryCrash,
} from './crashWatch/core';
import { IS_NATIVE_APP, nativePlatform } from './platform';

import { setActiveThemeSpecificsOverride } from '@/theme/themeSpecifics';

/**
 * `off`: a normal launch. `held`: the board waits for the fan's go-ahead.
 * `lite`: the board is on, without its heavy parts, until the next launch.
 */
export type SafeLaunchMode = 'off' | 'held' | 'lite';

/**
 * Why this launch is safe: a crash as a stage's board started, a relaunch
 * dying too (`stageEntryCrash`: the board waits for a go-ahead), or a second
 * crash on a flip board within 30 minutes (`repeat`: lite at once, without
 * asking).
 */
export type SafeLaunchReason = StageEntryCrash | 'repeat';

type SafeLaunchState = {
  mode: SafeLaunchMode;
  /** Why this launch is safe, null when it isn't. */
  reason: SafeLaunchReason | null;
  /** Mounts the board (lite). */
  continueShow: () => void;
};

function decide(): SafeLaunchReason | null {
  if (!IS_NATIVE_APP || typeof window === 'undefined') return null;

  try {
    const storage = window.localStorage;
    const previous = readSessionRecord(storage);
    const sameWebView =
      !!previous &&
      window.sessionStorage.getItem(PAGE_SESSION_KEY) ===
        String(previous.startedAt);
    const bundle = process.env.NEXT_PUBLIC_LIVE_UPDATE_VERSION || 'built-in';

    if (
      nativePlatform() === 'android' &&
      isSecondFlipBoardCrash(readFlipBoardCrashes(storage), previous, bundle)
    ) {
      return 'repeat';
    }

    const onFlipBoard = diedOnFlipBoard(previous, sameWebView, bundle);
    const crashes = nextFlipBoardCrashes(
      readFlipBoardCrashes(storage),
      onFlipBoard && previous ? flipBoardCrash(previous) : null,
    );

    if (onFlipBoard) writeFlipBoardCrashes(storage, crashes);

    return (
      stageEntryCrash(previous, sameWebView, bundle) ??
      (onFlipBoard && crashes.length >= 2 ? 'repeat' : null)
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

const initialMode = (): SafeLaunchMode => {
  if (!reason) return 'off';

  return reason === 'repeat' ? 'lite' : 'held';
};

export const useSafeLaunchStore = create<SafeLaunchState>()((set) => ({
  mode: initialMode(),
  reason,
  continueShow: () =>
    set((state) => (state.mode === 'held' ? { mode: 'lite' } : state)),
}));
