import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import type { EditionsIndex, EditionsVotes } from '../editionsData';

import { countriesOf, countryStats } from './country';
import { showsOn } from './onThisDay';
import { seriesRecords } from './records';
import { pairDirection, pairMeetings, relationships } from './relationships';
import { buildVotesView, competitionRanks, topWithTies } from './votesView';

/*
 * History v2's numbers against facts checked by hand
 * (.scratch/history/issues/17-stats-functions.md).
 */

const readJson = <T>(name: string): T =>
  JSON.parse(
    fs.readFileSync(
      path.join(process.cwd(), 'public', 'data', 'editions', name),
      'utf8',
    ),
  ) as T;

const index = readJson<EditionsIndex>('index.json');
const votes = buildVotesView(readJson<EditionsVotes>('votes.json'));

describe('a country', () => {
  const ireland = countryStats(index, 'IE', 'esc', votes);

  it("adds up Ireland's Eurovision", () => {
    expect(ireland.debut).toBe(1965);
    expect(ireland.appearances).toBe(58);
    expect(ireland.wins).toEqual([1970, 1980, 1987, 1992, 1993, 1994, 1996]);
    expect(ireland.hosted.map((h) => `${h.city} ${h.year}`)).toEqual([
      'Dublin 1971',
      'Dublin 1981',
      'Dublin 1988',
      'Millstreet 1993',
      'Dublin 1994',
      'Dublin 1995',
      'Dublin 1997',
    ]);
    expect(ireland.best).toEqual({
      place: 1,
      years: [1970, 1980, 1987, 1992, 1993, 1994, 1996],
    });
    expect(ireland.worst).toEqual({ place: 26, years: [2013] });
    expect(ireland.average).toEqual({ place: 8.8, finals: 46 });
    expect(ireland.semiFinals).toEqual({ entered: 19, qualified: 7 });
  });

  it('draws a strip cell per year', () => {
    const cell = (year: number) => ireland.strip.find((c) => c.year === year);

    expect(ireland.strip[0].year).toBe(1956);
    expect(cell(1956)?.kind).toBe('absent');
    expect(cell(1994)).toMatchObject({ kind: 'won', place: 1 });
    expect(cell(2024)).toMatchObject({ kind: 'top10', place: 6 });
    expect(cell(2018)).toMatchObject({ kind: 'final', place: 16 });
    expect(cell(2008)?.kind).toBe('nq');
    expect(cell(2020)?.kind).toBe('cancelled');
    expect(cell(1983)?.kind).toBe('absent');
  });

  it('knows Junior, names of the time, hosting for another country and a disqualification', () => {
    const junior = countryStats(index, 'IE', 'jesc');

    expect(junior.debut).toBe(2015);
    expect(junior.semiFinals).toBeNull();
    expect(junior.best).toEqual({ place: 4, years: [2022] });

    expect(countryStats(index, 'MK', 'esc', votes).otherNames).toEqual([
      { name: 'F.Y.R. Macedonia', from: 1998, until: 2018 },
    ]);
    expect(countryStats(index, 'GB', 'esc').hosted).toContainEqual({
      year: 2023,
      city: 'Liverpool',
      onBehalfOf: 'UA',
    });

    const ukraine = countryStats(index, 'UA', 'esc');

    expect(ukraine.heldForIt).toEqual([
      { year: 2023, city: 'Liverpool', host: 'GB' },
    ]);
    expect(ukraine.hosted.map((h) => h.year)).toEqual([2005, 2017]);

    const netherlands = countryStats(index, 'NL', 'esc', votes);

    expect(netherlands.strip.find((c) => c.year === 2024)?.kind).toBe('dq');
  });

  it('counts 1956 once, with the better song', () => {
    const switzerland = countryStats(index, 'CH', 'esc');

    expect(switzerland.strip.find((c) => c.year === 1956)).toMatchObject({
      kind: 'won',
      place: 1,
    });
    expect(switzerland.wins).toContain(1956);
  });

  it('lists every country of a series', () => {
    const esc = countriesOf(index, 'esc');

    expect(esc).toHaveLength(52);
    expect(esc.find((c) => c.code === 'YU')).toEqual({
      code: 'YU',
      appearances: 27,
      wins: 1,
      first: 1961,
      last: 1992,
    });
  });
});

describe('relationships', () => {
  it('finds who Ireland gives most to and gets most from', () => {
    const gives = relationships(votes, 'IE', 'gives', 'combined');

    expect(gives[0]).toMatchObject({
      code: 'LT',
      meetings: 32,
      points: 283,
      twelves: 14,
      average: 8.8,
    });
    expect(relationships(votes, 'IE', 'gets', 'combined')[1]).toMatchObject({
      code: 'GB',
      meetings: 48,
      points: 348,
    });
  });

  it('counts the channels from 2016 with at least 3 meetings', () => {
    const jury = relationships(votes, 'IE', 'gives', 'jury');

    expect(jury.length).toBeGreaterThan(0);
    expect(jury.every((r) => r.meetings >= 3 && r.first >= 2016)).toBe(true);
  });

  it('counts the Rest of the World as a giver only', () => {
    expect(
      relationships(votes, 'UA', 'gets', 'televote').some(
        (r) => r.code === 'WW',
      ),
    ).toBe(true);
    expect(relationships(votes, 'WW', 'gets', 'combined')).toEqual([]);
  });

  it('lists every meeting of Greece and Cyprus', () => {
    const meetings = pairMeetings(votes, 'GR', 'CY');

    expect(meetings).toHaveLength(47);
    expect(meetings[meetings.length - 1]).toMatchObject({
      year: 1981,
      stage: 'GF',
    });
    expect(meetings[0].aToB).toMatchObject({
      total: 24,
      jury: 12,
      televote: 12,
      twelves: 2,
    });

    const greece = pairDirection(meetings, 'aToB', 'combined');

    expect(greece.first).toBe(1981);
    expect(greece.meetings).toBe(39);
  });

  it('lists meetings before 1975 but leaves them out of the averages', () => {
    const meetings = pairMeetings(votes, 'BE', 'NL');

    expect(meetings.some((m) => m.year < 1975)).toBe(true);
    expect(pairDirection(meetings, 'aToB', 'combined').first).toBe(1975);
  });
});

describe('records', () => {
  const esc = seriesRecords(index, 'esc', votes);

  it('counts wins, appearances and waits', () => {
    expect(esc.mostWins.slice(0, 2).map((r) => [r.code, r.value])).toEqual([
      ['IE', 7],
      ['SE', 7],
    ]);
    expect(esc.longestWait[0]).toMatchObject({
      code: 'AT',
      value: 48,
      years: [1966, 2014],
    });
  });

  it('keeps the nul points club', () => {
    expect(esc.nulPoints.finals).toHaveLength(37);
    expect(esc.nulPoints.semiFinals).toHaveLength(4);
    expect(esc.nulPoints.finals[0].entry.id).toBe('2021-GB');
  });

  it('keeps points records per era', () => {
    const [early, middle, late] = esc.eras;

    expect(middle.highestWinning[0]).toMatchObject({ value: 387 });
    expect(middle.highestWinning[0].entry.id).toBe('2009-NO');
    expect(late.highestWinning[0].entry.id).toBe('2017-PT');
    expect(middle.smallestMargin[0]).toMatchObject({ value: 0, shared: false });
    expect(middle.smallestMargin[0].entry.id).toBe('1991-SE');
    expect(middle.smallestMargin[0].runnerUp?.code).toBe('FR');
    expect(
      early.smallestMargin.filter((m) => m.entry.year === 1969),
    ).toHaveLength(4);
    expect(
      early.smallestMargin.every((m) => m.entry.year !== 1969 || m.shared),
    ).toBe(true);
    expect(early.mostTwelves).toBeNull();
    expect(late.mostTwelves?.[0]).toMatchObject({ value: 33 });
    expect(late.mostTwelves?.[0].entry.id).toBe('2022-UA');
  });

  it('works for Junior without ballots', () => {
    const jesc = seriesRecords(index, 'jesc', null);

    expect(jesc.nulPoints.finals).toEqual([]);
    expect(jesc.eras.map((e) => e.mostTwelves)).toEqual([null, null]);
    expect(jesc.eras[0].highestWinning[0].entry.id).toBe('2016-GE');
  });
});

describe('On this day', () => {
  it('finds every show on a date, newest first', () => {
    const may12 = showsOn(index, 5, 12);

    expect(may12).toHaveLength(9);
    expect(may12[0]).toMatchObject({ series: 'esc', year: 2026, stage: 'SF1' });
    expect(showsOn(index, 11, 24)).toMatchObject([
      { series: 'jesc', year: 2019, stage: 'GF' },
    ]);
    expect(showsOn(index, 12, 24)).toEqual([]);
  });
});

describe('ranks', () => {
  it('share a number on a tie and keep ties at the cut', () => {
    const values = [9, 7, 7, 5, 5, 5, 1];

    expect(competitionRanks(values, (v) => v)).toEqual([1, 2, 2, 4, 4, 4, 7]);
    expect(topWithTies(values, (v) => v, 4)).toEqual([9, 7, 7, 5, 5, 5]);
  });
});
