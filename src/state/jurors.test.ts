import { describe, expect, it } from 'vitest';

import {
  cleanJurors,
  isJurorCode,
  jurorCodes,
  jurorInitials,
  makeJuror,
  MAX_JURORS,
  nextJurorCode,
  voterKindOf,
  voterLookup,
} from './jurors';

import type { Juror } from '@/models';

const juror = (n: number, name = `Juror ${n}`, picture?: string): Juror => ({
  code: `juror-${n}`,
  name,
  ...(picture ? { picture } : {}),
});

describe('juror codes', () => {
  it('tells a juror from a country, a custom entry and the Rest of the World', () => {
    expect(isJurorCode('juror-1')).toBe(true);
    expect(isJurorCode('juror-123')).toBe(true);
    for (const code of [
      'SE',
      'WW',
      'custom-abc',
      'juror-',
      'juror-1a',
      'juror-1234',
      '',
    ]) {
      expect(isJurorCode(code)).toBe(false);
    }
  });

  it('never reuses a code the contest holds', () => {
    expect(nextJurorCode([])).toBe('juror-1');
    expect(nextJurorCode([juror(1), juror(4)])).toBe('juror-5');
    expect(makeJuror([juror(2)], (n) => `Jurado ${n}`)).toEqual({
      code: 'juror-3',
      name: 'Jurado 3',
    });
  });
});

describe('initials', () => {
  it.each([
    ['Juror 1', 'J1'],
    ['Juror 10', 'J10'],
    ['Ana Sánchez', 'AS'],
    ['Zagreb jury', 'ZJ'],
    ['International juror 3', 'I3'],
    ['Jury', 'J'],
    ['Fans (OGAE Slovenia)', 'FS'],
    ['  ', '?'],
  ])('%s → %s', (name, initials) => {
    expect(jurorInitials(name)).toBe(initials);
  });

  it('makes table codes unique in list order', () => {
    const codes = jurorCodes([
      juror(1, 'Ana Sánchez'),
      juror(2, 'Andrew Smith'),
      juror(3, 'Zagreb jury'),
      juror(4, 'Alba Soler'),
    ]);

    expect([...codes.values()]).toEqual(['AS', 'AS2', 'ZJ', 'AS3']);
  });
});

describe('cleanJurors', () => {
  it('keeps valid jurors as they are', () => {
    const list = [juror(1), juror(2, 'Greek jury', 'https://img.test/a.png')];

    expect(cleanJurors(list)).toEqual(list);
  });

  it('drops bad codes and duplicates, trims names, keeps https pictures only', () => {
    expect(
      cleanJurors([
        { code: 'SE', name: 'Sweden' },
        { code: 'juror-1', name: '  Ana   Sánchez ' },
        { code: 'juror-1', name: 'Duplicate' },
        { code: 'juror-2', name: '', picture: 'http://img.test/a.png' },
        {
          code: 'juror-3',
          name: 'x'.repeat(60),
          picture: 'javascript:alert(1)',
        },
        {
          code: 'juror-4',
          name: 'Link',
          picture: `https://a.test/${'x'.repeat(600)}`,
        },
        null,
        'juror-5',
      ]),
    ).toEqual([
      { code: 'juror-1', name: 'Ana Sánchez' },
      { code: 'juror-2', name: 'Juror 2' },
      { code: 'juror-3', name: 'x'.repeat(40) },
      { code: 'juror-4', name: 'Link' },
    ]);
  });

  it('keeps at most 30, and anything not a list is none', () => {
    const many = Array.from({ length: MAX_JURORS + 1 }, (_, i) => juror(i + 1));

    expect(cleanJurors(many)).toHaveLength(MAX_JURORS);
    expect(cleanJurors(undefined)).toEqual([]);
    expect(cleanJurors({ code: 'juror-1' })).toEqual([]);
  });
});

describe('voterLookup', () => {
  it('finds countries and jurors, a juror’s picture as its flag', () => {
    const byCode = voterLookup(
      [{ code: 'SE', name: 'Sweden', flag: '/flags/se.svg' }],
      [juror(1, 'Greek jury', 'https://img.test/g.png'), juror(2)],
    );

    expect(byCode.get('SE')?.name).toBe('Sweden');
    expect(byCode.get('juror-1')).toEqual({
      code: 'juror-1',
      name: 'Greek jury',
      flag: 'https://img.test/g.png',
    });
    expect(byCode.get('juror-2')).toEqual({ code: 'juror-2', name: 'Juror 2' });
  });
});

describe('voterKindOf', () => {
  it('names a round of jurors, of countries, or of both', () => {
    expect(voterKindOf([{ code: 'juror-1' }, { code: 'juror-2' }])).toBe(
      'jurors',
    );
    expect(voterKindOf([{ code: 'juror-1' }, { code: 'SE' }])).toBe('voters');
    expect(voterKindOf([{ code: 'SE' }, { code: 'WW' }])).toBe('countries');
    expect(voterKindOf([])).toBe('countries');
  });
});
