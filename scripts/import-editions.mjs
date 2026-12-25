#!/usr/bin/env node
/**
 * Writes History's data (docs/history.md, .scratch/history/spec.md §10) from
 * the Unofficial Eurovision Song Contest Dataset
 * (https://github.com/EurovisionAPI/dataset, no licence file; credited on
 * the About page and in History's footer):
 *
 * - public/data/editions/index.json: every Eurovision (1956 on) and Junior
 *   Eurovision (2003 on) edition, with what the front page and search need;
 * - public/data/editions/<esc|jesc>-<year>.json: one edition in full, its
 *   entries and every round's results and ballots;
 * - public/data/editions/votes.json: every Eurovision round's entries and
 *   ballots in one file, for what spans years (country pages, the votes
 *   between two countries, records; .scratch/history/spec-v2.md §9).
 *
 * Only facts about the entries and the shows: country, artist, song, the
 * languages a song is sung in (from the lyrics files' names; the lyrics
 * themselves are never read), the first YouTube link's video id, running
 * order, places, points per channel, ballots, host, city, arena, slogan,
 * dates. No other people (docs/entry-songs.md §1), no BPM or key
 * (docs/trivia.md §1).
 *
 * It checks while it writes and stops on the first failure: points add up to
 * the votes and the channels to the total, places follow the points, every
 * 1975+ ballot is a full 12, 10, 8 … 1, running slots are unique, every
 * language is known. A dataset change that breaks one needs a look first.
 *
 * Then bump EDITIONS_DATA_VERSION in src/history/editionsData.ts.
 *
 * Run: yarn import:editions <the dataset's data folder>
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public', 'data', 'editions');
const [, , datasetDir] = process.argv;

if (!datasetDir || !existsSync(path.join(datasetDir, 'senior'))) {
  console.error(
    'Usage: yarn import:editions <dataset>/data (the folder with senior/ and junior/)',
  );
  process.exit(1);
}

const SERIES = [
  ['esc', 'senior'],
  ['jesc', 'junior'],
];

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

/** The dataset's score names and History's channels. "total" is every round's sum. */
const CHANNELS = {
  jury: 'jury',
  public: 'televote',
  online: 'online',
  kids: 'kids',
  adults: 'adults',
  experts: 'experts',
  national: 'national',
};

/** Every ballot since 1975: 12, 10, 8 … 1, each to a different entry. */
const BALLOT_POINTS = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];
const FULL_BALLOTS_FROM = 1975;

/**
 * The lyrics files' language names and their codes (ISO 639-1 where there
 * is one, else 639-3). Dialects take their language's code: Viennese,
 * Styrian and Mühlviertlerisch are Bavarian, Vorarlbergisch is Alemannic.
 * "multilingual" and "imaginary" aren't languages: flags on the entry.
 */
const LANGUAGES = {
  albanian: 'sq',
  amharic: 'am',
  'antillean creole': 'gcf',
  arabic: 'ar',
  armenian: 'hy',
  azerbaijani: 'az',
  belarusian: 'be',
  bosnian: 'bs',
  breton: 'br',
  bulgarian: 'bg',
  catalan: 'ca',
  corsican: 'co',
  'crimean tatar': 'crh',
  croatian: 'hr',
  czech: 'cs',
  danish: 'da',
  dutch: 'nl',
  english: 'en',
  estonian: 'et',
  finnish: 'fi',
  french: 'fr',
  georgian: 'ka',
  german: 'de',
  'gheg albanian': 'aln',
  greek: 'el',
  hebrew: 'he',
  hungarian: 'hu',
  icelandic: 'is',
  irish: 'ga',
  italian: 'it',
  japanese: 'ja',
  kazakh: 'kk',
  latin: 'la',
  latvian: 'lv',
  lithuanian: 'lt',
  luxembourgish: 'lb',
  macedonian: 'mk',
  maltese: 'mt',
  montenegrin: 'cnr',
  mühlviertlerisch: 'bar',
  neapolitan: 'nap',
  'northern sámi': 'se',
  norwegian: 'no',
  polish: 'pl',
  'pontic greek': 'pnt',
  portuguese: 'pt',
  romanian: 'ro',
  romansh: 'rm',
  russian: 'ru',
  samogitian: 'sgs',
  serbian: 'sr',
  'serbo-croatian': 'sh',
  slovak: 'sk',
  slovene: 'sl',
  spanish: 'es',
  'sranan tongo': 'srn',
  styrian: 'bar',
  swahili: 'sw',
  swedish: 'sv',
  tahitian: 'ty',
  turkish: 'tr',
  udmurt: 'udm',
  ukrainian: 'uk',
  viennese: 'bar',
  vorarlbergisch: 'gsw',
  võro: 'vro',
  welsh: 'cy',
  yankunytjatjara: 'kdd',
};

/** Known slips in the dataset's text, by series and year. */
const CITY_FIXES = { esc: { 2002: { Tallin: 'Tallinn' } } };
const SLOGAN_FIXES = { esc: { 2014: { 'Join Us': '#JoinUs' } } };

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

/**
 * The song's languages, from the original-lyrics files' names
 * (`o_<lang>[,<lang>…]_<title>.txt`). A song can have several (an original
 * and a transliteration, or two versions): their languages are joined.
 */
const languagesOf = (contestantDir, where) => {
  const dir = path.join(contestantDir, 'lyrics');
  const names = existsSync(dir)
    ? readdirSync(dir)
        .filter((name) => name.startsWith('o_'))
        .sort()
    : [];
  const codes = [];
  const flags = {};

  for (const name of names) {
    for (const raw of name
      .slice(2)
      .split('_')[0]
      .replace(/\.txt$/, '')
      .split(',')) {
      const language = raw.trim().toLowerCase();

      if (language === 'multilingual') {
        flags.otherLanguages = true;
        continue;
      }
      if (language === 'imaginary') {
        flags.imaginaryLanguage = true;
        continue;
      }

      const code = LANGUAGES[language];

      if (!code)
        fail(`${where}: unknown language "${raw}" (add it to LANGUAGES)`);
      if (!codes.includes(code)) codes.push(code);
    }
  }

  return { languages: codes, ...flags };
};

const VIDEO_ID = /(?:embed\/|watch\?v=|youtu\.be\/)([\w-]{11})/;

const videoOf = (contestant) => {
  const first = contestant.videoUrls?.[0];
  const match = typeof first === 'string' ? VIDEO_ID.exec(first) : null;

  return match ? match[1] : undefined;
};

const readContestants = (yearDir) => {
  const dir = path.join(yearDir, 'contestants');
  const byId = new Map();

  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name, 'contestant.json');

    if (!existsSync(file)) continue;
    const contestant = readJson(file);

    byId.set(contestant.id, { ...contestant, dir: path.join(dir, name) });
  }

  return byId;
};

const scoreOf = (performance, name) =>
  performance.scores?.find((score) => score.name === name);

/** Checks one round and returns it in History's shape. */
const readRound = (series, year, file, stage, contestants, entryIdOf) => {
  const round = readJson(file);
  const where = `${series} ${year} ${stage}`;
  const performances = round.performances ?? [];

  if (!performances.length) return null;

  const codeOf = (performance) => {
    const contestant = contestants.get(performance.contestantId);

    if (!contestant)
      fail(`${where}: no contestant ${performance.contestantId}`);

    return toCode(contestant.country);
  };
  const names = [
    ...new Set(
      performances.flatMap((p) => (p.scores ?? []).map((score) => score.name)),
    ),
  ];
  // In a fixed order (jury first), whatever the dataset's.
  const channels = Object.keys(CHANNELS).filter((name) => names.includes(name));

  for (const name of names) {
    if (name !== 'total' && !CHANNELS[name])
      fail(`${where}: unknown score "${name}"`);
  }

  // Running slots: unique (they can skip a number, the Netherlands' empty
  // 5th in the 2024 final).
  const slots = new Set();

  for (const performance of performances) {
    if (slots.has(performance.running)) {
      fail(`${where}: two entries in running slot ${performance.running}`);
    }
    slots.add(performance.running);
  }

  // Points add up to the votes, and the channels to the total.
  for (const performance of performances) {
    for (const name of names) {
      const score = scoreOf(performance, name);

      if (!score?.votes || score.points === undefined) continue;
      const sum = Object.values(score.votes).reduce((a, b) => a + b, 0);

      if (sum !== score.points) {
        fail(
          `${where}: ${codeOf(performance)} has ${
            score.points
          } ${name}, votes add to ${sum}`,
        );
      }
    }
    if (channels.length) {
      const total = scoreOf(performance, 'total')?.points;
      const parts = channels.reduce(
        (sum, name) => sum + (scoreOf(performance, name)?.points ?? 0),
        0,
      );

      if (total !== parts) {
        fail(
          `${where}: ${codeOf(
            performance,
          )} has ${total}, its channels add to ${parts}`,
        );
      }
    }
  }

  // Ballots: voter → entry code → points, per channel. With channels apart
  // the total's votes are their sum, so only the channels are kept.
  const ballotNames = names.filter(
    (name) =>
      (channels.length ? name !== 'total' : true) &&
      performances.some((p) => scoreOf(p, name)?.votes),
  );
  const ballots = {};

  for (const name of ballotNames) {
    const byVoter = {};

    for (const performance of performances) {
      for (const [voter, points] of Object.entries(
        scoreOf(performance, name)?.votes ?? {},
      )) {
        if (!points) continue;
        const code = toCode(voter);

        if (code === codeOf(performance))
          fail(`${where}: ${code} voted for itself`);
        (byVoter[code] ??= {})[codeOf(performance)] = points;
      }
    }

    if (year >= FULL_BALLOTS_FROM) {
      for (const [voter, ballot] of Object.entries(byVoter)) {
        const given = Object.values(ballot)
          .sort((a, b) => b - a)
          .join(' ');

        if (given !== BALLOT_POINTS.join(' ')) {
          fail(`${where}: ${voter}'s ${name} ballot is ${given}`);
        }
      }
    }

    const channel = name === 'total' ? 'total' : CHANNELS[name];

    ballots[channel] = Object.fromEntries(
      Object.keys(byVoter)
        .sort()
        .map((voter) => [
          voter,
          Object.fromEntries(
            Object.entries(byVoter[voter]).sort(
              ([a, pa], [b, pb]) => pb - pa || a.localeCompare(b),
            ),
          ),
        ]),
    );
  }

  // Places follow the points; entries level on points may share a place
  // (before 2008) or be split by the tie-break.
  const placed = performances
    .filter((p) => typeof p.place === 'number')
    .sort((a, b) => a.place - b.place);

  placed.forEach((performance, index) => {
    const previous = placed[index - 1];
    const points = scoreOf(performance, 'total')?.points;

    if (performance.place < 1 || performance.place > performances.length) {
      fail(`${where}: ${codeOf(performance)} placed ${performance.place}`);
    }
    if (
      previous &&
      points !== undefined &&
      scoreOf(previous, 'total')?.points < points
    ) {
      fail(
        `${where}: ${codeOf(previous)} placed above ${codeOf(
          performance,
        )} with fewer points`,
      );
    }
  });

  const results = [...performances]
    .sort((a, b) => a.running - b.running)
    .map((performance) => {
      const result = {
        id: entryIdOf.get(performance.contestantId),
        running: performance.running,
      };
      const total = scoreOf(performance, 'total')?.points;

      if (typeof performance.place === 'number')
        result.place = performance.place;
      if (total !== undefined && total !== null) result.points = total;
      for (const name of channels) {
        result[CHANNELS[name]] = scoreOf(performance, name)?.points ?? 0;
      }

      return result;
    });

  return {
    stage,
    date: round.date,
    channels: channels.map((name) => CHANNELS[name]),
    disqualifiedAfter: (round.disqualifieds ?? []).map((id) => {
      const entryId = entryIdOf.get(id);

      if (!entryId)
        fail(`${where}: disqualified contestant ${id} isn't an entry`);

      return entryId;
    }),
    results,
    ballots,
  };
};

const readEdition = (series, folder, year) => {
  const yearDir = path.join(datasetDir, folder, String(year));
  const contest = readJson(path.join(yearDir, 'contest.json'));
  const contestants = readContestants(yearDir);
  const finalFile = path.join(yearDir, 'rounds', 'final.json');
  const finalPerformances = existsSync(finalFile)
    ? readJson(finalFile).performances ?? []
    : [];

  // Entry ids: <year>-<code>; in 1956 every country sang twice, and the
  // second song (in running order) gets "-2" (the trivia file's ids).
  const slotOf = (contestant) =>
    finalPerformances.find((p) => p.contestantId === contestant.id)?.running ??
    100 + contestant.id;
  const songsSoFar = new Map();
  const entryIdOf = new Map(
    [...contestants.values()]
      .sort((a, b) => slotOf(a) - slotOf(b))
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

  const rounds = ROUNDS.map(([name, stage]) => [
    path.join(yearDir, 'rounds', `${name}.json`),
    stage,
  ])
    .filter(([file]) => existsSync(file))
    .map(([file, stage]) =>
      readRound(series, year, file, stage, contestants, entryIdOf),
    )
    .filter(Boolean);
  const final = rounds.find((round) => round.stage === 'GF');

  // An entry disqualified after a semi-final (the Netherlands in 2024)
  // belongs to the final: it's listed there, unranked.
  if (final) {
    final.disqualified = rounds
      .filter((round) => round.stage !== 'GF')
      .flatMap((round) => round.disqualifiedAfter)
      .concat(final.disqualifiedAfter)
      .sort();
  }
  for (const round of rounds) delete round.disqualifiedAfter;

  const entries = [...contestants.values()]
    .map((contestant) => {
      const id = entryIdOf.get(contestant.id);
      const entry = {
        id,
        code: toCode(contestant.country),
        artist: clean(contestant.artist),
        song: clean(contestant.song),
        ...languagesOf(contestant.dir, `${series} ${id}`),
      };
      const video = videoOf(contestant);

      if (!entry.artist || !entry.song)
        fail(`${series} ${id}: no artist or song`);
      if (video) entry.video = video;

      return entry;
    })
    .sort((a, b) => a.id.localeCompare(b.id));

  const city = clean(contest.city);
  const slogan = clean(contest.slogan);
  const arena = clean(contest.arena);
  const edition = {
    series,
    year,
    host: toCode(contest.country),
    ...(contest.intendedCountry
      ? { onBehalfOf: toCode(contest.intendedCountry) }
      : {}),
    city: CITY_FIXES[series]?.[year]?.[city] ?? city,
    ...(arena ? { arena } : {}),
    ...(slogan
      ? { slogan: SLOGAN_FIXES[series]?.[year]?.[slogan] ?? slogan }
      : {}),
    ...(final ? { date: final.date } : { cancelled: true }),
  };

  const winners = final
    ? final.results
        .filter((result) => result.place === 1)
        .map((result) => result.id)
    : [];

  if (final && !winners.length) fail(`${series} ${year}: no winner`);

  return { edition, entries, rounds, winners };
};

/** One entry, result or ballot per line, so a rerun's diff shows what changed. */
const formatEdition = ({ edition, entries, rounds }) => {
  const line = (value) => JSON.stringify(value);
  const roundText = (round) => {
    const { results, ballots, ...head } = round;
    const ballotText = Object.entries(ballots)
      .map(
        ([channel, byVoter]) =>
          `        ${line(channel)}: {\n${Object.entries(byVoter)
            .map(
              ([voter, ballot]) => `          ${line(voter)}: ${line(ballot)}`,
            )
            .join(',\n')}\n        }`,
      )
      .join(',\n');

    return [
      '    {',
      ...Object.entries(head).map(
        ([key, value]) => `      ${line(key)}: ${line(value)},`,
      ),
      `      "results": [\n${results
        .map((r) => `        ${line(r)}`)
        .join(',\n')}\n      ],`,
      ballotText
        ? `      "ballots": {\n${ballotText}\n      }`
        : '      "ballots": {}',
      '    }',
    ].join('\n');
  };

  return [
    '{',
    ...Object.entries(edition).map(
      ([key, value]) => `  ${line(key)}: ${line(value)},`,
    ),
    `  "entries": [\n${entries.map((e) => `    ${line(e)}`).join(',\n')}\n  ],`,
    `  "rounds": [\n${rounds.map(roundText).join(',\n')}\n  ]`,
    '}',
    '',
  ].join('\n');
};

const formatIndex = (editions, entries) =>
  [
    '{',
    `  "editions": [\n${editions
      .map((e) => `    ${JSON.stringify(e)}`)
      .join(',\n')}\n  ],`,
    `  "entries": [\n${entries
      .map((e) => `    ${JSON.stringify(e)}`)
      .join(',\n')}\n  ]`,
    '}',
    '',
  ].join('\n');

/**
 * Every Eurovision round with ballots: its entries' codes in running order,
 * then every ballot, one per line ([year, stage, channel, voter, ballot]).
 */
const formatVotes = (rounds, ballots) =>
  [
    '{',
    `  "rounds": [\n${rounds
      .map((r) => `    ${JSON.stringify(r)}`)
      .join(',\n')}\n  ],`,
    `  "ballots": [\n${ballots
      .map((b) => `    ${JSON.stringify(b)}`)
      .join(',\n')}\n  ]`,
    '}',
    '',
  ].join('\n');

const files = new Map();
const indexEditions = [];
const indexEntries = [];
const voteRounds = [];
const voteBallots = [];

for (const [series, folder] of SERIES) {
  const years = readdirSync(path.join(datasetDir, folder))
    .filter((name) => /^\d{4}$/.test(name))
    .map(Number)
    .sort((a, b) => a - b);

  for (const year of years) {
    const read = readEdition(series, folder, year);
    const { edition, entries, rounds, winners } = read;
    const resultIn = (stage, id) =>
      rounds
        .find((round) => round.stage === stage)
        ?.results.find((r) => r.id === id);
    const final = rounds.find((round) => round.stage === 'GF');

    files.set(`${series}-${year}.json`, formatEdition(read));
    indexEditions.push({
      ...edition,
      stages: rounds.map((round) => round.stage),
      // Every show's date and 1st place (On this day).
      shows: rounds.map((round) => ({
        stage: round.stage,
        date: round.date,
        first: round.results
          .filter((result) => result.place === 1)
          .map((result) => result.id),
      })),
      winners,
      ...(rounds.some((round) => Object.keys(round.ballots).length)
        ? { ballots: true }
        : {}),
      ...(final?.channels.length ? { channels: final.channels } : {}),
    });

    for (const entry of entries) {
      const inFinal = resultIn('GF', entry.id);
      const semi = rounds.some(
        (round) => round.stage !== 'GF' && resultIn(round.stage, entry.id),
      );
      const row = {
        series,
        year,
        id: entry.id,
        code: entry.code,
        artist: entry.artist,
        song: entry.song,
      };

      if (inFinal?.place !== undefined) row.place = inFinal.place;
      if (inFinal?.points !== undefined) row.points = inFinal.points;
      if (final?.disqualified?.includes(entry.id)) row.disqualified = true;
      else if (!inFinal && semi) row.nq = true;
      indexEntries.push(row);
    }

    const codeOf = new Map(entries.map((entry) => [entry.id, entry.code]));

    for (const round of rounds) {
      const channels = Object.entries(round.ballots);

      if (!channels.length) continue;
      if (series !== 'esc')
        fail(`${series} ${year}: ballots outside Eurovision`);
      voteRounds.push([
        year,
        round.stage,
        round.results.map((result) => codeOf.get(result.id)),
      ]);
      for (const [channel, byVoter] of channels) {
        for (const [voter, ballot] of Object.entries(byVoter)) {
          voteBallots.push([year, round.stage, channel, voter, ballot]);
        }
      }
    }

    if (winners.length > 1)
      console.log(`  ${series} ${year}: ${winners.length} winners`);
  }
}

mkdirSync(outDir, { recursive: true });

let changed = 0;

files.set('index.json', formatIndex(indexEditions, indexEntries));
files.set('votes.json', formatVotes(voteRounds, voteBallots));

// The years in the files, for the app's links into History (contest card,
// results panel) without loading the index.
const yearsFile = path.join(
  root,
  'src',
  'history',
  'editionYears.generated.ts',
);
// Twelve years a line, the way Prettier leaves it.
const yearsOf = (series) => {
  const years = indexEditions
    .filter((e) => e.series === series)
    .map((e) => e.year);
  const lines = [];

  for (let i = 0; i < years.length; i += 12) {
    lines.push(`    ${years.slice(i, i + 12).join(', ')},`);
  }

  return `\n${lines.join('\n')}\n  `;
};
const yearsSource = `// Written by \`yarn import:editions\` (scripts/import-editions.mjs). Don't edit.
import type { EditionSeries } from './editionsData';

/** The editions History has, by series. */
export const EDITION_YEARS: Record<EditionSeries, readonly number[]> = {
  esc: [${yearsOf('esc')}],
  jesc: [${yearsOf('jesc')}],
};

export const hasHistoryEdition = (series: string, year: number) =>
  (series === 'esc' || series === 'jesc') &&
  EDITION_YEARS[series].includes(year);
`;

for (const name of readdirSync(outDir)) {
  if (/^(esc|jesc)-\d{4}\.json$/.test(name) && !files.has(name)) {
    rmSync(path.join(outDir, name));
    changed += 1;
  }
}
for (const [name, text] of files) {
  const file = path.join(outDir, name);
  const before = existsSync(file) ? readFileSync(file, 'utf8') : null;

  if (text !== before) {
    writeFileSync(file, text);
    changed += 1;
  }
}

if (!existsSync(yearsFile) || readFileSync(yearsFile, 'utf8') !== yearsSource) {
  writeFileSync(yearsFile, yearsSource);
  changed += 1;
}

const size = [...files.values()].reduce((sum, text) => sum + text.length, 0);

console.log(
  `${indexEditions.length} editions, ${indexEntries.length} entries, ${
    files.size
  } files, ${Math.round(size / 1024)} KB (index ${Math.round(
    files.get('index.json').length / 1024,
  )} KB, votes ${Math.round(files.get('votes.json').length / 1024)} KB).`,
);
console.log(
  changed
    ? `${changed} files updated. Run yarn gen:history-facts, then bump EDITIONS_DATA_VERSION in src/history/editionsData.ts.`
    : 'Nothing changed.',
);
