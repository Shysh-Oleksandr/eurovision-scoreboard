#!/usr/bin/env node
/**
 * Writes public/data/trivia/esc-trivia.json: every Eurovision entry since
 * 1956 with what Trivia asks about (docs/trivia.md), from the Unofficial
 * Eurovision Song Contest Dataset (https://github.com/EurovisionAPI/dataset,
 * no licence file; credited on the About page).
 *
 * Per edition: the host country, city, slogan, the final's date and the
 * rounds that ran. Per entry: country, artist and song, and in each round
 * its running slot, place and points; in the final also who gave it its top
 * marks (its 12s, or its best score when it got none). No other people:
 * presenters, writers, juries and spokespersons stay out
 * (docs/entry-songs.md §1).
 *
 * It checks while it writes and stops on the first failure: every entry's
 * points add up to its votes, places follow the points, every 1975+ ballot
 * is a full 12, 10, 8 … 1 ballot, no two entries share a running slot. A
 * dataset fix that breaks one of these needs a look before it ships.
 *
 * Then bump TRIVIA_DATA_VERSION in src/trivia/triviaData.ts.
 *
 * Run: yarn import:trivia <the dataset's data folder>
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
const outDir = path.join(root, 'public', 'data', 'trivia');
const outFile = path.join(outDir, 'esc-trivia.json');
const [, , datasetDir] = process.argv;

if (!datasetDir || !existsSync(path.join(datasetDir, 'senior'))) {
  console.error(
    'Usage: yarn import:trivia <dataset>/data (the folder with senior/ and junior/)',
  );
  process.exit(1);
}

/** The dataset's codes that differ from the app's. */
const CODES = { WLD: 'WW' };
const toCode = (code) => CODES[code] ?? code;

/** The dataset's round files and the app's stage ids. */
const ROUNDS = [
  ['semifinal', 'SF1'],
  ['semifinal1', 'SF1'],
  ['semifinal2', 'SF2'],
  ['final', 'GF'],
];

/** Every ballot since 1975: 12, 10, 8 … 1, each to a different entry. */
const BALLOT_POINTS = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];
const FULL_BALLOTS_FROM = 1975;

/** Known slips in the dataset's text, by year. */
const CITY_FIXES = { 2002: { Tallin: 'Tallinn' } };
const SLOGAN_FIXES = { 2014: { 'Join Us': '#JoinUs' } };

const TEXT_MAX = 100;
const INVISIBLE = new RegExp(
  '[\\u0000-\\u0008\\u000e-\\u001f\\u007f-\\u009f\\u00ad' +
    '\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u2064]',
  'g',
);

/** Same as `cleanEntryText` in src/data/countries/entrySongs.ts. */
const clean = (value) => {
  if (typeof value !== 'string') return '';
  const text = value
    .normalize('NFC')
    .replace(INVISIBLE, '')
    .replace(/\s+/g, ' ')
    .trim();

  return Array.from(text).slice(0, TEXT_MAX).join('').trim();
};

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

const fail = (message) => {
  throw new Error(message);
};

const readContestants = (yearDir) => {
  const dir = path.join(yearDir, 'contestants');
  const byId = new Map();

  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name, 'contestant.json');

    if (!existsSync(file)) continue;
    const contestant = readJson(file);

    byId.set(contestant.id, contestant);
  }

  return byId;
};

/** Voter → points for one score of a performance ("total", "jury", "public"). */
const votesOf = (performance, name) =>
  performance.scores?.find((score) => score.name === name)?.votes ?? null;

const pointsOf = (performance, name) =>
  performance.scores?.find((score) => score.name === name)?.points;

/**
 * Who gave the entry its highest score, by channel. The score is the best
 * across channels: a 12 from one jury beats a 10 from every televote.
 */
const topMarksOf = (performance, isSplit) => {
  const channels = isSplit
    ? [
        ['jury', votesOf(performance, 'jury')],
        ['televote', votesOf(performance, 'public')],
      ]
    : [['from', votesOf(performance, 'total')]];
  const best = Math.max(
    0,
    ...channels.flatMap(([, votes]) => Object.values(votes ?? {})),
  );

  if (!best) return undefined;

  const top = { points: best };

  for (const [channel, votes] of channels) {
    const givers = Object.entries(votes ?? {})
      .filter(([, points]) => points === best)
      .map(([voter]) => toCode(voter))
      .sort();

    if (givers.length) top[channel] = givers;
  }

  return top;
};

/** Checks one round and returns its results by contestant id. */
const readRound = (year, file, stage, contestants) => {
  const round = readJson(file);
  const where = `${year} ${stage}`;
  const performances = round.performances ?? [];

  if (!performances.length) return null;

  const isSplit = performances.some((p) => votesOf(p, 'jury'));
  const codeOf = (performance) => {
    const contestant = contestants.get(performance.contestantId);

    if (!contestant)
      fail(`${where}: no contestant ${performance.contestantId}`);

    return toCode(contestant.country);
  };

  // Running slots: unique (they can skip a number, the Netherlands' empty
  // 5th in the 2024 final).
  const slots = new Set();

  for (const performance of performances) {
    if (slots.has(performance.running)) {
      fail(`${where}: two entries in running slot ${performance.running}`);
    }
    slots.add(performance.running);
  }

  // Points add up to the votes, channel by channel.
  for (const performance of performances) {
    for (const name of isSplit ? ['jury', 'public'] : ['total']) {
      const votes = votesOf(performance, name);
      const points = pointsOf(performance, name);

      if (votes === null || points === undefined) continue;
      const sum = Object.values(votes).reduce(
        (total, value) => total + value,
        0,
      );

      if (sum !== points) {
        fail(
          `${where}: ${codeOf(
            performance,
          )} has ${points} ${name}, votes add to ${sum}`,
        );
      }
    }
    if (isSplit) {
      const total = pointsOf(performance, 'total');
      const parts =
        pointsOf(performance, 'jury') + pointsOf(performance, 'public');

      if (total !== parts) {
        fail(
          `${where}: ${codeOf(
            performance,
          )} has ${total}, jury + televote ${parts}`,
        );
      }
    }
  }

  // Since 1975 every country's ballot is 12, 10, 8 … 1 to ten entries.
  if (year >= FULL_BALLOTS_FROM) {
    for (const name of isSplit ? ['jury', 'public'] : ['total']) {
      const ballots = new Map();

      for (const performance of performances) {
        for (const [voter, points] of Object.entries(
          votesOf(performance, name) ?? {},
        )) {
          if (!points) continue;
          if (voter === codeOf(performance))
            fail(`${where}: ${voter} voted for itself`);
          (ballots.get(voter) ?? ballots.set(voter, []).get(voter)).push(
            points,
          );
        }
      }
      for (const [voter, points] of ballots) {
        const ballot = points.sort((a, b) => b - a).join(' ');

        if (ballot !== BALLOT_POINTS.join(' ')) {
          fail(`${where}: ${voter}'s ${name} ballot is ${ballot}`);
        }
      }
    }
  }

  // Places follow the points; entries level on points may share a place
  // (before 2008) or be split by the tie-break.
  const placed = performances
    .filter((p) => typeof p.place === 'number')
    .sort((a, b) => a.place - b.place);

  placed.forEach((performance, index) => {
    const previous = placed[index - 1];
    const points = pointsOf(performance, 'total');

    if (performance.place < 1 || performance.place > performances.length) {
      fail(`${where}: ${codeOf(performance)} placed ${performance.place}`);
    }
    if (
      previous &&
      points !== undefined &&
      pointsOf(previous, 'total') < points
    ) {
      fail(
        `${where}: ${codeOf(previous)} placed above ${codeOf(
          performance,
        )} with fewer points`,
      );
    }
  });

  const results = new Map();

  for (const performance of performances) {
    const result = { running: performance.running };
    const points = pointsOf(performance, 'total');

    if (typeof performance.place === 'number') result.place = performance.place;
    if (points !== undefined) result.points = points;
    if (isSplit) {
      result.jury = pointsOf(performance, 'jury');
      result.televote = pointsOf(performance, 'public');
    }
    if (stage === 'GF') {
      const top = topMarksOf(performance, isSplit);

      if (top) result.top = top;
    }
    results.set(performance.contestantId, result);
  }

  return {
    stage,
    date: round.date,
    slots: Math.max(...slots),
    disqualified: new Set(round.disqualifieds ?? []),
    results,
  };
};

const readYear = (year) => {
  const yearDir = path.join(datasetDir, 'senior', String(year));
  const contest = readJson(path.join(yearDir, 'contest.json'));
  const contestants = readContestants(yearDir);
  const rounds = ROUNDS.map(([name, stage]) => [
    path.join(yearDir, 'rounds', `${name}.json`),
    stage,
  ])
    .filter(([file]) => existsSync(file))
    .map(([file, stage]) => readRound(year, file, stage, contestants))
    .filter(Boolean);
  const final = rounds.find((round) => round.stage === 'GF');
  const city = clean(contest.city);
  const slogan = clean(contest.slogan);
  const edition = {
    year,
    host: toCode(contest.country),
    ...(contest.intendedCountry
      ? { onBehalfOf: toCode(contest.intendedCountry) }
      : {}),
    city: CITY_FIXES[year]?.[city] ?? city,
    ...(slogan ? { slogan: SLOGAN_FIXES[year]?.[slogan] ?? slogan } : {}),
  };

  if (final) {
    edition.date = final.date;
    edition.rounds = rounds.map(({ stage, date, slots }) => ({
      stage,
      date,
      slots,
    }));
  } else {
    edition.cancelled = true;
  }

  const disqualified = new Set(
    rounds.flatMap((round) => [...round.disqualified]),
  );
  const finalists = new Set(final ? final.results.keys() : []);
  // In 1956 every country sang twice: the second song (in running order)
  // gets "-2" on its id.
  const firstSlot = (contestant) =>
    final?.results.get(contestant.id)?.running ?? contestant.id;
  const songsSoFar = new Map();
  const idOf = new Map(
    [...contestants.values()]
      .sort((a, b) => firstSlot(a) - firstSlot(b))
      .map((contestant) => {
        const code = toCode(contestant.country);
        const nth = (songsSoFar.get(code) ?? 0) + 1;

        songsSoFar.set(code, nth);

        return [
          contestant.id,
          nth === 1 ? `${year}-${code}` : `${year}-${code}-${nth}`,
        ];
      }),
  );
  const entries = [...contestants.values()].map((contestant) => {
    const entry = {
      id: idOf.get(contestant.id),
      year,
      code: toCode(contestant.country),
      artist: clean(contestant.artist),
      song: clean(contestant.song),
    };

    if (!entry.artist || !entry.song) fail(`${entry.id}: no artist or song`);

    for (const round of rounds) {
      const result = round.results.get(contestant.id);

      if (!result) continue;
      if (round.stage === 'GF') {
        entry.final = result;
      } else {
        entry.semi = {
          stage: round.stage,
          ...result,
          qualified:
            finalists.has(contestant.id) || disqualified.has(contestant.id),
        };
      }
    }
    if (disqualified.has(contestant.id)) entry.disqualified = true;

    return entry;
  });

  const ids = new Set();

  for (const entry of entries) {
    if (ids.has(entry.id)) fail(`${entry.id}: two entries for one country`);
    ids.add(entry.id);
  }

  if (final) {
    const winners = entries.filter((entry) => entry.final?.place === 1);

    if (!winners.length) fail(`${year}: no winner`);
    if (winners.length > 1) {
      console.log(
        `  ${year}: ${winners.length} winners (${winners
          .map((e) => e.code)
          .join(', ')})`,
      );
    }
  }

  entries.sort((a, b) => a.id.localeCompare(b.id));

  return { edition, entries };
};

/** One edition or entry per line, so a rerun's diff shows what changed. */
const format = (years, entries) =>
  [
    '{',
    '  "series": "esc",',
    `  "years": [\n${years
      .map((y) => `    ${JSON.stringify(y)}`)
      .join(',\n')}\n  ],`,
    `  "entries": [\n${entries
      .map((e) => `    ${JSON.stringify(e)}`)
      .join(',\n')}\n  ]`,
    '}',
    '',
  ].join('\n');

const years = readdirSync(path.join(datasetDir, 'senior'))
  .filter((name) => /^\d{4}$/.test(name))
  .map(Number)
  .sort((a, b) => a - b);
const editions = [];
const entries = [];

for (const year of years) {
  const { edition, entries: yearEntries } = readYear(year);

  editions.push(edition);
  entries.push(...yearEntries);
}

mkdirSync(outDir, { recursive: true });

const next = format(editions, entries);
const before = existsSync(outFile) ? readFileSync(outFile, 'utf8') : null;

if (next !== before) writeFileSync(outFile, next);

console.log(
  `${editions.length} editions (${years[0]}–${years.at(-1)}), ${
    entries.length
  } entries, ${Math.round(next.length / 1024)} KB.`,
);
console.log(
  next !== before
    ? 'Updated. Bump TRIVIA_DATA_VERSION in src/trivia/triviaData.ts.'
    : 'Nothing changed.',
);
