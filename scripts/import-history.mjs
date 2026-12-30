#!/usr/bin/env node
/**
 * Writes the real results of every Eurovision edition the app has a lineup
 * for (public/data/countries/countries-<year>.json) into
 * public/data/history/esc-<year>.json, from the Unofficial Eurovision Song
 * Contest Dataset (https://github.com/EurovisionAPI/dataset, no licence
 * file; credited on the About page). It reads
 * data/senior/<year>/rounds/*.json and the contestants' codes, and takes only
 * the results: running order, places, points and every country's ballots.
 * No people (docs/entry-songs.md §1 explains why they stay out).
 *
 * Junior Eurovision is left out: the dataset has its totals but no ballots.
 * An edition the dataset hasn't reached (no results yet) gets no file.
 *
 * The format and the rules behind each round's voting mode are in
 * docs/edition-history.md; src/data/history/editionHistory.test.ts checks the
 * files against the lineups and the app's ranking.
 *
 * Run: yarn import:history <the dataset's data folder>
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lineupDir = path.join(root, 'public', 'data', 'countries');
const historyDir = path.join(root, 'public', 'data', 'history');
const [, , datasetDir] = process.argv;

if (!datasetDir || !existsSync(path.join(datasetDir, 'senior'))) {
  console.error(
    'Usage: yarn import:history <dataset>/data (the folder with senior/ and junior/)',
  );
  process.exit(1);
}

/** The dataset's codes that differ from the app's. */
const CODES = { WLD: 'WW' };
const toCode = (code) => CODES[code] ?? code;

/** The dataset's round files, in show order, and the app's stage ids. */
const ROUNDS = [
  ['semifinal', 'SF1'],
  ['semifinal1', 'SF1'],
  ['semifinal2', 'SF2'],
  ['final', 'GF'],
];

/** Every ballot since 1975: 12, 10, 8 … 1, each to a different entry. */
const BALLOT_POINTS = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];

/**
 * How a round was decided, as the app's StageVotingMode. The dataset splits
 * the jury and the televote only where both were shown (2016 on); before
 * that, and in the 2023–2025 semi-finals, it has one ballot per country.
 */
const votingModeFor = (year, stageId, isSplit) => {
  if (isSplit) return 'JURY_AND_TELEVOTE';
  // Televote only (a back-up jury where a country's televote failed). The
  // 2008 and 2009 semi-finals' last qualifier was a jury pick, not on these
  // ballots.
  if (year >= 2004 && year <= 2008) return 'TELEVOTE_ONLY';
  if (year === 2009 && stageId !== 'GF') return 'TELEVOTE_ONLY';
  // One ballot per country, half jury and half televote.
  if (year >= 2009 && year <= 2015) return 'COMBINED';
  if (year >= 2023 && stageId !== 'GF') return 'TELEVOTE_ONLY';

  throw new Error(
    `${year} ${stageId}: no jury/televote split in the dataset and no known voting mode. Add the era to votingModeFor.`,
  );
};

/** The channels of StageVotes, and the dataset's score names for them. */
const channelsFor = (votingMode) => {
  if (votingMode === 'JURY_AND_TELEVOTE') {
    return [
      ['jury', 'jury'],
      ['televote', 'public'],
    ];
  }
  if (votingMode === 'COMBINED') return [['combined', 'total']];

  return [['televote', 'total']];
};

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

const readCodesById = (yearDir) => {
  const dir = path.join(yearDir, 'contestants');
  const codes = new Map();

  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name, 'contestant.json');

    if (!existsSync(file)) continue;
    const { id, country } = readJson(file);

    codes.set(id, toCode(country));
  }

  return codes;
};

const fail = (message) => {
  throw new Error(message);
};

/**
 * Turns the dataset's per-entry votes ({ voter: points } on each entry) into
 * per-voter ballots ({ voter: { entry: points } }), 12 first, and checks each
 * is a full 12-point ballot.
 */
const buildBallots = (where, performances, codesById, scoreName) => {
  const ballots = {};

  for (const performance of performances) {
    const entry = codesById.get(performance.contestantId);
    const score = performance.scores.find((s) => s.name === scoreName);

    if (!score?.votes) fail(`${where}: ${entry} has no ${scoreName} votes`);

    for (const [voter, points] of Object.entries(score.votes)) {
      if (points === 0) continue;
      (ballots[toCode(voter)] ??= {})[entry] = points;
    }
  }

  const sorted = {};

  for (const voter of Object.keys(ballots).sort()) {
    const ballot = Object.entries(ballots[voter]).sort((a, b) => b[1] - a[1]);
    const points = ballot.map(([, value]) => value);

    if (points.join() !== BALLOT_POINTS.join()) {
      fail(`${where}: ${voter}'s ${scoreName} ballot is ${points.join(' ')}`);
    }
    if (ballot.some(([entry]) => entry === voter)) {
      fail(`${where}: ${voter} voted for itself`);
    }
    sorted[voter] = Object.fromEntries(ballot);
  }

  return sorted;
};

const sumFor = (ballots, code) =>
  Object.values(ballots).reduce((sum, ballot) => sum + (ballot[code] ?? 0), 0);

const buildRound = (year, file, stageId, codesById) => {
  const round = readJson(file);
  const where = `${year} ${stageId}`;
  const performances = round.performances ?? [];
  const isSplit = performances.some((p) =>
    p.scores?.some((s) => s.name === 'jury'),
  );
  const votingMode = votingModeFor(year, stageId, isSplit);
  const ballots = {};

  for (const [channel, scoreName] of channelsFor(votingMode)) {
    ballots[channel] = buildBallots(where, performances, codesById, scoreName);
  }

  const entries = performances
    .map((performance) => {
      const code = codesById.get(performance.contestantId);
      const points = (name) =>
        performance.scores.find((s) => s.name === name)?.points;
      const entry = {
        code,
        running: performance.running,
        place: performance.place,
        points: points('total'),
      };

      if (isSplit) {
        entry.jury = points('jury');
        entry.televote = points('public');
      }

      return entry;
    })
    .sort((a, b) => a.running - b.running);

  entries.forEach((entry, index) => {
    // Slots can have gaps: the Netherlands' 5th in the 2024 final stayed
    // empty after the disqualification.
    if (entry.running <= (entries[index - 1]?.running ?? 0)) {
      fail(`${where}: ${entry.code} shares running slot ${entry.running}`);
    }

    const onBallots = Object.values(ballots).reduce(
      (sum, channel) => sum + sumFor(channel, entry.code),
      0,
    );

    if (onBallots !== entry.points) {
      fail(`${where}: ${entry.code} has ${entry.points}, ballots ${onBallots}`);
    }
  });

  return {
    stage: stageId,
    date: round.date,
    votingMode,
    disqualified: (round.disqualifieds ?? []).map((id) => codesById.get(id)),
    entries,
    ballots,
  };
};

/** Semi-finalists who reached the final (or were disqualified before it). */
const markQualifiers = (rounds) => {
  const final = rounds.find((round) => round.stage === 'GF');
  const finalists = new Set(final.entries.map((entry) => entry.code));

  rounds.forEach((round) => {
    if (round.stage === 'GF') return;
    const disqualified = new Set(round.disqualified);

    round.entries.forEach((entry) => {
      entry.qualified =
        finalists.has(entry.code) || disqualified.has(entry.code);
    });
  });
};

/**
 * One entry or ballot per line: readable, and a rerun's diff shows what
 * changed.
 */
const format = (history) => {
  const line = (value) => JSON.stringify(value);
  const rounds = history.rounds.map((round) => {
    const head = Object.entries(round)
      .filter(([key]) => key !== 'entries' && key !== 'ballots')
      .map(([key, value]) => `      ${line(key)}: ${line(value)},`);
    const entries = round.entries.map((entry) => `        ${line(entry)}`);
    const channels = Object.entries(round.ballots).map(
      ([channel, byVoter]) =>
        `        ${line(channel)}: {\n${Object.entries(byVoter)
          .map(([voter, ballot]) => `          ${line(voter)}: ${line(ballot)}`)
          .join(',\n')}\n        }`,
    );

    return [
      '    {',
      ...head,
      `      "entries": [\n${entries.join(',\n')}\n      ],`,
      `      "ballots": {\n${channels.join(',\n')}\n      }`,
      '    }',
    ].join('\n');
  });

  return [
    '{',
    `  "series": ${line(history.series)},`,
    `  "year": ${line(history.year)},`,
    `  "rounds": [\n${rounds.join(',\n')}\n  ]`,
    '}',
    '',
  ].join('\n');
};

mkdirSync(historyDir, { recursive: true });

let changedFiles = 0;

for (const name of readdirSync(lineupDir).sort()) {
  const match = /^countries-(\d{4})\.json$/.exec(name);

  if (!match) continue;
  const year = Number(match[1]);

  // The lineups before 2004 have no results file yet: their replays need
  // rules of their own (.scratch/older-editions/spec.md §1, "Later").
  if (year < 2004) continue;

  const yearDir = path.join(datasetDir, 'senior', String(year));
  const roundFiles = ROUNDS.map(([round, stageId]) => [
    path.join(yearDir, 'rounds', `${round}.json`),
    stageId,
  ]).filter(([file]) => existsSync(file));
  const hasResults = roundFiles.some(
    ([file]) => readJson(file).performances?.length,
  );

  if (!hasResults) {
    console.log(`${year}: no results in the dataset`);
    continue;
  }

  const codesById = readCodesById(yearDir);
  const rounds = roundFiles.map(([file, stageId]) =>
    buildRound(year, file, stageId, codesById),
  );

  markQualifiers(rounds);

  const out = path.join(historyDir, `esc-${year}.json`);
  const next = format({ series: 'esc', year, rounds });
  const before = existsSync(out) ? readFileSync(out, 'utf8') : null;

  if (next !== before) {
    writeFileSync(out, next);
    changedFiles += 1;
  }

  console.log(
    `${year}: ${rounds
      .map(
        (round) =>
          `${round.stage} ${round.entries.length} entries, ${round.votingMode}`,
      )
      .join('; ')}${next !== before ? ', updated' : ''}`,
  );
}

console.log(
  changedFiles
    ? `\n${changedFiles} files updated. Bump HISTORY_DATA_VERSION in src/data/history/editionHistory.ts.`
    : '\nNothing changed.',
);
