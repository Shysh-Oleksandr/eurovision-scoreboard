import { describe, expect, it } from 'vitest';

import {
  createFramePassBudget,
  describePasses,
  passLabel,
  settleAfterStop,
} from './fitLoopGuard';

describe('createFramePassBudget', () => {
  it('allows the limit per frame, then none until the next frame', () => {
    const frames: (() => void)[] = [];
    const budget = createFramePassBudget(3, 40, (callback) =>
      frames.push(callback),
    );

    expect([1, 2, 3, 4, 5].map(() => budget.spend('GF|25'))).toEqual([
      'run',
      'run',
      'run',
      'loop',
      'loop',
    ]);
    // One reset per frame, however many passes asked.
    expect(frames).toHaveLength(1);

    frames.shift()!();
    expect(budget.spend('GF|25')).toBe('run');
    expect(frames).toHaveLength(1);
  });

  it('lets a Quick result fit every heat in one frame', () => {
    const budget = createFramePassBudget(undefined, undefined, () => {});
    // The 2026-12-29 report: two passes each, one frame.
    const stages = ['F|14', 'F|0', 'H1|6', 'H2|6', 'H3|6', 'H4|6', 'H5|6'];
    const verdicts = [...stages, 'SC|10', 'FQ|5'].flatMap((stage) => [
      budget.spend(stage),
      budget.spend(stage),
    ]);

    expect(new Set(verdicts)).toEqual(new Set(['run']));
  });

  it('still stops two line-ups that restart each other', () => {
    const budget = createFramePassBudget(3, 40, () => {});
    const verdicts = Array.from({ length: 8 }, (_, index) =>
      budget.spend(index % 2 ? 'SC|10' : 'H5|6'),
    );

    expect(verdicts.slice(0, 6)).toEqual(Array(6).fill('run'));
    expect(verdicts.slice(6)).toEqual(['loop', 'loop']);
  });

  it("stops before React's 50 without calling it a loop", () => {
    const budget = createFramePassBudget(16, 40, () => {});
    const verdicts = Array.from({ length: 41 }, (_, index) =>
      budget.spend(`S${Math.floor(index / 5)}`),
    );

    expect(verdicts[39]).toBe('run');
    expect(verdicts[40]).toBe('busy');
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
