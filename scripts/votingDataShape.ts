/*
 * Calibrates the Voting data jurors (src/state/scoreboard/votingData.ts,
 * docs/voting-data.md) against real juror rankings.
 *
 * Real: MIRoVision's jurors.csv (github.com/amsterdam-music-lab/mirovision,
 * MIT): every juror's rank for every song, Eurovision finals 2016-2022. The
 * CSV is a development input and is not committed: pass its path.
 *
 * Simulated: the engine draws 2026 grand finals (default randomness and
 * spread), then the jurors are worked out the way the tab does it, at each
 * agreement (lambda) in the sweep.
 *
 * Both sides report, per final and five jurors:
 *   - spearman: the mean Spearman correlation between two jurors of a country;
 *   - top=12:   how often a juror's first place is the jury's 12;
 *   - 12>10th:  how often a juror ranks the jury's 12 outside their top ten;
 *   - swaps / fallbacks: the repair's work (simulated only);
 *   - tail rho: how closely a jury's places 11+ follow the stage's jury points
 *     (the tail lean's target).
 *
 * The scoreboard modules import `@/` paths, which ts-node doesn't resolve, so
 * bundle it first (the bundle must sit in scripts/ to find public/data):
 *
 *   node_modules/.bin/esbuild scripts/votingDataShape.ts --bundle --platform=node \
 *     --alias:@=./src --outfile=scripts/.voting-data-shape.js
 *   node scripts/.voting-data-shape.js <jurors.csv> [runs]; rm scripts/.voting-data-shape.js
 */

import * as fs from 'fs';
import * as path from 'path';

import { BaseCountry, StageVotingMode, VotingCountry } from '../src/models';
import { CountryOdds } from '../src/state/countriesStore';
import { PointsItem } from '../src/state/generalStore';
import { predefineStageVotes } from '../src/state/scoreboard/votesPredefinition';
import {
  channelPoints,
  combineJurors,
  drawJurors,
  drawTail,
  rankedSongs,
} from '../src/state/scoreboard/votingData';

const JURORS = 5;
const SWEEP = [1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const TAIL_SWEEP = [0.25, 0.35, 0.5, 0.75, 1, 1.5, 2];
const TOP10 = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];

/**
 * How closely a ranking's places below its top ten follow the stage: the
 * Spearman correlation between them and the same songs by stage points.
 */
const tailRho = (
  ranking: readonly string[],
  points: ReadonlyMap<string, number>,
) => {
  const tail = ranking.slice(10);

  if (tail.length < 5) return NaN;
  const byStage = [...tail].sort(
    (a, b) => (points.get(b) ?? 0) - (points.get(a) ?? 0),
  );

  return spearman(tail, byStage);
};

const pointsSystem: PointsItem[] = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map(
  (value, id) => ({ value, showDouzePoints: value === 12, id }),
);

type Shape = {
  spearman: number;
  topIs12: number;
  twelveOut: number;
  swaps?: number;
  fallbacks?: number;
  juries: number;
};

const mean = (xs: number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;

/** Spearman's rho between two rankings of the same songs (best first). */
const spearman = (a: readonly string[], b: readonly string[]) => {
  const n = a.length;
  const place = new Map(b.map((code, i) => [code, i]));
  const d2 = a.reduce((sum, code, i) => sum + (i - place.get(code)!) ** 2, 0);

  return 1 - (6 * d2) / (n * (n * n - 1));
};

/** The three shape numbers for one jury: its jurors and its 12. */
const juryShape = (jurors: string[][], twelve: string) => {
  const rhos: number[] = [];

  for (let i = 0; i < jurors.length; i += 1) {
    for (let j = i + 1; j < jurors.length; j += 1) {
      rhos.push(spearman(jurors[i], jurors[j]));
    }
  }

  return {
    rho: mean(rhos),
    top: mean(jurors.map((juror) => (juror[0] === twelve ? 1 : 0))),
    out: mean(jurors.map((juror) => (juror.indexOf(twelve) >= 10 ? 1 : 0))),
  };
};

// ---------------------------------------------------------------------------
// Real juries
// ---------------------------------------------------------------------------

let realTail = NaN;

const realShape = (csvPath: string): Shape => {
  const lines = fs.readFileSync(csvPath, 'utf-8').trim().split('\n');
  const [header, ...rows] = lines;
  const cols = header.split(',');
  const at = (name: string) => cols.indexOf(name);
  const letters = ['A', 'B', 'C', 'D', 'E'];
  const groups = new Map<
    string,
    { year: number; ranks: Map<string, number[]> }
  >();

  for (const line of rows) {
    const cells = line.split(',');

    if (cells[at('round')] !== 'final') continue;
    const key = `${cells[at('year')]}:${cells[at('from_country')]}`;
    const group = groups.get(key) ?? {
      year: Number(cells[at('year')]),
      ranks: new Map(),
    };

    group.ranks.set(
      cells[at('to_country')],
      letters.map((letter) => Number(cells[at(letter)])),
    );
    groups.set(key, group);
  }

  const shapes: ReturnType<typeof juryShape>[] = [];
  const rankings = new Map<number, string[][]>();

  groups.forEach(({ year, ranks }) => {
    const songs = [...ranks.keys()];
    const n = songs.length;
    const jurors = letters
      .map((_, j) =>
        [...songs].sort((a, b) => ranks.get(a)![j] - ranks.get(b)![j]),
      )
      // A juror whose ranks aren't 1..n (dismissed, missing) is left out.
      .filter((juror, j) =>
        juror.every((code, i) => ranks.get(code)![j] === i + 1),
      );

    if (jurors.length < 3 || n < 15) return;

    // The jury's 12 by that year's rule: rank sums until 2017, the
    // exponential weights from 2018.
    const twelve =
      year >= 2018
        ? combineJurors(jurors, songs)[0]
        : [...songs].sort(
            (a, b) =>
              jurors.reduce((s, juror) => s + juror.indexOf(a), 0) -
              jurors.reduce((s, juror) => s + juror.indexOf(b), 0),
          )[0];

    shapes.push(juryShape(jurors, twelve));
    if (jurors.length === 5) {
      const ranking = combineJurors(jurors, songs);

      rankings.set(year, [...(rankings.get(year) ?? []), ranking]);
    }
  });

  // Each final's jury points from those rankings, then each jury's tail
  // against them.
  const tails: number[] = [];

  rankings.forEach((list) => {
    const points = new Map<string, number>();

    list.forEach((ranking) =>
      ranking
        .slice(0, 10)
        .forEach((code, i) =>
          points.set(code, (points.get(code) ?? 0) + TOP10[i]),
        ),
    );
    list.forEach((ranking) => tails.push(tailRho(ranking, points)));
  });
  realTail = mean(tails.filter((x) => !Number.isNaN(x)));

  return {
    spearman: mean(shapes.map((s) => s.rho)),
    topIs12: mean(shapes.map((s) => s.top)),
    twelveOut: mean(shapes.map((s) => s.out)),
    juries: shapes.length,
  };
};

// ---------------------------------------------------------------------------
// Simulated juries
// ---------------------------------------------------------------------------

const loadYear = (year: number) => {
  const file: { countries: BaseCountry[] } = JSON.parse(
    fs.readFileSync(
      path.join(
        __dirname,
        '..',
        'public',
        'data',
        'countries',
        `countries-${year}.json`,
      ),
      'utf-8',
    ),
  );
  const finalists = file.countries.filter((c) => c.isQualified);
  const votingCountries: VotingCountry[] = file.countries.map((c) => ({
    code: c.code,
    name: c.name,
    flag: c.flag,
  }));
  const odds: CountryOdds = {};

  for (const c of file.countries) {
    odds[c.code] = {
      juryOdds: c.juryOdds ?? 50,
      televoteOdds: c.televoteOdds ?? 50,
    };
  }

  return { finalists, votingCountries, odds };
};

const simulatedTails = (runs: number): Map<number, number> => {
  const { finalists, votingCountries, odds } = loadYear(2026);
  const entries = finalists.map((c) => c.code);
  const out = new Map<number, number[]>();

  for (let run = 0; run < runs; run += 1) {
    const votes = predefineStageVotes(
      finalists,
      votingCountries,
      StageVotingMode.JURY_AND_TELEVOTE,
      odds,
      50,
      50,
      pointsSystem,
      pointsSystem,
    );
    const stagePoints = channelPoints(votes.jury);

    Object.entries(votes.jury ?? {}).forEach(([voter, ballot]) => {
      const candidates = entries.filter((code) => code !== voter);
      const ranked = rankedSongs(ballot, voter);

      TAIL_SWEEP.forEach((lean) => {
        const ranking = [
          ...ranked,
          ...drawTail({
            candidates,
            ranked,
            points: stagePoints,
            key: `shape:${run}:${voter}:tail`,
            lean,
          }),
        ];

        out.set(lean, [
          ...(out.get(lean) ?? []),
          tailRho(ranking, stagePoints),
        ]);
      });
    });
  }

  return new Map(
    [...out].map(([lean, rhos]) => [
      lean,
      mean(rhos.filter((x) => !Number.isNaN(x))),
    ]),
  );
};

const simulatedShapes = (runs: number): Map<number, Shape> => {
  const { finalists, votingCountries, odds } = loadYear(2026);
  const entries = finalists.map((c) => c.code);
  const byLambda = new Map<
    number,
    { shapes: ReturnType<typeof juryShape>[]; swaps: number[]; fb: number[] }
  >();

  SWEEP.forEach((lambda) =>
    byLambda.set(lambda, { shapes: [], swaps: [], fb: [] }),
  );

  for (let run = 0; run < runs; run += 1) {
    const votes = predefineStageVotes(
      finalists,
      votingCountries,
      StageVotingMode.JURY_AND_TELEVOTE,
      odds,
      50,
      50,
      pointsSystem,
      pointsSystem,
    );
    const stagePoints = channelPoints(votes.jury);

    Object.entries(votes.jury ?? {}).forEach(([voter, ballot]) => {
      const candidates = entries.filter((code) => code !== voter);
      const ranked = rankedSongs(ballot, voter);
      const order = [
        ...ranked,
        ...drawTail({
          candidates,
          ranked,
          points: stagePoints,
          key: `shape:${run}:${voter}:tail`,
        }),
      ];

      SWEEP.forEach((lambda) => {
        const draw = drawJurors({
          order,
          target: ranked,
          size: JURORS,
          key: `shape:${run}:${voter}:jurors`,
          agreement: lambda,
        });
        const bucket = byLambda.get(lambda)!;

        bucket.shapes.push(juryShape(draw.jurors, ranked[0]));
        bucket.swaps.push(draw.swaps);
        bucket.fb.push(draw.fallbacks > 0 ? 1 : 0);
      });
    });
  }

  const out = new Map<number, Shape>();

  byLambda.forEach(({ shapes, swaps, fb }, lambda) =>
    out.set(lambda, {
      spearman: mean(shapes.map((s) => s.rho)),
      topIs12: mean(shapes.map((s) => s.top)),
      twelveOut: mean(shapes.map((s) => s.out)),
      swaps: mean(swaps),
      fallbacks: mean(fb),
      juries: shapes.length,
    }),
  );

  return out;
};

// ---------------------------------------------------------------------------

const main = () => {
  const [, , csvPath, runsArg] = process.argv;
  const runs = Number(runsArg ?? 40);

  if (!csvPath || !fs.existsSync(csvPath)) {
    console.error(
      'Usage: scripts/votingDataShape.ts <mirovision jurors.csv> [runs]',
    );
    process.exit(1);
  }

  const real = realShape(csvPath);
  const sim = simulatedShapes(runs);
  const f = (x: number | undefined, digits = 3) =>
    x === undefined ? '' : x.toFixed(digits);
  const row = (label: string, s: Shape) =>
    `${label.padEnd(14)}${f(s.spearman).padStart(10)}${f(s.topIs12).padStart(
      10,
    )}${f(s.twelveOut).padStart(10)}${f(s.swaps, 1).padStart(9)}${f(
      s.fallbacks,
    ).padStart(11)}${String(s.juries).padStart(9)}`;

  console.log(
    `${''.padEnd(14)}${'spearman'.padStart(10)}${'top=12'.padStart(
      10,
    )}${'12>10th'.padStart(10)}${'swaps'.padStart(9)}${'fallbacks'.padStart(
      11,
    )}${'juries'.padStart(9)}`,
  );
  console.log(row('real 2016-22', real));

  let best = { lambda: NaN, error: Infinity };

  sim.forEach((s, lambda) => {
    console.log(row(`lambda ${lambda}`, s));
    const error =
      Math.abs(s.spearman - real.spearman) / real.spearman +
      Math.abs(s.topIs12 - real.topIs12) / real.topIs12 +
      Math.abs(s.twelveOut - real.twelveOut) / Math.max(real.twelveOut, 0.02);

    if (error < best.error) best = { lambda, error };
  });

  console.log(`\nclosest: lambda ${best.lambda}`);

  console.log(`\ntail rho (places 11+ against the stage's points)`);
  console.log(`real 2016-22  ${f(realTail)}`);
  simulatedTails(runs).forEach((rho, lean) =>
    console.log(`lean ${String(lean).padEnd(8)}${f(rho)}`),
  );
};

main();
