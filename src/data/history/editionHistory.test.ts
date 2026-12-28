import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  EditionHistory,
  HISTORY_YEARS,
  HistoryRound,
  historyRunningOrder,
  historyStageVotes,
} from './editionHistory';

import { PREDEFINED_SYSTEMS_MAP } from '@/data/data';
import {
  BaseCountry,
  CountriesPreset,
  Country,
  EventStage,
  StageId,
} from '@/models';
import { buildRankedCountriesFromVotes } from '@/state/scoreboard/votesShareHelpers';

/*
 * The real results (public/data/history, `yarn import:history`) against the
 * app: its ranking of the real ballots must give the real places, and the
 * lineup files must say who sang where and who qualified as it happened.
 */

const publicDir = path.join(process.cwd(), 'public', 'data');

const editions: EditionHistory[] = fs
  .readdirSync(path.join(publicDir, 'history'))
  .filter((name) => /^esc-\d{4}\.json$/.test(name))
  .sort()
  .map((name) =>
    JSON.parse(fs.readFileSync(path.join(publicDir, 'history', name), 'utf8')),
  );

const readPreset = (year: number): CountriesPreset => {
  const raw = JSON.parse(
    fs.readFileSync(
      path.join(publicDir, 'countries', `countries-${year}.json`),
      'utf8',
    ),
  );

  return Array.isArray(raw) ? { countries: raw } : raw;
};

const readLineup = (year: number) => readPreset(year).countries;

const rounds = editions.flatMap((edition) =>
  edition.rounds.map((round) => ({
    name: `${edition.year} ${round.stage}`,
    year: edition.year,
    round,
  })),
);

/**
 * In 2008 and 2009 the televote's top 9 qualified and a jury picked each
 * semi-final's 10th, which the ballots can't show. Poland was the televote's
 * 10th anyway.
 */
const JURY_PICKS: Record<string, string> = {
  '2008 SF1': 'PL',
  '2008 SF2': 'SE',
  '2009 SF1': 'FI',
  '2009 SF2': 'HR',
};

/** The app's ranking of the round's real ballots. */
const rankRound = (round: HistoryRound) => {
  const stage = {
    id: round.stage,
    votingMode: round.votingMode,
    runningOrder: historyRunningOrder(round),
    countries: round.entries.map(
      (entry) => ({ code: entry.code, name: entry.code } as Country),
    ),
  } as EventStage;

  return buildRankedCountriesFromVotes(
    stage,
    historyStageVotes(round, PREDEFINED_SYSTEMS_MAP.default),
    round.votingMode,
  );
};

describe('the real results', () => {
  it('cover every edition with a lineup and results', () => {
    expect(editions.map((edition) => edition.year)).toEqual(HISTORY_YEARS);
  });

  it.each(rounds)(
    '$name: the app ranks the ballots as it ended',
    ({ round }) => {
      const ranked = rankRound(round);
      const byCode = new Map(round.entries.map((entry) => [entry.code, entry]));

      ranked.forEach((country) => {
        const entry = byCode.get(country.code);

        expect(country.points, country.code).toBe(entry?.points);
        if (entry?.jury !== undefined) {
          expect(country.juryPoints, country.code).toBe(entry.jury);
          expect(country.televotePoints, country.code).toBe(entry.televote);
        }
      });

      // Each entry with its real place, in the app's order. Sorting by place
      // changes nothing when the orders agree (entries that shared a place,
      // before 2008, stay as the app put them).
      const actual = ranked.map(
        (country) => `${byCode.get(country.code)?.place} ${country.code}`,
      );
      const expected = [...actual].sort(
        (a, b) => parseInt(a, 10) - parseInt(b, 10),
      );

      expect(actual).toEqual(expected);
    },
  );

  it.each(rounds.filter(({ round }) => round.stage !== StageId.GF))(
    '$name: the app qualifies who qualified',
    ({ name, round }) => {
      const qualifiers = round.entries
        .filter((entry) => entry.qualified)
        .map((entry) => entry.code)
        .sort();
      const juryPick = JURY_PICKS[name];
      const top = rankRound(round)
        .slice(0, qualifiers.length - (juryPick ? 1 : 0))
        .map((country) => country.code);

      expect([...top, ...(juryPick ? [juryPick] : [])].sort()).toEqual(
        qualifiers,
      );
    },
  );
});

describe('the lineup files', () => {
  it.each(editions)(
    '$year: who voted without an entry (`voters`)',
    (edition) => {
      const { countries, voters = [] } = readPreset(edition.year);
      // The Rest of the World isn't in the files: the app adds it.
      const known = new Set(['WW', ...countries.map((c) => c.code)]);
      const extraIn = (round?: HistoryRound) =>
        [
          ...new Set(Object.values(round?.ballots ?? {}).flatMap(Object.keys)),
        ].filter((code) => !known.has(code));
      const semiOf = (code: string) =>
        edition.rounds.find(
          (round) =>
            round.stage !== StageId.GF && extraIn(round).includes(code),
        )?.stage;
      const final = edition.rounds.find((round) => round.stage === StageId.GF);

      expect(
        voters.map((v) => `${v.code} ${v.aqSemiFinalGroup}`).sort(),
      ).toEqual(
        extraIn(final)
          .map((code) => `${code} ${semiOf(code)}`)
          .sort(),
      );
    },
  );

  it.each(editions)('$year: who sang where and who qualified', (edition) => {
    const lineup = readLineup(edition.year);
    const semis = edition.rounds.filter((round) => round.stage !== StageId.GF);
    const final = edition.rounds.find((round) => round.stage === StageId.GF);
    const semiOf = new Map(
      semis.flatMap((round) =>
        round.entries.map((entry) => [entry.code, round] as const),
      ),
    );
    const finalists = new Set(final?.entries.map((entry) => entry.code));
    const describeLineup = (country: BaseCountry) => ({
      code: country.code,
      semiFinalGroup: country.semiFinalGroup,
      isAutoQualified: Boolean(country.isAutoQualified),
      isQualified: Boolean(country.isQualified),
    });
    // `isQualified` is "sings in the final": the Netherlands qualified in
    // 2024 but was disqualified before it.
    const describeReal = (code: string) => ({
      code,
      semiFinalGroup: semiOf.get(code)?.stage,
      isAutoQualified: !semiOf.has(code),
      isQualified: finalists.has(code),
    });

    const realCodes = [...new Set([...semiOf.keys(), ...finalists])].sort();

    expect(lineup.map((country) => country.code).sort()).toEqual(realCodes);
    expect(lineup.map(describeLineup)).toEqual(
      lineup.map((country) => describeReal(country.code)),
    );
  });

  it.each(editions)(
    '$year: the auto-qualifiers vote in their semi-final',
    (edition) => {
      const lineup = readLineup(edition.year);
      const semis = edition.rounds.filter(
        (round) => round.stage !== StageId.GF,
      );
      const votersOf = (round: HistoryRound) =>
        new Set(Object.values(round.ballots).flatMap(Object.keys));

      const actual = lineup
        .filter((country) => country.isAutoQualified)
        .map((country) => `${country.code} ${country.aqSemiFinalGroup}`);
      const expected = lineup
        .filter((country) => country.isAutoQualified)
        .map(
          (country) =>
            `${country.code} ${
              semis.find((round) => votersOf(round).has(country.code))?.stage
            }`,
        );

      expect(actual).toEqual(expected);
    },
  );
});
