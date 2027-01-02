import { describe, expect, it } from 'vitest';

import { getTelevoteTimings } from './timings';

import type {
  BoardAnimationMode,
  DouzePointsAnimationMode,
} from '@/theme/types';

const timings = (
  mode: DouzePointsAnimationMode,
  board: BoardAnimationMode,
  moves = true,
  speed?: number,
) =>
  getTelevoteTimings(
    {
      douzePointsAnimationMode: mode,
      boardAnimationMode: board,
      douzeOptions: speed ? { speed } : undefined,
    },
    moves,
  );

describe('getTelevoteTimings', () => {
  it('lets the row move after an animation that plays first', () => {
    // 1.5 s of animation, its beat, and the board's move.
    expect(timings('year2022', 'teleport')).toEqual({
      startMs: 0,
      playMs: 2700,
    });
    expect(timings('year2022', 'flip').playMs).toBe(2450);
  });

  it('starts after the move where a teleporting board moves first', () => {
    expect(timings('year2026', 'teleport')).toEqual({
      startMs: 2050,
      playMs: 4550,
    });
    expect(timings('heartsGrid', 'teleport')).toEqual({
      startMs: 2050,
      playMs: 5950,
    });
    expect(timings('heartsGrid', 'flip')).toEqual({ startMs: 0, playMs: 3900 });
  });

  it('is the animation alone for a row that stays', () => {
    expect(timings('year2022', 'teleport', false).playMs).toBe(1500);
    expect(timings('year2026', 'teleport', false)).toEqual({
      startMs: 0,
      playMs: 2500,
    });
  });

  it('knows the 2013 and 2016 rows that stay have a shorter one', () => {
    expect(timings('year2016', 'teleport').playMs).toBe(5400);
    expect(timings('year2016', 'teleport', false).playMs).toBe(2200);
    expect(timings('year2013', 'teleport', false).playMs).toBe(1980);
  });

  it("follows the theme's speed", () => {
    expect(timings('year2022', 'teleport', false, 0.5).playMs).toBe(3000);
    expect(timings('heartsGrid', 'flip', false, 2).playMs).toBe(1950);
  });
});
