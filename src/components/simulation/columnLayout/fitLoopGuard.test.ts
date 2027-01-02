import { describe, expect, it } from 'vitest';

import {
  createPassBudget,
  describePasses,
  passLabel,
  settleAfterStop,
} from './fitLoopGuard';

/** A budget whose frames the test runs by hand. */
const withFrames = (limit: number, frameLimit: number) => {
  const frames: (() => void)[] = [];
  const budget = createPassBudget(limit, frameLimit, (callback) =>
    frames.push(callback),
  );
  const spend = (times: number, lineup = 'GF|25') =>
    Array.from({ length: times }, () => budget.spend(lineup));
  const nextFrame = () => frames.splice(0).forEach((callback) => callback());

  return { frames, spend, nextFrame };
};

describe('createPassBudget', () => {
  it('runs a normal fit, and a second one in the same frame', () => {
    const { spend } = withFrames(16, 10);

    expect(new Set(spend(10))).toEqual(new Set(['run']));
  });

  it('puts the rest off to the next frame', () => {
    const { frames, spend, nextFrame } = withFrames(16, 3);

    expect(spend(5)).toEqual(['run', 'run', 'run', 'later', 'later']);
    // One per frame, however many passes asked.
    expect(frames).toHaveLength(1);

    nextFrame();
    expect(spend(1)).toEqual(['run']);
  });

  it('counts a loop over the frames it was put off to, and stops it once', () => {
    const { spend, nextFrame } = withFrames(5, 3);

    expect(spend(4)).toEqual(['run', 'run', 'run', 'later']);
    nextFrame();
    expect(spend(5)).toEqual(['run', 'run', 'loop', 'rest', 'rest']);

    // A frame that put nothing off: the next fit starts fresh.
    nextFrame();
    nextFrame();
    expect(spend(1)).toEqual(['run']);
  });

  it("doesn't call a Quick result's heats in one frame a loop", () => {
    const { spend, nextFrame } = withFrames(16, 10);
    // The 2026-12-29 report: two passes each, one frame.
    const stages = ['F|14', 'F|0', 'H1|6', 'H2|6', 'H3|6', 'H4|6', 'H5|6'];
    const verdicts = [...stages, 'SC|10'].flatMap((stage) => spend(2, stage));

    expect(verdicts).not.toContain('loop');
    nextFrame();
    // The one that stays on the board.
    expect(spend(3, 'SC|10')).toEqual(['run', 'run', 'run']);
  });
});

describe('settleAfterStop', () => {
  // The 2026-12-26 report: a Second Chance of 10 after a heat of 6.
  const heat = {
    key: 'H5|6|false|false|false|384|488|2|false|0|0',
    step: 1,
    phase: 'done' as const,
    rowHeight: 64,
    flagWidth: 52,
    rowGap: 10,
  };
  const secondChance = {
    key: 'SC|10|false|false|false|384|488|2|false|0|0',
    step: 0,
    phase: 'rows' as const,
  };

  it("doesn't give a new stage the previous stage's row sizes", () => {
    expect(
      settleAfterStop(
        secondChance,
        heat,
        secondChance.key,
        'SC|10|false|false|false',
      ),
    ).toEqual({ key: secondChance.key, step: 0, phase: 'done' });
  });

  it('keeps the last finished layout of the same line-up', () => {
    const resized = {
      ...secondChance,
      key: 'H5|6|false|false|false|384|496|2|false|0|0',
    };

    expect(
      settleAfterStop(resized, heat, resized.key, 'H5|6|false|false|false'),
    ).toEqual({ ...heat, key: resized.key, phase: 'done' });
  });

  it('settles at the natural size without a finished layout', () => {
    expect(
      settleAfterStop(
        { ...secondChance, step: 2 },
        null,
        secondChance.key,
        'SC|10|false|false|false',
      ),
    ).toEqual({ key: secondChance.key, step: 2, phase: 'done' });
  });

  it('labels the passes for the report', () => {
    expect(passLabel(secondChance, secondChance.key)).toBe(
      `r0 ${secondChance.key}`,
    );
    expect(
      describePasses(
        [
          { at: 100.2, label: 'r0 SC|10' },
          { at: 112, label: 'n0 SC|10' },
        ],
        112,
      ),
    ).toEqual(['-12ms r0 SC|10', '0ms n0 SC|10']);
  });
});
