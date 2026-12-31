import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { previewBoardRows, shownCodes } from './previewBoardRows';
import { usePreviewVote } from './usePreviewVote';

const rows = previewBoardRows('jury', 'UA');

const start = () =>
  renderHook(() =>
    usePreviewVote({
      rows,
      shown: shownCodes('jury', rows, 8),
      boardAnimationMode: 'flip',
      douzePointsAnimationMode: 'year2026',
      douzeOptions: null,
      isStill: false,
    }),
  ).result;
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('usePreviewVote', () => {
  it('keeps the points given', () => {
    const result = start();

    act(() => result.current.give(12));
    wait(60_000);

    expect(result.current.vote.given).toEqual({ total: 12, last: 12 });
    expect(result.current.vote.order?.[0]).toBe('UA');
  });

  it('adds up while your row can still climb, however slowly', () => {
    const result = start();

    act(() => result.current.give(1));
    wait(10_000);
    act(() => result.current.give(2));

    expect(result.current.vote.given).toEqual({ total: 3, last: 2 });
  });

  it('climbs again when a row that came first is given more', () => {
    const result = start();

    act(() => result.current.give(12));
    wait(20_000);
    act(() => result.current.give(12));
    wait(200);
    expect(result.current.vote.given).toBeNull();
    wait(300);
    expect(result.current.vote.given).toEqual({ total: 12, last: 12 });
    expect(result.current.vote.moves).toBe(true);
    wait(5000);
    expect(result.current.vote.order?.[0]).toBe('UA');
  });
});
