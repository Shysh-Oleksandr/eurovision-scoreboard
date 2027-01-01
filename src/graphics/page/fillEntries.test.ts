import { describe, expect, it } from 'vitest';

import {
  buildFillGroups,
  findFillEntry,
  searchFillGroups,
} from './fillEntries';

import type { BaseCountry, Country } from '@/models';

const c = (code: string, name: string, flag?: string): BaseCountry => ({
  code,
  name,
  ...(flag ? { flag } : {}),
});
const row = (code: string, points: number) => ({ code, points } as Country);
const COUNTRIES = [
  c('SE', 'Sweden'),
  c('GR', 'Greece'),
  c('AM', 'Armenia'),
  c('ES', 'Spain'),
  c('MK', 'F.Y.R. Macedonia', '/flags/yu.svg'),
  c('WW', 'Rest of the World', 'https://x.app/globe.png'),
  c('custom-1', 'Atlantis', 'https://x.app/a.png'),
  c('custom-2', 'Zembla'),
];
const pick = (...codes: string[]) =>
  codes.map((code) => COUNTRIES.find((x) => x.code === code)!);
const songOf = (code: string) =>
  ({ GR: { artist: 'Maro', song: 'Kýma' }, SE: { artist: 'Nils' } }[code]);
const build = (
  stage?: Parameters<typeof buildFillGroups>[0]['stage'],
  final?: Parameters<typeof buildFillGroups>[0]['final'],
) =>
  buildFillGroups({
    participants: pick('SE', 'GR', 'AM', 'custom-1'),
    countries: COUNTRIES,
    songOf,
    stage,
    final,
  });

describe('buildFillGroups', () => {
  it('the contest, the own entries, then the rest, each A–Z', () => {
    expect(build().map((g) => [g.id, g.entries.map((e) => e.name)])).toEqual([
      ['contest', ['Armenia', 'Atlantis', 'Greece', 'Sweden']],
      ['own', ['Zembla']],
      ['all', ['F.Y.R. Macedonia', 'Rest of the World', 'Spain']],
    ]);
  });

  it('knows songs, places and points as far as the contest does', () => {
    const stage = {
      runningOrder: ['SE', 'GR'],
      countries: [row('SE', 0), row('GR', 0)],
    };

    expect(findFillEntry(build(stage), 'GR')).toEqual({
      code: 'GR',
      name: 'Greece',
      artist: 'Maro',
      song: 'Kýma',
      number: 2,
    });
    expect(findFillEntry(build(stage), 'AM')).toEqual({
      code: 'AM',
      name: 'Armenia',
    });
    // Points once somebody has some; then a nul point is a fact too.
    const voted = { ...stage, countries: [row('SE', 12), row('GR', 0)] };

    expect(findFillEntry(build(voted), 'GR')?.points).toBe(0);
    expect(findFillEntry(build(voted), 'AM')?.points).toBeUndefined();
  });

  it('knows how everyone did in the final once it’s over', () => {
    const final = (second: number) => [
      { code: 'SE', name: 'Sweden', points: 301 },
      { code: 'GR', name: 'Greece', points: second },
    ];

    expect(findFillEntry(build(undefined, final(289)), 'SE')?.final).toEqual({
      place: 1,
      points: 301,
      lead: { points: 12, over: 'Greece' },
    });
    expect(findFillEntry(build(undefined, final(289)), 'GR')?.final).toEqual({
      place: 2,
      points: 289,
    });
    // As many points: nobody is ahead.
    expect(findFillEntry(build(undefined, final(301)), 'SE')?.final).toEqual({
      place: 1,
      points: 301,
    });
    expect(findFillEntry(build(undefined, final(1)), 'AM')?.final).toBeNull();
    expect(findFillEntry(build(), 'SE')?.final).toBeUndefined();
  });

  it('nothing but a name and a flag outside the contest', () => {
    expect(
      findFillEntry(
        build({ runningOrder: ['ES'], countries: [row('ES', 5)] }),
        'ES',
      ),
    ).toEqual({ code: 'ES', name: 'Spain' });
  });

  it('flags a contest or a fan chose', () => {
    const groups = build();

    expect(findFillEntry(groups, 'MK')).toMatchObject({ flagCode: 'YU' });
    expect(findFillEntry(groups, 'WW')).toMatchObject({
      flagCode: 'own-WW',
      flag: 'https://x.app/globe.png',
    });
    expect(findFillEntry(groups, 'custom-1')).toEqual({
      code: 'custom-1',
      name: 'Atlantis',
      flag: 'https://x.app/a.png',
    });
  });
});

describe('searchFillGroups', () => {
  const found = (q: string) =>
    searchFillGroups(build(), q).flatMap((g) => g.entries.map((e) => e.code));

  it('finds names, artists and songs, without accents', () => {
    expect(found('gree')).toEqual(['GR']);
    expect(found('kyma')).toEqual(['GR']);
    expect(found('NILS')).toEqual(['SE']);
    expect(found('zzz')).toEqual([]);
    expect(found('  ')).toHaveLength(8);
  });
});
