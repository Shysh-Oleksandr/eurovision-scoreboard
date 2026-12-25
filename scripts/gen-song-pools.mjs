#!/usr/bin/env node
/**
 * Builds src/data/songGenerator/songPools.generated.json for the made-up
 * artist and song generator (src/data/songGenerator/generator.ts) from the
 * Unofficial Eurovision Song Contest Dataset
 * (https://github.com/EurovisionAPI/dataset), the same download as
 * `yarn import:songs`:
 *
 * - `people`: per country, first names and surnames of the adult contest's
 *   performers (`artistPeople`), split into two agreement classes so a
 *   gendered surname keeps its first name's form (Darina Yotova, Petko
 *   Kralev; never Darina Kralev). The generator recombines a first name
 *   from one performer with a surname from another of the same class.
 *   Only the names as separate tokens are kept, never anyone's full name,
 *   and Junior Eurovision's performers (children) are left out.
 * - `languages`: per country, how often its last 12 entries since 1999
 *   (when the free language rule came back) sang in each language, from
 *   the names of the lyrics files the dataset marks as original
 *   (`lyrics/o_<language>[_<script>].txt`): an entry's share is split
 *   between its languages. Only the file names are read, never the
 *   lyrics. Countries that only sang in English are left out.
 * - `realArtists` / `realTitles`: 32-bit hashes (`hashString` in
 *   src/state/allocationDraw/rng.ts) of every real artist, performer and
 *   song title, so a made-up one is never a real one.
 *
 * Run: yarn gen:song-pools <the dataset's data folder>
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import prettier from 'prettier';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outFile = path.join(
  root,
  'src',
  'data',
  'songGenerator',
  'songPools.generated.json',
);
const [, , datasetDir] = process.argv;

if (!datasetDir || !existsSync(path.join(datasetDir, 'senior'))) {
  console.error(
    'Usage: yarn gen:song-pools <dataset>/data (the folder with senior/ and junior/)',
  );
  process.exit(1);
}

/** Same as `hashString` in src/state/allocationDraw/rng.ts. */
const hashString = (str) => {
  let h = 1779033703 ^ str.length;

  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }

  return h >>> 0;
};

/** Same as `normalizeForMatch` in src/data/songGenerator/generator.ts. */
const normalizeForMatch = (text) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const PARTICLES = new Set([
  'de',
  'da',
  'di',
  'del',
  'della',
  'van',
  'von',
  'der',
  'den',
  'la',
  'le',
  'du',
  'dos',
  'das',
  'ten',
  'ter',
  'af',
  'al',
  'el',
]);
// A surname's form says which class it belongs to where surnames are
// gendered (Slavic, Baltic, Greek, Icelandic, Azerbaijani); otherwise the
// first name's last letter does, which is harmless where they aren't.
const CLASS_A_SURNAME =
  /(ova|eva|ëva|ina|yna|aya|ska|cka|zka|ská|cká|ová|ienė|aitė|ytė|utė|iūtė|dóttir|dottir|ou)$/i;
const CLASS_B_SURNAME =
  /(ov|ev|in|yn|iy|ij|ski|sky|cki|ský|cký|as|is|us|ys|os|son)$/i;
const CLASS_A_FIRST = /[aeiė]$/i;
const NAME_TOKEN = /^\p{L}[\p{L}'’-]*$/u;

const classOf = (first, last) => {
  if (CLASS_A_SURNAME.test(last)) return 'a';
  if (CLASS_B_SURNAME.test(last)) return 'b';

  return CLASS_A_FIRST.test(first) ? 'a' : 'b';
};

/** "Duncan de Moor" → ["Duncan", "de Moor"]; null for one-word names. */
const splitName = (name) => {
  const tokens = name.trim().split(/\s+/);

  if (tokens.length < 2 || !tokens.every((t) => NAME_TOKEN.test(t))) {
    return null;
  }

  let start = tokens.length - 1;

  while (start > 1 && PARTICLES.has(tokens[start - 1].toLowerCase())) {
    start -= 1;
  }

  return [tokens[0], tokens.slice(start).join(' ')];
};

const people = {};
/** Per country, every adult entry since 1999: [year, its languages]. */
const languageEntries = {};
const LANGUAGE_RULE_YEAR = 1999;
const LANGUAGE_WINDOW = 12;
const realArtists = new Set();
const realTitles = new Set();

const addHash = (set, text) => {
  const key = typeof text === 'string' ? normalizeForMatch(text) : '';

  if (key) set.add(hashString(key));
};

for (const folder of ['senior', 'junior']) {
  const seriesDir = path.join(datasetDir, folder);

  for (const year of readdirSync(seriesDir).filter((n) => /^\d{4}$/.test(n))) {
    const contestantsDir = path.join(seriesDir, year, 'contestants');

    if (!existsSync(contestantsDir)) continue;

    for (const entryDir of readdirSync(contestantsDir)) {
      const file = path.join(contestantsDir, entryDir, 'contestant.json');

      if (!existsSync(file)) continue;
      const entry = JSON.parse(readFileSync(file, 'utf8'));

      addHash(realArtists, entry.artist);
      addHash(realTitles, entry.song);

      if (folder !== 'senior') continue;

      const lyricsDir = path.join(contestantsDir, entryDir, 'lyrics');

      if (Number(year) >= LANGUAGE_RULE_YEAR && existsSync(lyricsDir)) {
        // "o_serbian,english_srpski,english.txt" → serbian, english.
        const languages = new Set(
          readdirSync(lyricsDir)
            .filter((name) => /^o_.+\.txt$/.test(name))
            .flatMap((name) => name.slice(2, -4).split('_')[0].split(','))
            .map((language) => language.trim().toLowerCase())
            .filter(Boolean),
        );

        if (languages.size > 0) {
          (languageEntries[entry.country] ??= []).push([
            Number(year),
            [...languages],
          ]);
        }
      }

      for (const person of entry.artistPeople ?? []) {
        addHash(realArtists, person);
        const parts = splitName(person.normalize('NFC'));

        if (!parts) continue;
        const [first, last] = parts;

        people[entry.country] ??= {
          a: { first: new Set(), last: new Set() },
          b: { first: new Set(), last: new Set() },
        };
        const pool = people[entry.country][classOf(first, last)];

        pool.first.add(first);
        pool.last.add(last);
      }
    }
  }
}

const sortedList = (set) =>
  [...set].sort((x, y) => x.localeCompare(y, 'en', { sensitivity: 'base' }));

const roundShare = (value) => Math.round(value * 1000) / 1000;

const languages = Object.fromEntries(
  Object.keys(languageEntries)
    .sort()
    .map((code) => {
      const recent = languageEntries[code]
        .sort(([a], [b]) => a - b)
        .slice(-LANGUAGE_WINDOW);
      const shares = {};

      for (const [, entryLanguages] of recent) {
        // An entry's share is split between its languages.
        const share = 1 / entryLanguages.length / recent.length;

        for (const language of entryLanguages) {
          shares[language] = (shares[language] ?? 0) + share;
        }
      }

      return [
        code,
        Object.fromEntries(
          Object.entries(shares)
            .map(([language, share]) => [language, roundShare(share)])
            .filter(([, share]) => share > 0)
            .sort(([a, x], [b, y]) => y - x || a.localeCompare(b)),
        ),
      ];
    })
    .filter(([, shares]) => Object.keys(shares).some((l) => l !== 'english')),
);

const out = {
  people: Object.fromEntries(
    Object.keys(people)
      .sort()
      .map((code) => [
        code,
        Object.fromEntries(
          ['a', 'b'].map((cls) => [
            cls,
            {
              first: sortedList(people[code][cls].first),
              last: sortedList(people[code][cls].last),
            },
          ]),
        ),
      ]),
  ),
  languages,
  realArtists: [...realArtists].sort((x, y) => x - y),
  realTitles: [...realTitles].sort((x, y) => x - y),
};

const text = await prettier.format(JSON.stringify(out), {
  ...(await prettier.resolveConfig(outFile)),
  parser: 'json',
});

writeFileSync(outFile, text);
console.log(
  `Wrote ${path.relative(root, outFile)}: ${
    Object.keys(out.people).length
  } countries of names, ${
    Object.keys(out.languages).length
  } that sing in other languages than English, ${
    out.realArtists.length
  } artists and ${out.realTitles.length} titles to avoid`,
);
