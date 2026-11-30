#!/usr/bin/env node
/**
 * Writes every official entry's artist and song into the lineup files
 * (public/data/countries/{countries,junior-countries}-<year>.json, as
 * `artist` and `song` after `code`) from the Unofficial Eurovision Song
 * Contest Dataset (https://github.com/EurovisionAPI/dataset, no licence
 * file; credited on the About page). It reads
 * data/{senior,junior}/<year>/contestants/<n>_<code>/contestant.json and
 * takes only those two fields: the dataset's people (juries, dancers,
 * writers), videos and lyrics stay out (docs/entry-songs.md).
 *
 * An entry the dataset doesn't have keeps what its file says, so songs added
 * by hand (an edition the dataset hasn't reached yet) survive a rerun. The
 * text is cleaned like `cleanEntryText` (src/data/countries/entrySongs.ts);
 * entrySongs.test.ts checks the files against it.
 *
 * Then bump COUNTRIES_DATA_VERSION (src/data/countries/countriesDataUrl.ts).
 *
 * Run: yarn import:songs <the dataset's data folder>
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lineupDir = path.join(root, 'public', 'data', 'countries');
const [, , datasetDir] = process.argv;

if (!datasetDir || !existsSync(path.join(datasetDir, 'senior'))) {
  console.error(
    'Usage: yarn import:songs <dataset>/data (the folder with senior/ and junior/)',
  );
  process.exit(1);
}

const SERIES = [
  { pattern: /^countries-(\d{4})\.json$/, folder: 'senior' },
  { pattern: /^junior-countries-(\d{4})\.json$/, folder: 'junior' },
];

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

const readContestants = (folder, year) => {
  const dir = path.join(datasetDir, folder, String(year), 'contestants');

  if (!existsSync(dir)) return null;

  const byCode = new Map();

  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name, 'contestant.json');

    if (!existsSync(file)) continue;
    const entry = JSON.parse(readFileSync(file, 'utf8'));

    if (byCode.has(entry.country)) {
      console.warn(`  ${folder} ${year}: two entries for ${entry.country}`);
    }
    byCode.set(entry.country, entry);
  }

  return byCode;
};

/** The country with `artist` and `song` right after `code`. */
const withSong = (country, artist, song) => {
  const out = {};

  for (const [key, value] of Object.entries(country)) {
    if (key === 'artist' || key === 'song') continue;
    out[key] = value;
    if (key === 'code') {
      if (artist) out.artist = artist;
      if (song) out.song = song;
    }
  }

  return out;
};

let changedFiles = 0;

for (const name of readdirSync(lineupDir).sort()) {
  const series = SERIES.find(({ pattern }) => pattern.test(name));

  if (!series) continue;
  const year = Number(series.pattern.exec(name)[1]);
  const file = path.join(lineupDir, name);
  const before = readFileSync(file, 'utf8');
  const raw = JSON.parse(before);
  const countries = Array.isArray(raw) ? raw : raw.countries;
  const contestants = readContestants(series.folder, year);

  if (!contestants) {
    const kept = countries.filter((c) => c.artist || c.song).length;

    console.log(
      `${name}: not in the dataset${kept ? `, ${kept} songs kept` : ''}`,
    );
    continue;
  }

  const lineupCodes = new Set(countries.map((c) => c.code));
  const withoutSong = [];
  const updated = countries.map((country) => {
    const entry = contestants.get(country.code);

    if (!entry) {
      if (!country.artist && !country.song) withoutSong.push(country.code);

      return country;
    }

    return withSong(country, clean(entry.artist), clean(entry.song));
  });
  const notInLineup = [...contestants.keys()].filter(
    (code) => !lineupCodes.has(code),
  );
  const next = `${JSON.stringify(
    Array.isArray(raw) ? updated : { ...raw, countries: updated },
    null,
    2,
  )}\n`;

  if (next !== before) {
    writeFileSync(file, next);
    changedFiles += 1;
  }

  const notes = [
    withoutSong.length && `no song for ${withoutSong.join(', ')}`,
    notInLineup.length && `not in the lineup: ${notInLineup.join(', ')}`,
  ].filter(Boolean);

  console.log(
    `${name}: ${countries.length - withoutSong.length}/${
      countries.length
    } songs${next !== before ? ', updated' : ''}${
      notes.length ? ` (${notes.join('; ')})` : ''
    }`,
  );
}

console.log(
  changedFiles
    ? `\n${changedFiles} files updated. Bump COUNTRIES_DATA_VERSION in src/data/countries/countriesDataUrl.ts.`
    : '\nNothing changed.',
);
