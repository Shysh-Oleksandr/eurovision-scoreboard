import { describe, expect, it } from 'vitest';

import {
  isPreModesWinterSettings,
  isWinterEffectsOn,
  isWinterSeason,
  rescaleOldSnowfallIntensity,
  resolveWinterEffectsMode,
  winterSeasonKey,
} from './season';

const day = (year: number, month: number, date: number) =>
  new Date(year, month - 1, date, 12);

describe('isWinterSeason', () => {
  it('runs from 1 December to the end of February', () => {
    expect(isWinterSeason(day(2026, 11, 30))).toBe(false);
    expect(isWinterSeason(day(2026, 12, 1))).toBe(true);
    expect(isWinterSeason(day(2027, 1, 15))).toBe(true);
    expect(isWinterSeason(day(2027, 2, 28))).toBe(true);
    expect(isWinterSeason(day(2028, 2, 29))).toBe(true);
    expect(isWinterSeason(day(2027, 3, 1))).toBe(false);
    expect(isWinterSeason(day(2027, 7, 1))).toBe(false);
  });
});

describe('winterSeasonKey', () => {
  it("names a winter by its December's year", () => {
    expect(winterSeasonKey(day(2026, 12, 1))).toBe(2026);
    expect(winterSeasonKey(day(2027, 1, 2))).toBe(2026);
    expect(winterSeasonKey(day(2027, 2, 28))).toBe(2026);
    expect(winterSeasonKey(day(2027, 12, 1))).toBe(2027);
  });
});

describe('isWinterEffectsOn', () => {
  it('follows the season on auto and ignores it on on/off', () => {
    const winter = day(2026, 12, 24);
    const summer = day(2027, 6, 1);

    expect(isWinterEffectsOn('auto', winter)).toBe(true);
    expect(isWinterEffectsOn('auto', summer)).toBe(false);
    expect(isWinterEffectsOn('on', summer)).toBe(true);
    expect(isWinterEffectsOn('off', winter)).toBe(false);
  });
});

describe('resolveWinterEffectsMode', () => {
  it('keeps a saved mode', () => {
    expect(
      resolveWinterEffectsMode({
        winterEffects: 'off',
        enableWinterEffects: true,
      }),
    ).toBe('off');
  });

  it('turns the old switch into on/off', () => {
    expect(resolveWinterEffectsMode({ enableWinterEffects: true })).toBe('on');
    expect(resolveWinterEffectsMode({ enableWinterEffects: false })).toBe(
      'off',
    );
  });

  it('leaves a new install (or nonsense) to the default', () => {
    expect(resolveWinterEffectsMode({})).toBeUndefined();
    expect(resolveWinterEffectsMode({ winterEffects: 'snow' })).toBeUndefined();
  });
});

describe('rescaleOldSnowfallIntensity', () => {
  it('puts the old maximum at 7 and keeps the old scale in order', () => {
    expect(rescaleOldSnowfallIntensity(1)).toBe(1);
    expect(rescaleOldSnowfallIntensity(5)).toBe(4);
    expect(rescaleOldSnowfallIntensity(10)).toBe(7);
    expect(rescaleOldSnowfallIntensity(Number.NaN)).toBe(5);
  });

  it('applies only to settings saved before the modes', () => {
    expect(isPreModesWinterSettings({ enableWinterEffects: false })).toBe(true);
    expect(
      isPreModesWinterSettings({
        winterEffects: 'auto',
        enableWinterEffects: false,
      }),
    ).toBe(false);
    expect(isPreModesWinterSettings({})).toBe(false);
  });
});
