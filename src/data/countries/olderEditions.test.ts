import fs from 'fs';
import path from 'path';

import { describe, expect, it } from 'vitest';

import { drawTotals } from '../../../scripts/olderEditionsOdds';

import { COMMON_COUNTRIES } from './common-countries';

import { StageVotingMode } from '@/models';

/*
 * The lineups before the app's first ones (`yarn import:older-editions`,
 * docs/adding-contest-editions.md "Older editions") against the results in
 * `public/data/editions/`.
 */

type Stage = {
  id: string;
  votingMode: StageVotingMode;
  televoteByBallot?: true;
  points?: number[];
  severalToOne?: true;
  animateTop?: true;
  voterChannels?: Record<string, 'jury' | 'televote'>;
  runningOrder: string[];
  voters: string[];
};
type Lineup = {
  realSetup: {
    jurors?: { code: string; name: string }[];
    stages: Stage[];
  };
  voters?: { code: string; name: string; spokespersonOrder: number }[];
  countries: {
    code: string;
    name: string;
    category: string;
    artist: string;
    song: string;
    isAutoQualified: boolean;
    isQualified: boolean;
    juryOdds: number;
    televoteOdds: number;
    spokespersonOrder: number;
  }[];
};
type Edition = {
  entries: { id: string; code: string; artist: string; song: string }[];
  rounds: {
    results: { id: string; running: number; points: number }[];
    ballots?: { total?: Record<string, Record<string, number>> };
  }[];
};

const publicDir = path.join(process.cwd(), 'public');
const read = <T>(...parts: string[]): T =>
  JSON.parse(fs.readFileSync(path.join(publicDir, 'data', ...parts), 'utf8'));
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

const CLASSIC = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];
const JUNIOR_START = 12;

const editions = [
  ...range(1957, 2003).map((year) => ({ series: 'esc', year })),
  ...range(2003, 2015).map((year) => ({ series: 'jesc', year })),
].map(({ series, year }) => {
  const lineup = read<Lineup>(
    'countries',
    `${series === 'jesc' ? 'junior-' : ''}countries-${year}.json`,
  );
  const edition = read<Edition>('editions', `${series}-${year}.json`);
  const [round] = edition.rounds;
  const codeOf = new Map(edition.entries.map((e) => [e.id, e.code]));
  const results = [...round.results]
    .sort((a, b) => a.running - b.running)
    .map((r) => ({ code: codeOf.get(r.id)!, points: r.points }));

  return {
    key: `${series}-${year}`,
    series,
    year,
    lineup,
    edition,
    results,
    ballots: round.ballots?.total ?? {},
    stage: lineup.realSetup.stages[0],
  };
});
const each = editions.map((e) => [e.key, e] as const);
const byKey = (key: string) => editions.find((e) => e.key === key)!;

describe('the older lineups', () => {
  it.each(each)('%s: the real entries, songs and order', (_, e) => {
    const { lineup, edition, stage, results } = e;

    expect(
      Object.fromEntries(
        lineup.countries.map((c) => [c.code, [c.artist, c.song]]),
      ),
    ).toEqual(
      Object.fromEntries(
        edition.entries.map((c) => [c.code, [c.artist, c.song]]),
      ),
    );
    expect(lineup.realSetup.stages.map((s) => s.id)).toEqual(['GF']);
    expect(stage.runningOrder).toEqual(results.map((r) => r.code));
    expect(
      lineup.countries.every((c) => c.isAutoQualified && c.isQualified),
    ).toBe(true);
  });

  it.each(each)('%s: names, flags and hearts the app knows', (_, e) => {
    const known = new Map(
      Object.values(COMMON_COUNTRIES).map((c) => [c.code, c]),
    );

    [...e.lineup.countries, ...(e.lineup.voters ?? [])].forEach((c) => {
      expect(c.name).toBe(known.get(c.code)?.name);
      expect(
        fs.existsSync(
          path.join(publicDir, 'flags', `${c.code.toLowerCase()}.svg`),
        ),
        c.code,
      ).toBe(true);
    });
  });

  it.each(each)('%s: everyone who voted, called once', (_, e) => {
    const { lineup, stage, ballots, results } = e;
    const jurors = (lineup.realSetup.jurors ?? []).map((j) => j.code);
    const countries = stage.voters.filter((code) => !jurors.includes(code));
    const listed = [...lineup.countries, ...(lineup.voters ?? [])];

    expect(new Set(stage.voters).size).toBe(stage.voters.length);
    expect(jurors.every((code) => stage.voters.includes(code))).toBe(true);
    expect([...countries].sort()).toEqual(listed.map((c) => c.code).sort());
    expect(
      [...listed]
        .sort((a, b) => a.spokespersonOrder - b.spokespersonOrder)
        .map((c) => c.code),
    ).toEqual(countries);

    if (Object.keys(ballots).length > 0) {
      expect([...countries].sort()).toEqual(Object.keys(ballots).sort());
    } else {
      // Junior has no ballots, but its totals say how many voted.
      const start = e.year >= 2005 ? JUNIOR_START * results.length : 0;
      const given = results.reduce((sum, r) => sum + r.points, 0) - start;

      expect(stage.voters.length).toBe(given / 58);
    }
  });

  it.each(each)('%s: the real points', (_, e) => {
    const { stage, ballots, lineup } = e;
    const points = stage.points ?? CLASSIC;
    const total = points.reduce((sum, value) => sum + value, 0);

    expect(points).toEqual([...points].sort((a, b) => b - a));

    Object.entries(ballots).forEach(([voter, ballot]) => {
      const given = Object.values(ballot)
        .filter((value) => value > 0)
        .sort((a, b) => b - a);

      if (e.year >= 1971 && e.year <= 1973) {
        // The year's average: one mark for every other song.
        expect(points).toHaveLength(lineup.countries.length - 1);
        expect(given).toHaveLength(points.length);
      } else if (stage.severalToOne) {
        expect(given.reduce((sum, value) => sum + value, 0)).toBe(total);
      } else if (e.key === 'esc-1965' && voter === 'BE') {
        expect(given).toEqual([6, 3]);
      } else {
        expect(given).toEqual(points);
      }
    });
  });

  it('says who used only a jury', () => {
    const juries = (key: string) => {
      const { stage } = byKey(key);

      return Object.keys(stage.voterChannels ?? {}).sort();
    };

    expect(byKey('esc-1997').stage.voters).toHaveLength(25);
    expect(juries('esc-1997')).toHaveLength(20);
    expect(juries('esc-1998')).toEqual(['HU', 'RO', 'TR']);
    expect(juries('jesc-2009')).toEqual(['SE']);
    editions.forEach(({ stage }) =>
      Object.keys(stage.voterChannels ?? {}).forEach((code) =>
        expect(stage.voters).toContain(code),
      ),
    );
  });

  it('calls voters as the shows did', () => {
    const order = (key: string) => byKey(key).stage;

    expect(order('esc-1957').voters).toEqual(
      [...order('esc-1957').runningOrder].reverse(),
    );
    expect(order('esc-1963').voters).toEqual(order('esc-1963').runningOrder);
    expect(order('esc-1993').voters.slice(-1)).toEqual(['MT']);
    expect(order('jesc-2005').voters[0]).toBe('CY');
    range(2012, 2015).forEach((year) =>
      expect(order(`jesc-${year}`).voters[0]).toBe('juror-1'),
    );
  });
});

describe('how strong the older entries are', () => {
  it.each(each)('%s: drawn contests end like the real one', (_, e) => {
    const { stage, results, lineup, series, year } = e;
    const start = series === 'jesc' && year >= 2005 ? JUNIOR_START : 0;
    const points = Object.fromEntries(
      results.map((r) => [r.code, r.points - start]),
    );
    const odds = Object.fromEntries(
      lineup.countries.map((c) => [c.code, c.juryOdds]),
    );
    const real = Object.values(points).sort((a, b) => b - a);
    const input = {
      seed: '',
      points,
      voters: stage.voters,
      votingMode: stage.votingMode,
      ballot: stage.points ?? CLASSIC,
      severalToOne: !!stage.severalToOne,
      voterChannels: {
        ...(stage.televoteByBallot
          ? Object.fromEntries(
              stage.voters.map((v) => [v, 'televote' as const]),
            )
          : {}),
        ...stage.voterChannels,
      },
    };
    const DRAWS = 150;
    let winners = 0;
    let zeros = 0;

    for (let i = 0; i < DRAWS; i += 1) {
      const totals = drawTotals(input, odds);

      winners += Math.max(...totals) / DRAWS;
      zeros += totals.filter((total) => total === 0).length / DRAWS;
    }

    // 15%, and 13 points for the flattest years: with ten points a voter
    // the luck of the draw alone beats 1969's 18.
    expect(Math.abs(winners - real[0])).toBeLessThan(
      Math.max(real[0] * 0.15, 13),
    );
    expect(
      Math.abs(zeros - real.filter((total) => total === 0).length),
    ).toBeLessThan(4);

    // Nobody is stronger than the real winner.
    const best = Math.max(...Object.values(odds));

    expect(
      results.filter((r) => odds[r.code] === best).map((r) => r.code),
    ).toEqual(
      expect.arrayContaining(
        results.filter((r) => r.points - start === real[0]).map((r) => r.code),
      ),
    );
    lineup.countries.forEach((c) => expect(c.televoteOdds).toBe(c.juryOdds));
  });
});

describe('1956', () => {
  const lineup = read<Lineup & { realSetup: { partial?: true } }>(
    'countries',
    'countries-1956.json',
  );
  const edition = read<Edition>('editions', 'esc-1956.json');

  it('has every song once, the winner the favourite', () => {
    expect(lineup.countries.map((c) => c.song).sort()).toEqual(
      edition.entries.map((e) => e.song).sort(),
    );
    expect(new Set(lineup.countries.map((c) => c.code)).size).toBe(14);

    const [favourite, ...others] = [...lineup.countries].sort(
      (a, b) => b.juryOdds - a.juryOdds,
    );

    expect(favourite.song).toBe('Refrain');
    expect(new Set(others.map((c) => c.juryOdds)).size).toBe(1);
    expect(others[0].juryOdds).toBeLessThan(favourite.juryOdds);
  });

  it('says that not all of its setup is known', () => {
    expect(lineup.realSetup.partial).toBe(true);
    expect(lineup.realSetup.stages[0].voters).toHaveLength(7);
    expect(lineup.realSetup.stages[0].runningOrder).toHaveLength(14);
  });
});
