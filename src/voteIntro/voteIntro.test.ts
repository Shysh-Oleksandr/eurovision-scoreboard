import { describe, expect, it } from 'vitest';

import { orderFlagColors } from './colors';
import {
  pickVoteIntroLook,
  resolveVoteIntro,
  resolveVoteIntroLookSetting,
} from './looks';
import { fitName, nameLines } from './scenes/parts';

import {
  resolveThemeSpecificsForBaseThemeYear,
  resolveThemeSpecificsForCustomTheme,
} from '@/theme/themeSpecifics';
import type { CustomTheme } from '@/types/customTheme';

const custom = (fields: object) =>
  resolveThemeSpecificsForCustomTheme(fields as CustomTheme).voteIntroLook;

describe('which look plays', () => {
  it.each([
    ['2026', 'heart'],
    ['2023', 'bands'],
    ['2016', 'bands'],
    ['JESC-2026', 'bands'],
    ['ASIA-2026', 'bands'],
  ])('%s: %s', (year, look) => {
    expect(resolveThemeSpecificsForBaseThemeYear(year).voteIntroLook).toBe(
      look,
    );
  });

  it('a custom theme starts from its base theme and can have its own', () => {
    expect(custom({ baseThemeYear: '2026' })).toBe('heart');
    expect(custom({ baseThemeYear: '2026', voteIntroLook: 'bands' })).toBe(
      'bands',
    );
    // One from a newer version: the base theme's.
    expect(custom({ baseThemeYear: '2026', voteIntroLook: 'rings' })).toBe(
      'heart',
    );
  });

  it('a look picked in Settings plays on every theme', () => {
    expect(pickVoteIntroLook('theme', 'heart')).toBe('heart');
    expect(pickVoteIntroLook('bands', 'heart')).toBe('bands');
    expect(pickVoteIntroLook('rings', 'heart')).toBe('heart');
  });

  it('settings this version doesn’t know fall back', () => {
    expect(resolveVoteIntro('always')).toBe('presentations');
    expect(resolveVoteIntro(undefined)).toBe('presentations');
    expect(resolveVoteIntroLookSetting('rings')).toBe('theme');
  });
});

describe('a flag’s colours', () => {
  it('takes the three largest, real colours first, then white, then black', () => {
    expect(orderFlagColors(['#000000', '#ef3340', '#fdda25'])).toEqual([
      '#ef3340',
      '#fdda25',
      '#000000',
    ]);
    expect(orderFlagColors(['#0072ce', '#000000', '#ffffff'])).toEqual([
      '#0072ce',
      '#ffffff',
      '#000000',
    ]);
    // Korea's fourth colour stays out.
    expect(
      orderFlagColors(['#ffffff', '#cd2e3a', '#0047a0', '#020202']),
    ).toEqual(['#cd2e3a', '#0047a0', '#ffffff']);
  });

  it('gives a flag of one colour white beside it', () => {
    expect(orderFlagColors(['#c1272d'])).toEqual(['#c1272d', '#ffffff']);
  });
});

describe('the name', () => {
  /** 60 px a letter at the probe's size. */
  const measure = (lines: string[]) =>
    Math.max(...lines.map((line) => line.length)) * 60;

  it('breaks between words only', () => {
    expect(nameLines('Bosnia & Herzegovina')).toEqual([
      ['Bosnia & Herzegovina'],
      ['Bosnia', '& Herzegovina'],
      ['Bosnia &', 'Herzegovina'],
    ]);
    expect(nameLines('Liechtenstein')).toEqual([['Liechtenstein']]);
  });

  it('stays on one line until two are clearly bigger', () => {
    expect(fitName('Serbia', 700, 120, measure)).toEqual({
      lines: ['Serbia'],
      size: 120,
    });
    expect(fitName('San Marino', 700, 120, measure).lines).toEqual([
      'San Marino',
    ]);
    expect(fitName('Bosnia & Herzegovina', 700, 120, measure).lines).toEqual([
      'Bosnia &',
      'Herzegovina',
    ]);
  });

  it('shrinks a long word instead of cutting it', () => {
    const { lines, size } = fitName('Liechtenstein', 340, 76, measure);

    expect((measure(lines) * size) / 100).toBeCloseTo(340);
  });
});
