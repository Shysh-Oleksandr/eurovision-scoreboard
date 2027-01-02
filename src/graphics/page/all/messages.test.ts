import { describe, expect, it } from 'vitest';

import lineup from '../../../../public/data/countries/countries-2027.json';

import { differing, knownMessages, messageOf, openingMode } from './messages';

import { ALL_COUNTRIES } from '@/data/countries/common-countries';

const entries = lineup.countries.map(({ code }) => ({
  code,
  name: ALL_COUNTRIES.find((c) => c.code === code)?.name ?? code,
}));
const groups = [{ id: 'contest' as const, entries }];

describe('a country’s news for everyone', () => {
  it('Eurovision 2027: who is new, who is back, the others confirmed', () => {
    const known = knownMessages({
      edition: { type: 'esc', year: 2027 },
      groups,
    });
    const said = differing(entries, (code) =>
      messageOf({ messages: {} }, 'auto', known, code),
    );

    expect(said).toEqual([
      { message: 'debut', count: 1, names: ['Canada'] },
      { message: 'back', count: 1, names: ['North Macedonia'] },
    ]);
  });

  it('a contest of one’s own has no history', () => {
    const known = knownMessages({ edition: null, groups });

    expect(entries.every((e) => known(e.code) === 'in')).toBe(true);
    expect(openingMode(false, 'in')).toBe('in');
  });

  it('starts by country in an edition, unless the form says otherwise', () => {
    expect(openingMode(true, 'in')).toBe('auto');
    expect(openingMode(true, 'out')).toBe('out');
  });

  it('a row’s own wins over both', () => {
    const own = { messages: { GR: 'out' as const } };

    expect(messageOf(own, 'auto', () => 'back', 'GR')).toBe('out');
    expect(messageOf(own, 'debut', () => 'back', 'SE')).toBe('debut');
  });

  it('counts more than three', () => {
    expect(differing(entries.slice(0, 5), () => 'back')).toEqual([
      { message: 'back', count: 5, names: [] },
    ]);
  });
});
