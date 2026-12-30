import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  FLIP_CRASHES_KEY,
  PAGE_SESSION_KEY,
  SESSION_KEY,
  type SessionRecord,
} from './crashWatch/core';

/* The decision a launch takes before its board mounts (native-apps.md §14). */

const platform = vi.hoisted(() => ({ name: 'android' }));
const { override } = vi.hoisted(() => ({ override: vi.fn() }));

vi.mock('./platform', () => ({
  IS_NATIVE_APP: true,
  nativePlatform: () => platform.name,
}));
vi.mock('@/theme/themeSpecifics', () => ({
  setActiveThemeSpecificsOverride: override,
}));

const START = 1_000_000;

/** A session that stops 100 s into a Grand Final on a flip board. */
const saveSession = (changes: Partial<SessionRecord> = {}) =>
  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      v: 1,
      startedAt: START,
      updatedAt: START + 100_000,
      bundle: process.env.NEXT_PUBLIC_LIVE_UPDATE_VERSION || 'built-in',
      state: 'visible',
      ctx: {
        stage: 'Grand Final (JURY_ONLY)',
        load: { settings: { boardMode: 'flip' } },
      },
      peakDomNodes: 0,
      crumbs: [[0, 'start:visible']],
      ...changes,
    }),
  );
const saveConfirmed = (at: number) =>
  localStorage.setItem(
    FLIP_CRASHES_KEY,
    JSON.stringify([{ startedAt: at - 50_000, at }]),
  );

/** The module decides as it loads: a fresh one per launch. */
const launch = async () => {
  vi.resetModules();

  const { useSafeLaunchStore } = await import('./safeLaunch');
  const { mode, reason } = useSafeLaunchStore.getState();

  return { mode, reason };
};

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  override.mockClear();
  platform.name = 'android';
});

describe('safe launch on Android', () => {
  it('is lite after a second crash on a flip board', async () => {
    saveConfirmed(START - 60_000);
    saveSession();

    expect(await launch()).toEqual({ mode: 'lite', reason: 'repeat' });
    expect(override).toHaveBeenCalledWith({
      boardAnimationMode: 'teleport',
      douzePointsAnimationMode: 'heartsGrid',
    });
  });

  it("doesn't count an ending nothing confirmed", async () => {
    saveSession();

    expect(await launch()).toEqual({ mode: 'off', reason: null });
    // Waits for the native side's answer (crashWatch/index.ts).
    expect(localStorage.getItem(FLIP_CRASHES_KEY)).toBeNull();
    expect(override).not.toHaveBeenCalled();
  });

  it('is normal after a clean end', async () => {
    saveConfirmed(START - 60_000);
    saveSession({ state: 'hidden' });

    expect(await launch()).toEqual({ mode: 'off', reason: null });
  });
});

describe('safe launch on iOS', () => {
  it('still needs the same WebView, and saves the crash itself', async () => {
    platform.name = 'ios';
    saveConfirmed(START - 60_000);
    saveSession();

    expect(await launch()).toEqual({ mode: 'off', reason: null });

    sessionStorage.setItem(PAGE_SESSION_KEY, String(START));

    expect(await launch()).toEqual({ mode: 'lite', reason: 'repeat' });
    expect(JSON.parse(localStorage.getItem(FLIP_CRASHES_KEY)!)).toHaveLength(2);
  });
});
