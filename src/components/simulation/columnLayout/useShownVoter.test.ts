import { afterEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { MAX_HOLD_MS, pickHeldVoter, useShownVoter } from './useShownVoter';
import type { VoterInfo } from './useVoterInfo';

const store = vi.hoisted(() => ({ isDouzePlaying: false }));

vi.mock('@/state/scoreboardStore', () => ({
  useScoreboardStore: (selector: (state: unknown) => unknown) =>
    selector({
      getCurrentStage: () => ({
        countries: [{ showDouzePointsAnimation: store.isDouzePlaying }],
      }),
    }),
}));

const jury = (index: number, points: number, code = `C${index}`) =>
  ({
    phase: 'jury',
    country: { code, name: code },
    index,
    total: 10,
    progress: (index - 1) / 10,
    points,
    isCombined: false,
  } as VoterInfo);

const televote = (index: number) =>
  ({ ...jury(index, 0), phase: 'televote' } as VoterInfo);

afterEach(() => {
  store.isDouzePlaying = false;
  vi.useRealTimers();
});

describe('pickHeldVoter', () => {
  it('holds the finished jury while its 12 plays', () => {
    const previous = jury(3, 12);

    expect(pickHeldVoter(previous, jury(4, 1), true)).toBe(previous);
  });

  it('hands over at once without a 12 playing', () => {
    expect(pickHeldVoter(jury(3, 12), jury(4, 1), false)).toBeNull();
  });

  it('never holds across a phase change or backwards', () => {
    expect(pickHeldVoter(jury(10, 12), televote(1), true)).toBeNull();
    expect(pickHeldVoter(jury(4, 1), jury(1, 1), true)).toBeNull();
  });

  it('does not hold within one voter (a 12 mid-vote)', () => {
    expect(pickHeldVoter(jury(3, 10), jury(3, 12), true)).toBeNull();
  });
});

describe('useShownVoter', () => {
  it('keeps the jury that gave the 12 until the 12 is done', () => {
    const { result, rerender } = renderHook(
      ({ voter }) => useShownVoter(voter),
      { initialProps: { voter: jury(3, 12) } },
    );

    store.isDouzePlaying = true;
    rerender({ voter: jury(4, 1) });
    expect(result.current.country?.code).toBe('C3');

    store.isDouzePlaying = false;
    rerender({ voter: jury(4, 1) });
    expect(result.current.country?.code).toBe('C4');
  });

  it('lets the next award end the hold', () => {
    const { result, rerender } = renderHook(
      ({ voter }) => useShownVoter(voter),
      { initialProps: { voter: jury(3, 12) } },
    );

    store.isDouzePlaying = true;
    rerender({ voter: jury(4, 1) });
    // The next jury's first point clears every 12.
    store.isDouzePlaying = false;
    rerender({ voter: jury(4, 2) });
    expect(result.current.country?.code).toBe('C4');
    expect(result.current.points).toBe(2);
  });

  it('holds the next jury instead when its whole vote ends on a 12', () => {
    const { result, rerender } = renderHook(
      ({ voter }) => useShownVoter(voter),
      { initialProps: { voter: jury(3, 12) } },
    );

    store.isDouzePlaying = true;
    rerender({ voter: jury(4, 1) });
    rerender({ voter: jury(5, 1) });
    expect(result.current.country?.code).toBe('C4');
  });

  it('gives up after MAX_HOLD_MS if the 12 never clears', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(
      ({ voter }) => useShownVoter(voter),
      { initialProps: { voter: jury(3, 12) } },
    );

    store.isDouzePlaying = true;
    rerender({ voter: jury(4, 1) });
    expect(result.current.country?.code).toBe('C3');

    act(() => {
      vi.advanceTimersByTime(MAX_HOLD_MS);
    });
    expect(result.current.country?.code).toBe('C4');
  });
});
