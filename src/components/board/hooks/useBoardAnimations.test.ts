import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, renderHook } from '@testing-library/react';

import { useBoardAnimations } from './useBoardAnimations';

import type { Country } from '@/models';
import { useGeneralStore } from '@/state/generalStore';

/*
 * Televote points play the 12's animation, and the board waits for it before
 * the row moves (docs/televote-animation.md §3). Given quickly, each row
 * still gets to its place.
 */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));

const MOVE_DELAY_MS = 2300;

const rank = (points: Record<string, number>) =>
  Object.entries(points)
    .map(([code, value]) => ({ code, name: code, points: value } as Country))
    .sort((a, b) => b.points - a.points);

type Mode = 'flip' | 'teleport';

const render = (mode: Mode) => {
  const { result, rerender } = renderHook(
    ({ rows, isPlaying }: { rows: Country[]; isPlaying: boolean }) =>
      useBoardAnimations(
        rows,
        true,
        false,
        mode,
        true,
        MOVE_DELAY_MS,
        isPlaying,
      ),
    {
      initialProps: {
        rows: rank({ A: 50, B: 40, C: 30, D: 20 }),
        isPlaying: false,
      },
    },
  );

  return {
    give: (points: Record<string, number>) =>
      rerender({ rows: rank(points), isPlaying: true }),
    // The rows come laid out for two columns: A C B D is A, B, C, D.
    order: () => {
      const codes = result.current.finalCountries.map(({ code }) => code);

      return [0, 2, 1, 3].map((index) => codes[index]).join('');
    },
    places: () =>
      result.current.delayedSortedCountries
        .map((country) => country.code)
        .join(''),
  };
};

const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  window.matchMedia ??= vi.fn(() => ({ matches: true })) as never;
  useGeneralStore.getState().setSettings({ alwaysShowRankings: true });
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the board after televote points', () => {
  it('waits for the animation before it moves the row', () => {
    const board = render('flip');

    board.give({ A: 50, B: 40, C: 30, D: 60 });
    pass(1000);
    // The same points again: rows change for other reasons too.
    board.give({ A: 50, B: 40, C: 30, D: 60 });
    pass(MOVE_DELAY_MS - 1010);
    expect(board.order()).toBe('ABCD');
    expect(board.places()).toBe('ABCD');
    pass(10);
    expect(board.order()).toBe('DABC');
    pass(200);
    expect(board.places()).toBe('DABC');
  });

  it('moves the row before at once when the next points come', () => {
    const board = render('flip');

    board.give({ A: 50, B: 40, C: 30, D: 60 });
    pass(300);
    board.give({ A: 50, B: 40, C: 70, D: 60 });
    expect(board.order()).toBe('DABC');
    expect(board.places()).toBe('DABC');
    pass(300);
    board.give({ A: 50, B: 80, C: 70, D: 60 });
    expect(board.order()).toBe('CDAB');
    expect(board.places()).toBe('CDAB');
    pass(MOVE_DELAY_MS);
    expect(board.order()).toBe('BCDA');
  });

  it('keeps its time when the next points move nobody', () => {
    const board = render('flip');

    board.give({ A: 50, B: 40, C: 30, D: 60 });
    pass(MOVE_DELAY_MS - 300);
    board.give({ A: 55, B: 40, C: 30, D: 60 });
    expect(board.order()).toBe('ABCD');
    pass(300);
    expect(board.order()).toBe('DABC');
  });

  it.each(['flip', 'teleport'] as const)(
    'stays as it was after an undo (%s)',
    (mode) => {
      const board = render(mode);

      board.give({ A: 50, B: 40, C: 30, D: 60 });
      pass(300);
      board.give({ A: 50, B: 40, C: 30, D: 20 });
      pass(5000);
      expect(board.order()).toBe('ABCD');
    },
  );
});
