import { describe, expect, it } from 'vitest';

import {
  getResultsSize,
  isResultsMoment,
  resolveResultsSoFar,
  RESULTS_SO_FAR_OPTIONS,
} from './moments';

const momentsOf = (voters: number) =>
  Array.from({ length: voters }, (_, i) => i + 1).filter((voted) =>
    isResultsMoment(voted, voters),
  );

describe('when the results show', () => {
  it.each([
    [5, []],
    [7, []],
    [8, [4]],
    [12, [6]],
    [15, [7]],
    [16, [10]],
    [17, [10]],
    [25, [10]],
    // On air in 2026.
    [35, [10, 20]],
    [37, [10, 20, 30]],
    [43, [10, 20, 30]],
  ])('%i voters', (voters, moments) => {
    expect(momentsOf(voters)).toEqual(moments);
  });
});

describe('the setting', () => {
  it('falls back to the default on a value it doesn’t know', () => {
    expect(resolveResultsSoFar('top7')).toBe('top5');
    expect(resolveResultsSoFar(undefined)).toBe('top5');
    RESULTS_SO_FAR_OPTIONS.forEach((option) =>
      expect(resolveResultsSoFar(option)).toBe(option),
    );
  });

  it('knows how many places each option shows', () => {
    expect(RESULTS_SO_FAR_OPTIONS.map(getResultsSize)).toEqual([
      null,
      null,
      3,
      5,
      10,
      Infinity,
    ]);
  });
});
