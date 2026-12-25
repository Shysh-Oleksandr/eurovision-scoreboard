/*
 * The shape of combined finals (docs/combined-voting.md §7): simulated with
 * each method against the real 2009–2015 finals, measured by the same
 * scale-invariant metrics as the engine's calibration (`shapeMetrics.ts`).
 *
 * For every edition it simulates the real final (its finalists, every
 * country of the edition voting, the lineup's odds) many times under points
 * added and under ranks added, at the default knobs, and compares each with
 * the real final of its era: 2009–2012 (points added) and 2013–2015 (ranks
 * added). It only reports: the engine isn't retuned from it.
 *
 * Run: TS_NODE_TRANSPILE_ONLY=1 npx ts-node -r tsconfig-paths/register \
 *        -P tsconfig.scripts.json scripts/combinedShapeCheck.ts [runs per year]
 */

import * as fs from 'fs';
import * as path from 'path';

import {
  BaseCountry,
  CombineBy,
  StageVotingMode,
  VotingCountry,
} from '../src/models';
import { CountryOdds } from '../src/state/countriesStore';
import { PointsItem } from '../src/state/generalStore';
import {
  DEFAULT_DIASPORA_SETTINGS,
  resolveDiaspora,
} from '../src/state/scoreboard/diaspora';
import { Vote } from '../src/state/scoreboard/types';
import { predefineStageVotes } from '../src/state/scoreboard/votesPredefinition';

import { computeMetrics, Metrics, mean } from './shapeMetrics';

const pointsSystem: PointsItem[] = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map(
  (value, id) => ({ value, id, showDouzePoints: value === 12 }),
);

const ERAS: { combineBy: CombineBy; years: number[] }[] = [
  { combineBy: 'points', years: [2009, 2010, 2011, 2012] },
  { combineBy: 'ranks', years: [2013, 2014, 2015] },
];

const root = path.join(__dirname, '..');

const readJson = <T>(...parts: string[]): T =>
  JSON.parse(fs.readFileSync(path.join(root, ...parts), 'utf-8')) as T;

type HistoryFile = {
  rounds: { stage: string; entries: { code: string; points: number }[] }[];
};

/** The real final's points, best first. */
const realFinal = (year: number): number[] =>
  readJson<HistoryFile>('public', 'data', 'history', `esc-${year}.json`)
    .rounds.find((round) => round.stage === 'GF')!
    .entries.map((entry) => entry.points)
    .sort((a, b) => b - a);

/** The edition's final as the engine draws it: finalists, voters, odds. */
const editionFinal = (year: number) => {
  // A lineup file is the countries, or an object holding them.
  const file = readJson<BaseCountry[] | { countries: BaseCountry[] }>(
    'public',
    'data',
    'countries',
    `countries-${year}.json`,
  );
  const countries = Array.isArray(file) ? file : file.countries;
  const finalists = countries.filter(
    (country) => country.isQualified || country.isAutoQualified,
  );
  const voters: VotingCountry[] = countries.map(({ code, name, flag }) => ({
    code,
    name,
    flag,
  }));
  const odds: CountryOdds = {};

  countries.forEach((country) => {
    odds[country.code] = {
      juryOdds: country.juryOdds ?? 50,
      televoteOdds: country.televoteOdds ?? 50,
    };
  });

  return { finalists, voters, odds };
};

const totals = (ballots: Record<string, Vote[]>, codes: string[]): number[] => {
  const byCode = new Map(codes.map((code) => [code, 0]));

  Object.values(ballots).forEach((ballot) =>
    ballot.forEach((vote) => {
      if (byCode.has(vote.countryCode)) {
        byCode.set(
          vote.countryCode,
          byCode.get(vote.countryCode)! + vote.points,
        );
      }
    }),
  );

  return [...byCode.values()];
};

const ROWS: [string, (m: Metrics) => number][] = [
  ['winner share', (m) => m.winnerShare],
  ['winner margin', (m) => m.winnerMargin],
  ['top-3 share', (m) => m.top3Share],
  ['top-10 share', (m) => m.top10Share],
  ['# zeros', (m) => m.zeroCount],
  ['# near-nul (<5%)', (m) => m.sub5Count],
  ['max/median', (m) => m.maxToMedian],
  ['Gini', (m) => m.gini],
  ['effective #', (m) => m.effectiveN],
  ['curve @25%', (m) => m.curve[5]],
  ['curve @50%', (m) => m.curve[10]],
  ['curve @75%', (m) => m.curve[15]],
];

const main = () => {
  const runs = Number(process.argv[2] ?? 200);
  const diaspora = resolveDiaspora(DEFAULT_DIASPORA_SETTINGS);
  const f2 = (x: number) => x.toFixed(2);

  console.log(
    `Combined finals: ${runs} simulated finals per edition, default knobs (randomness 50, spread 50), default diaspora.\n`,
  );

  ERAS.forEach(({ combineBy, years }) => {
    const real = years.map((year) => computeMetrics(realFinal(year)));
    const simulated: Record<CombineBy, Metrics[]> = { points: [], ranks: [] };

    years.forEach((year) => {
      const { finalists, voters, odds } = editionFinal(year);
      const codes = finalists.map((country) => country.code);

      (['points', 'ranks'] as const).forEach((method) => {
        for (let run = 0; run < runs; run += 1) {
          const votes = predefineStageVotes(
            finalists,
            voters,
            StageVotingMode.COMBINED,
            odds,
            50,
            50,
            pointsSystem,
            pointsSystem,
            false,
            diaspora,
            undefined,
            method,
          );

          simulated[method].push(
            computeMetrics(totals(votes.combined!, codes)),
          );
        }
      });
    });

    console.log(
      `### Real ${years[0]}–${years[years.length - 1]} finals (${
        combineBy === 'points' ? 'points added' : 'ranks added'
      })`,
    );
    console.log(
      `| metric | real | sim, points added | sim, ranks added |\n| --- | --- | --- | --- |`,
    );
    ROWS.forEach(([label, of]) => {
      console.log(
        `| ${label} | ${f2(mean(real.map(of)))} | ${f2(
          mean(simulated.points.map(of)),
        )} | ${f2(mean(simulated.ranks.map(of)))} |`,
      );
    });
    console.log('');
  });
};

main();
