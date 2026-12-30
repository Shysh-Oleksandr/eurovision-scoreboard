import { describe, expect, it } from 'vitest';

import {
  getEditionLogo,
  getPickerLogo,
  isStillTheEdition,
} from './editionLogos';
import { EDITION_LOGOS } from './logos.generated';

import { parseContestKey } from '@/data/contestTypes';
import { ESC_YEAR_OPTIONS, JESC_YEAR_OPTIONS } from '@/data/data';

const years = (options: { value: string }[]) =>
  options.map(({ value }) => Number(parseContestKey(value).year));

describe('the edition logos', () => {
  it.each([
    ['esc', years(ESC_YEAR_OPTIONS), [2027]],
    ['jesc', years(JESC_YEAR_OPTIONS), [2026]],
  ] as const)('cover %s, but for the newest', (series, editions, missing) => {
    const logos = Object.keys(EDITION_LOGOS[series]).map(Number);

    expect(logos.filter((year) => !editions.includes(year))).toEqual([]);
    expect(editions.filter((year) => !logos.includes(year))).toEqual(missing);
  });

  it('have the proportions the header can take', () => {
    Object.values(EDITION_LOGOS).forEach((logos) =>
      Object.values(logos).forEach(({ aspect, backing, round }) => {
        expect(aspect).toBeGreaterThan(0.4);
        expect(aspect).toBeLessThan(4);
        // A picture has corners of its own, the rest a backing or neither.
        expect(backing && round).toBeFalsy();
      }),
    );
  });

  it('are found by series, year and size', () => {
    expect(getEditionLogo('esc', '2019', 'l')).toMatchObject({
      src: expect.stringMatching(/\/l\/esc-2019\.webp\?v=\w+$/),
      round: true,
    });
    expect(getEditionLogo('jesc', 2024, 's')?.src).toContain('/s/jesc-2024');
    expect(getEditionLogo('esc', '2027', 'l')).toBeNull();
    expect(getEditionLogo('jesc', '2026', 'l')).toBeNull();
    expect(getEditionLogo('asia', '2026', 'l')).toBeNull();
  });

  it('are in the picker from 2004 on', () => {
    expect(getPickerLogo('esc', 2003)).toBeNull();
    expect(getPickerLogo('esc', 2004)).not.toBeNull();
    expect(getPickerLogo('jesc', 2003)).toBeNull();
    expect(getPickerLogo('jesc', 2004)).not.toBeNull();
    expect(getPickerLogo('esc', 2027)).toBeNull();
  });
});

describe('isStillTheEdition', () => {
  const edition = {
    year: '2019',
    contestType: 'esc' as const,
    contestName: 'Eurovision',
    contestYear: '2019',
    hostCode: 'IL',
  };
  const junior = {
    year: '2024',
    contestType: 'jesc' as const,
    contestName: 'Junior Eurovision',
    contestYear: '2024',
    hostCode: 'ES',
  };

  it('is true while name, year and host are the edition’s', () => {
    expect(isStillTheEdition(edition)).toBe(true);
    expect(isStillTheEdition(junior)).toBe(true);
    expect(isStillTheEdition({ ...edition, contestName: ' ' })).toBe(true);
  });

  it.each([
    ['another name', { contestName: 'Nordlys' }],
    ['another series’ name', { contestName: 'Junior Eurovision' }],
    ['another year (Next year)', { contestYear: '2020' }],
    ['another host', { hostCode: 'NL' }],
  ])('is false with %s', (_, change) => {
    expect(isStillTheEdition({ ...edition, ...change })).toBe(false);
  });
});
