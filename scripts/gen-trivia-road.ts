/**
 * Writes the road to douze points, public/data/trivia/road.json, from the
 * trivia data (`yarn import:trivia`): every Guess the entry puzzle, easiest
 * first, in ten chapters of stages of about 20 (docs/trivia.md §10).
 *
 * The road only grows. A rerun keeps every stage and adds the entries not on
 * it yet (a new contest's) as a stage of their year, so a finished stage
 * never changes.
 *
 *   yarn gen:trivia-road              add new entries as a year's stage
 *   yarn gen:trivia-road --rebuild    lay it again from scratch (before
 *       release only): rewrites the file and the lock in
 *       src/trivia/road/roadLock.ts, which the tests hold the file to
 */
import { existsSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';

import {
  RoadFile,
  extendRoad,
  layRoad,
  roadFingerprint,
} from '../src/trivia/road/road';
import type { TriviaData } from '../src/trivia/triviaIndex';

const root = path.join(__dirname, '..');
const dataFile = path.join(root, 'public', 'data', 'trivia', 'esc-trivia.json');
const roadFile = path.join(root, 'public', 'data', 'trivia', 'road.json');
const lockFile = path.join(root, 'src', 'trivia', 'road', 'roadLock.ts');

const rebuild = process.argv.includes('--rebuild');
const data = JSON.parse(readFileSync(dataFile, 'utf8')) as TriviaData;
const existing: RoadFile | null =
  existsSync(roadFile) && !rebuild
    ? JSON.parse(readFileSync(roadFile, 'utf8'))
    : null;

const next = existing
  ? extendRoad(existing, data.entries)
  : layRoad(data.entries);

const ids = (list: readonly string[]) =>
  list.map((id) => JSON.stringify(id)).join(', ');
const text = `{
  "chapters": [
${next.chapters
  .map(
    (chapter) =>
      `    [\n${chapter
        .map((stage) => `      [${ids(stage)}]`)
        .join(',\n')}\n    ]`,
  )
  .join(',\n')}
  ],
  "bonus": [${next.bonus
    .map(
      (stage) => `\n    { "year": ${stage.year}, "ids": [${ids(stage.ids)}] }`,
    )
    .join(',')}${next.bonus.length ? '\n  ' : ''}]
}
`;

const added = next.bonus.length - (existing?.bonus.length ?? next.bonus.length);

if (!existing || added > 0) writeFileSync(roadFile, text);

if (!existing) {
  writeFileSync(
    lockFile,
    `/**
 * The laid road (public/data/trivia/road.json): how many tiles its chapters
 * hold and a fingerprint of their order. road.test.ts fails when the file
 * disagrees, so a stage can't change under a player by accident. Written by
 * \`yarn gen:trivia-road\` on its first run or a --rebuild (before release
 * only); a year's new stage doesn't change it.
 */
export const ROAD_LOCK = {
  tiles: ${next.chapters.flat(2).length},
  fingerprint: '${roadFingerprint(next)}',
} as const;
`,
  );
}

const stages = next.chapters.reduce((sum, chapter) => sum + chapter.length, 0);

console.log(
  `${next.chapters.flat(2).length} tiles in ${
    next.chapters.length
  } chapters and ${stages} stages${
    next.bonus.length ? `, plus ${next.bonus.length} year stages` : ''
  }. ${
    !existing
      ? 'Laid from scratch, with a new lock.'
      : added > 0
      ? `${added} year stages added.`
      : 'Nothing to add.'
  }`,
);
