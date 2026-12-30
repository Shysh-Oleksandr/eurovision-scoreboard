/**
 * Writes the lineup files of the editions before the app's first ones
 * (docs/adding-contest-editions.md, "Older editions"): Eurovision
 * 1956–2003 and Junior 2003–2015, each with a `realSetup` block. Entries,
 * songs, running order and points come from `public/data/editions/`, the
 * calling order and the juries from `olderEditionsVoting.ts`. The same bytes
 * on every run.
 *
 *   yarn import:older-editions
 *
 * Then bump `COUNTRIES_DATA_VERSION` and run `yarn gen:odds-history` and
 * `yarn gen:participation-history`.
 */
import { readFileSync, writeFileSync } from 'fs';
import path from 'path';

import { COMMON_COUNTRIES } from '../src/data/countries/common-countries';
import { StageVotingMode } from '../src/models';

import { fitOdds } from './olderEditionsOdds';
import {
  OLDER_EDITIONS_VOTING,
  OlderEditionVoting,
} from './olderEditionsVoting';

type Series = 'esc' | 'jesc';

type Edition = {
  entries: { id: string; code: string; artist: string; song: string }[];
  rounds: {
    results: { id: string; running: number; points: number }[];
    ballots?: { total?: Record<string, Record<string, number>> };
  }[];
};

const data = path.join(__dirname, '..', 'public', 'data');
const CLASSIC = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];
const KIDS_JURY = 'juror-1';
/** Junior gave every entry 12 points before the vote. Ours don't. */
const JUNIOR_START = 12;
const NAMES = new Map(
  Object.values(COMMON_COUNTRIES).map((country) => [country.code, country]),
);

const countryOf = (code: string) => {
  const country = NAMES.get(code);

  if (!country) throw new Error(`No country ${code} in common-countries.ts`);

  return country;
};

/**
 * 1956: two songs a country, the votes never published. The second song is
 * an entry of its own under its country's flag ("Switzerland 2"), which
 * doesn't vote; the points are ours, and the block is `partial`.
 */
const SECOND_SONG = /-2$/;
const WINNER_1956 = '1956-CH-2';
const ODDS_1956 = { winner: 75, others: 45 };
/** Next to the countries' own SUI, NED … on phones (`shortCodes.ts`). */
const SHORT_CODES_1956: Record<string, string> = {
  BE: 'BE2',
  CH: 'SU2',
  DE: 'GE2',
  FR: 'FR2',
  IT: 'IT2',
  LU: 'LU2',
  NL: 'NE2',
};

const build1956 = () => {
  const edition: Edition = JSON.parse(
    readFileSync(path.join(data, 'editions', 'esc-1956.json'), 'utf8'),
  );
  const codeOf = ({ id, code }: Edition['entries'][number]) =>
    SECOND_SONG.test(id) ? `custom-ce-1956-${code.toLowerCase()}` : code;
  const byId = new Map(edition.entries.map((e) => [e.id, e]));
  const runningOrder = [...edition.rounds[0].results]
    .sort((a, b) => a.running - b.running)
    .map((result) => codeOf(byId.get(result.id)!));
  const voters = runningOrder.filter((code) => NAMES.has(code));

  return {
    realSetup: {
      partial: true,
      stages: [
        {
          id: 'GF',
          votingMode: StageVotingMode.JURY_ONLY,
          points: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
          animateTop: true,
          runningOrder,
          voters,
        },
      ],
    },
    countries: edition.entries
      .map((entry) => {
        const { name, category } = countryOf(entry.code);
        const second = SECOND_SONG.test(entry.id);
        const odds =
          entry.id === WINNER_1956 ? ODDS_1956.winner : ODDS_1956.others;

        return {
          name: second ? `${name} 2` : name,
          code: codeOf(entry),
          artist: entry.artist,
          song: entry.song,
          category: second ? 'Custom' : category,
          ...(second
            ? {
                flag: `/flags/${entry.code.toLowerCase()}.svg`,
                shortCode: SHORT_CODES_1956[entry.code],
              }
            : { spokespersonOrder: voters.indexOf(entry.code) }),
          isAutoQualified: true,
          isQualified: true,
          juryOdds: odds,
          televoteOdds: odds,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'en')),
  };
};

const isBetween = (year: number, from: number, to: number) =>
  year >= from && year <= to;

/** A year's average ballot, best first: 1971–73 marked every song. */
const averageBallot = (ballots: Record<string, Record<string, number>>) => {
  const sorted = Object.values(ballots).map((ballot) =>
    Object.values(ballot).sort((a, b) => b - a),
  );
  const marks = Math.min(...sorted.map((ballot) => ballot.length));

  return Array.from({ length: marks }, (_, i) =>
    Math.round(
      sorted.reduce((sum, ballot) => sum + ballot[i], 0) / sorted.length,
    ),
  );
};

type StageVoting = {
  votingMode: StageVotingMode;
  televoteByBallot?: true;
  points?: number[];
  severalToOne?: true;
  animateTop?: true;
};

/** How the show was voted, as the lineup's block says it. */
const votingOf = (
  series: Series,
  year: number,
  ballots: Record<string, Record<string, number>>,
): StageVoting => {
  if (series === 'jesc') {
    return year < 2008
      ? { votingMode: StageVotingMode.COMBINED, televoteByBallot: true }
      : { votingMode: StageVotingMode.COMBINED };
  }
  if (year >= 1997) {
    return {
      votingMode: StageVotingMode.COMBINED,
      televoteByBallot: true,
    };
  }

  const juries = { votingMode: StageVotingMode.JURY_ONLY };

  if (year === 1962) return { ...juries, points: [3, 2, 1], animateTop: true };
  if (year === 1963) {
    return { ...juries, points: [5, 4, 3, 2, 1], animateTop: true };
  }
  if (isBetween(year, 1964, 1966)) {
    return { ...juries, points: [5, 3, 1], animateTop: true };
  }
  if (isBetween(year, 1971, 1973)) {
    return { ...juries, points: averageBallot(ballots) };
  }
  if (year <= 1974) {
    // Ten jurors, a point each.
    return { ...juries, points: Array(10).fill(1), severalToOne: true };
  }

  return juries;
};

const callingOrder = (
  { order, kidsJury }: OlderEditionVoting,
  runningOrder: string[],
) => {
  if (Array.isArray(order)) return order;
  const countries =
    order === 'running' ? runningOrder : [...runningOrder].reverse();

  return kidsJury ? [KIDS_JURY, ...countries] : countries;
};

const buildLineup = (series: Series, year: number) => {
  const file = path.join(data, 'editions', `${series}-${year}.json`);
  const edition: Edition = JSON.parse(readFileSync(file, 'utf8'));
  const known = OLDER_EDITIONS_VOTING[series][year];
  const [round] = edition.rounds;
  const codeOf = new Map(edition.entries.map((e) => [e.id, e.code]));
  const results = [...round.results].sort((a, b) => a.running - b.running);
  const runningOrder = results.map((result) => codeOf.get(result.id)!);
  const ballots = round.ballots?.total ?? {};
  const voters = callingOrder(known, runningOrder);
  const callers = voters.filter((code) => code !== KIDS_JURY);

  // Everyone who sang voted, once; the results know who else did.
  const expected = new Set([
    ...runningOrder,
    ...Object.keys(ballots),
    ...callers,
  ]);

  if (
    new Set(voters).size !== voters.length ||
    callers.length !== expected.size ||
    (known.jury ?? []).some((code) => !callers.includes(code))
  ) {
    throw new Error(`${series} ${year}: the calling order doesn't fit`);
  }

  const voting = votingOf(series, year, ballots);
  const stage = {
    id: 'GF',
    ...voting,
    ...(known.jury
      ? {
          voterChannels: Object.fromEntries(
            known.jury.map((code) => [code, 'jury']),
          ),
        }
      : {}),
    runningOrder,
    voters,
  };
  const start = series === 'jesc' && year >= 2005 ? JUNIOR_START : 0;
  const points = Object.fromEntries(
    results.map((r) => [codeOf.get(r.id)!, r.points - start]),
  );
  const odds = fitOdds({
    seed: `${series}-${year}`,
    points,
    voters,
    votingMode: stage.votingMode,
    ballot: stage.points ?? CLASSIC,
    severalToOne: !!stage.severalToOne,
    voterChannels: {
      ...(stage.televoteByBallot
        ? Object.fromEntries(voters.map((code) => [code, 'televote' as const]))
        : {}),
      ...Object.fromEntries(
        (known.jury ?? []).map((code) => [code, 'jury' as const]),
      ),
    },
  });
  const extraVoters = callers.filter((code) => !runningOrder.includes(code));

  return {
    realSetup: {
      ...(known.kidsJury
        ? { jurors: [{ code: KIDS_JURY, name: 'Kids Jury' }] }
        : {}),
      stages: [stage],
    },
    ...(extraVoters.length > 0
      ? {
          voters: extraVoters.map((code) => ({
            name: countryOf(code).name,
            code,
            spokespersonOrder: callers.indexOf(code),
          })),
        }
      : {}),
    countries: edition.entries
      .map(({ code, artist, song }) => ({
        name: countryOf(code).name,
        code,
        artist,
        song,
        category: countryOf(code).category,
        isAutoQualified: true,
        isQualified: true,
        juryOdds: odds[code],
        televoteOdds: odds[code],
        spokespersonOrder: callers.indexOf(code),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'en')),
  };
};

const write = (
  name: string,
  lineup: { countries: readonly unknown[]; realSetup: unknown },
) => {
  writeFileSync(
    path.join(data, 'countries', name),
    `${JSON.stringify(lineup, null, 2)}\n`,
  );
  console.log(`${name}: ${lineup.countries.length} entries`);
};

const only = process.argv.slice(2);

if (only.length === 0 || only.includes('esc-1956')) {
  write('countries-1956.json', build1956());
}

(Object.keys(OLDER_EDITIONS_VOTING) as Series[]).forEach((series) => {
  Object.keys(OLDER_EDITIONS_VOTING[series]).forEach((year) => {
    if (only.length > 0 && !only.includes(`${series}-${year}`)) return;

    const name = `${series === 'jesc' ? 'junior-' : ''}countries-${year}.json`;

    write(name, buildLineup(series, Number(year)));
  });
});
