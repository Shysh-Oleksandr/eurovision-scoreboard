/**
 * Writes src/graphics/data/editionShows.generated.json: every edition's host
 * city and the dates of its shows, from public/data/editions/index.json. Our
 * Contest card fills itself in from it; the whole index is too much to load
 * for that. Editions still to come are in editionShows.ts, by hand.
 *
 * Run: yarn gen:edition-shows (after yarn import:editions)
 */
import { readFileSync, writeFileSync } from 'fs';

const index = JSON.parse(
  readFileSync(
    new URL('../public/data/editions/index.json', import.meta.url),
    'utf8',
  ),
);
const lines = index.editions
  .filter((e) => !e.cancelled)
  .map(
    (e) =>
      `  ${JSON.stringify(`${e.series}-${e.year}`)}: ${JSON.stringify([
        e.city,
        ...e.shows.map((s) => s.date),
      ])}`,
  );

writeFileSync(
  new URL('../src/graphics/data/editionShows.generated.json', import.meta.url),
  `{\n${lines.join(',\n')}\n}\n`,
);
console.log(`${lines.length} editions`);
