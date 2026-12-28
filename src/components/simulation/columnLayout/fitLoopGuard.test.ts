import { describe, expect, it } from 'vitest';

import {
  createFramePassBudget,
  passLabel,
  settleAfterStop,
} from './fitLoopGuard';

describe('createFramePassBudget', () => {
  it('allows the limit per frame, then none until the next frame', () => {
    const frames: (() => void)[] = [];
    const budget = createFramePassBudget(3, (callback) =>
      frames.push(callback),
    );

    expect([1, 2, 3, 4, 5].map(() => budget.spend())).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
    // One reset per frame, however many passes asked.
    expect(frames).toHaveLength(1);

    frames.shift()!();
    expect(budget.spend()).toBe(true);
    expect(frames).toHaveLength(1);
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
  });
});
