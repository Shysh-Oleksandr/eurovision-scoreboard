import { readdirSync, readFileSync } from 'fs';
import path from 'path';

import { describe, expect, it } from 'vitest';

import {
  drawParticipationChanges,
  lastEdition,
  type ParticipationInput,
  participationOptions,
  PARTICIPATION_HISTORY,
  resultWeights,
  yearsAway,
} from './participation';
import participationHistory from './participationHistory.generated.json';

import {
  Country,
  CountryAssignmentGroup,
  EventStage,
  StageVotingMode,
} from '@/models';

const { NOT_PARTICIPATING, TO_BE_DRAWN } = CountryAssignmentGroup;

/** Same reading as scripts/generate-participation-history.mjs. */
const fromData = () => {
  const years: Record<string, Record<string, number[]>> = {
    esc: {},
    jesc: {},
    asia: {},
  };
  const add = (series: string, code: string, year: number) => {
    years[series][code] = years[series][code] ?? [];
    if (!years[series][code].includes(year)) years[series][code].push(year);
  };
  const trivia = JSON.parse(
    readFileSync(
      path.join(process.cwd(), 'public', 'data', 'trivia', 'esc-trivia.json'),
      'utf8',
    ),
  );

  trivia.entries.forEach((e: { code: string; year: number }) =>
    add('esc', e.code, e.year),
  );

  const dir = path.join(process.cwd(), 'public', 'data', 'countries');
  const series: Array<[string, RegExp]> = [
    ['jesc', /^junior-countries-(\d{4})\.json$/],
    ['asia', /^asia-countries-(\d{4})\.json$/],
    ['esc', /^countries-(\d{4})\.json$/],
  ];

  readdirSync(dir).forEach((name) => {
    const match = series.find(([, pattern]) => pattern.test(name));

    if (!match) return;
    const year = Number(match[1].exec(name)![1]);
    const raw = JSON.parse(readFileSync(path.join(dir, name), 'utf8'));
    const countries = Array.isArray(raw) ? raw : raw.countries;

    countries.forEach((c: { code: string }) => {
      // A country's second song in 1956 isn't a country.
      if (!c.code.startsWith('custom-')) add(match[0], c.code, year);
    });
  });

  Object.values(years).forEach((byCode) =>
    Object.values(byCode).forEach((list) => list.sort((a, b) => a - b)),
  );

  return years;
};

describe('participationHistory.generated.json', () => {
  it('matches the trivia and line-up data (run `yarn gen:participation-history`)', () => {
    expect(participationHistory).toEqual(fromData());
  });
});

// Every 2026 participant performing next year, with a few known absentees.
const lineup = (): Record<string, string> => {
  const assignments: Record<string, string> = {};

  Object.entries(PARTICIPATION_HISTORY.esc).forEach(([code, years]) => {
    if (years.includes(2026)) assignments[code] = TO_BE_DRAWN;
  });
  ['FR', 'DE', 'IT', 'GB', 'AT'].forEach((code) => {
    assignments[code] = 'GF';
  });
  ['RU', 'BY', 'TR', 'SK', 'AD'].forEach((code) => {
    assignments[code] = NOT_PARTICIPATING;
  });

  return assignments;
};

const known = [
  ...Object.keys(PARTICIPATION_HISTORY.esc),
  'LI',
  'XK',
  'KZ',
  'FO',
  'US',
];

const input = (
  patch: Partial<ParticipationInput> = {},
): ParticipationInput => ({
  contestType: 'esc',
  assignments: lineup(),
  knownCodes: known,
  protectedCodes: ['AT', 'SE'],
  nextYear: 2027,
  weights: {},
  finalStageId: 'GF',
  ...patch,
});

describe('drawParticipationChanges', () => {
  it('is the same for the same seed', () => {
    expect(drawParticipationChanges(input(), 'a')).toEqual(
      drawParticipationChanges(input(), 'a'),
    );
  });

  it('keeps to the rules over many seasons', () => {
    let withdrawals = 0;
    let returns = 0;
    let debuts = 0;

    for (let i = 0; i < 400; i += 1) {
      const changes = drawParticipationChanges(input(), `seed-${i}`);
      const codes = changes.map((c) => c.code);

      expect(new Set(codes).size).toBe(codes.length);
      changes.forEach(({ code, kind }) => {
        if (kind === 'withdraws') {
          withdrawals += 1;
          // Never the winner or host, nor the Big Five.
          expect(['AT', 'SE', 'FR', 'DE', 'IT', 'ES', 'GB']).not.toContain(
            code,
          );
          expect(lineup()[code]).not.toBe(NOT_PARTICIPATING);
        } else if (kind === 'returns') {
          returns += 1;
          expect(['RU', 'BY', 'YU', 'CS']).not.toContain(code);
          expect(PARTICIPATION_HISTORY.esc[code]).toBeDefined();
        } else {
          debuts += 1;
          expect(['LI', 'XK', 'KZ', 'FO']).toContain(code);
        }
      });
      expect(
        changes.filter((c) => c.kind === 'withdraws').length,
      ).toBeLessThanOrEqual(5);
    }

    // About two withdrawals and returns a year, a debut every few years.
    expect(withdrawals / 400).toBeGreaterThan(1.2);
    expect(withdrawals / 400).toBeLessThan(2.5);
    expect(returns / 400).toBeGreaterThan(1);
    expect(debuts / 400).toBeLessThan(0.6);
  });

  it('makes withdrawing likelier for a bad result', () => {
    let last = 0;
    let winnerSide = 0;

    for (let i = 0; i < 400; i += 1) {
      const codes = drawParticipationChanges(
        input({ weights: { MT: 3, NO: 0.5 } }),
        `w-${i}`,
      ).map((c) => c.code);

      if (codes.includes('MT')) last += 1;
      if (codes.includes('NO')) winnerSide += 1;
    }

    expect(last).toBeGreaterThan(winnerSide * 2);
  });

  it('keeps a semi without the draw at three entries', () => {
    const assignments = { AA: 'SF1', BB: 'SF1', CC: 'SF1', FR: 'GF', DE: 'GF' };

    for (let i = 0; i < 50; i += 1) {
      const changes = drawParticipationChanges(
        input({ assignments, knownCodes: ['AA', 'BB', 'CC', 'FR', 'DE'] }),
        `s-${i}`,
      );

      expect(changes.filter((c) => c.kind === 'withdraws')).toEqual([]);
    }
  });
});

describe('participationOptions by hand', () => {
  it('offers the Big Five and Russia, never the winner or host', () => {
    const options = participationOptions(input());

    expect(options.withdraws).toContain('FR');
    expect(options.withdraws).not.toContain('AT');
    expect(options.returns).toContain('RU');
    expect(options.debuts).toEqual(['FO', 'KZ', 'LI', 'US', 'XK']);
    expect(options.joins).toEqual([]);
  });

  it('lets custom entries join by hand, never by chance', () => {
    const withCustom = input({
      knownCodes: [...known, 'custom-abc', 'custom-in'],
      assignments: { ...lineup(), 'custom-in': TO_BE_DRAWN },
    });

    expect(participationOptions(withCustom).joins).toEqual(['custom-abc']);
    expect(participationOptions(withCustom).withdraws).toContain('custom-in');
    expect(participationOptions(withCustom, { random: true }).joins).toEqual(
      [],
    );
  });
});

describe('returns after', () => {
  it('counts the years away from the real editions', () => {
    expect(lastEdition('esc', 'TR', 2027)).toBe(2012);
    expect(yearsAway('esc', 'TR', 2027)).toBe(14);
  });

  it('says nothing in a long chain of made-up years', () => {
    expect(yearsAway('esc', 'TR', 2031)).toBeNull();
  });
});

describe('resultWeights', () => {
  const entry = (code: string, points: number): Country => ({
    code,
    name: code,
    juryPoints: points,
    televotePoints: 0,
    points,
    lastReceivedPoints: null,
  });
  const stage = (id: string, countries: Country[]): EventStage => ({
    id,
    name: id,
    order: 0,
    votingMode: StageVotingMode.JURY_AND_TELEVOTE,
    countries,
    isOver: true,
    isJuryVoting: false,
  });

  it('weighs the end of a semi most and the winner least', () => {
    const weights = resultWeights(
      [
        stage('SF1', [entry('AA', 90), entry('BB', 50), entry('CC', 10)]),
        stage('GF', [entry('AA', 300), entry('FR', 100)]),
      ],
      {},
    );

    expect(weights.AA).toBe(0.5);
    expect(weights.FR).toBe(2);
    expect(weights.BB).toBe(2.5);
    expect(weights.CC).toBe(3);
  });
});
