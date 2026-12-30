import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
  heardSeconds,
  playSet,
  stopSet,
  toggleSet,
  useSetPlayerStore,
} from './setPlayer';

import { useSoundPreviewStore } from '@/soundLibrary/previewPlayer';
import type { SetSound } from '@/types/soundSuggestions';

const sound = (moment: SetSound['moment'], durationMs: number): SetSound => ({
  moment,
  hash: moment,
  url: `https://t/${moment}`,
  durationMs,
});
const SET = [
  sound('stageStart', 60_000),
  sound('televotePointsReveal', 9500),
  sound('winner', 1200),
];

let element: {
  src: string;
  currentTime: number;
  volume: number;
  onerror: (() => void) | null;
};
let frame: FrameRequestCallback | null = null;

const at = (seconds: number) => {
  element.currentTime = seconds;
  frame?.(0);
};
const state = () => useSetPlayerStore.getState();

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
    frame = run;

    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {
    frame = null;
  });
  vi.stubGlobal(
    'Audio',
    class {
      src = '';

      currentTime = 0;

      volume = 1;

      onerror = null;

      constructor() {
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        element = this;
      }

      play = () => {
        this.currentTime = 0;

        return Promise.resolve();
      };

      pause = () => {};
    },
  );
});

afterEach(stopSet);

it('hears a sound for as long as its moment, or as it is', () => {
  expect(SET.map(heardSeconds)).toEqual([5, 2.5, 1.2]);
});

it('goes through the set, fading each, and stops at its end', async () => {
  toggleSet('a', SET);
  await Promise.resolve();
  at(4.75);
  expect(element.volume).toBeCloseTo(0.5);
  at(5);
  await Promise.resolve();
  expect(state()).toMatchObject({ id: 'a', index: 1 });
  at(2.5);
  await Promise.resolve();
  expect(element.src).toContain('winner');
  at(1.2);
  expect(state().id).toBeNull();
});

it('skips a sound that does not load', () => {
  playSet('a', SET, 1);
  element.onerror?.();
  expect(state().index).toBe(2);
});

it('gives way to a single sound', () => {
  playSet('a', SET);
  useSoundPreviewStore.setState({ id: 'row', progress: 0, durationMs: 0 });
  expect(state().id).toBeNull();
  useSoundPreviewStore.setState({ id: null });
});
