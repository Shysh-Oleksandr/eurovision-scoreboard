#!/usr/bin/env node
/**
 * Builds src/state/nextYear/participationHistory.generated.json for Next
 * year's "Changes in who takes part" (src/state/nextYear/participation.ts):
 * the editions each country took part in, per series, oldest first.
 *
 *   { "esc": { "SE": [1958, …], … }, "jesc": {…}, "asia": {…} }
 *
 * Eurovision reads every edition since 1956 from the trivia file
 * (public/data/trivia/esc-trivia.json), then the line-up files
 * (public/data/countries/*.json) for every series, so an edition added to
 * either shows up. Rerun it after adding an edition
 * (docs/adding-contest-editions.md); participationHistory.test.ts fails while
 * the file is out of date.
 *
 * Run: yarn gen:participation-history
 */
import { readdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import prettier from 'prettier';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'public', 'data', 'countries');
const triviaFile = path.join(
  root,
  'public',
  'data',
  'trivia',
  'esc-trivia.json',
);
const outFile = path.join(
  root,
  'src',
  'state',
  'nextYear',
  'participationHistory.generated.json',
);

const SERIES = [
  ['jesc', /^junior-countries-(\d{4})\.json$/],
  ['asia', /^asia-countries-(\d{4})\.json$/],
  ['esc', /^countries-(\d{4})\.json$/],
];

const years = { esc: {}, jesc: {}, asia: {} };
const add = (series, code, year) => {
  const list = (years[series][code] ??= []);

  if (!list.includes(year)) list.push(year);
};

for (const entry of JSON.parse(readFileSync(triviaFile, 'utf8')).entries) {
  add('esc', entry.code, entry.year);
}

for (const name of readdirSync(dataDir)) {
  const match = SERIES.find(([, pattern]) => pattern.test(name));

  if (!match) continue;
  const year = Number(match[1].exec(name)[1]);
  const raw = JSON.parse(readFileSync(path.join(dataDir, name), 'utf8'));
  const countries = Array.isArray(raw) ? raw : raw.countries;

  for (const country of countries) {
    // A country's second song in 1956 isn't a country.
    if (country.code.startsWith('custom-')) continue;
    add(match[0], country.code, year);
  }
}

const sorted = Object.fromEntries(
  Object.entries(years).map(([series, byCode]) => [
    series,
    Object.fromEntries(
      Object.keys(byCode)
        .sort()
        .map((code) => [code, [...byCode[code]].sort((a, b) => a - b)]),
    ),
  ]),
);
// Formatted the way `yarn format` would leave it.
const text = await prettier.format(JSON.stringify(sorted), {
  ...(await prettier.resolveConfig(outFile)),
  parser: 'json',
});

writeFileSync(outFile, text);
console.log(`Wrote ${path.relative(root, outFile)}`);
