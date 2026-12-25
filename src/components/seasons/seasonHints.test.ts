import { describe, expect, it } from 'vitest';

import { isNationalFinalSeason, nationalFinalSeasonYear } from './seasonHints';

describe('nationalFinalSeasonYear', () => {
  it('is this year until May and next year from June', () => {
    expect(nationalFinalSeasonYear(new Date(2027, 1, 6))).toBe(2027);
    expect(nationalFinalSeasonYear(new Date(2027, 4, 15))).toBe(2027);
    expect(nationalFinalSeasonYear(new Date(2027, 5, 1))).toBe(2028);
    expect(nationalFinalSeasonYear(new Date(2026, 11, 24))).toBe(2027);
  });
});

describe('isNationalFinalSeason', () => {
  it('runs from January to mid-March', () => {
    expect(isNationalFinalSeason(new Date(2027, 0, 1))).toBe(true);
    expect(isNationalFinalSeason(new Date(2027, 2, 15))).toBe(true);
    expect(isNationalFinalSeason(new Date(2027, 2, 16))).toBe(false);
    expect(isNationalFinalSeason(new Date(2026, 11, 24))).toBe(false);
    expect(isNationalFinalSeason(new Date(2027, 4, 10))).toBe(false);
  });
});
