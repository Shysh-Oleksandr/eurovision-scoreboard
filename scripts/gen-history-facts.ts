/**
 * Writes History's computed facts, public/data/editions/facts.json, from the
 * editions data (`yarn import:editions`): what was remarkable about each
 * edition, entry and country (src/history/stats/facts.ts, docs/history.md
 * §12). Kinds, codes and numbers only; the app words them.
 *
 * One fact per line and the same bytes on every run, so the diff after a data
 * update shows which facts changed. `facts.test.ts` fails while the file is
 * behind the data.
 *
 *   yarn gen:history-facts
 */
import { existsSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';

import type { EditionFile, EditionsIndex } from '../src/history/editionsData';
import {
  FACT_ORDER,
  factsFileText,
  historyFacts,
} from '../src/history/stats/facts';

const folder = path.join(__dirname, '..', 'public', 'data', 'editions');
const factsFile = path.join(folder, 'facts.json');
const readJson = <T>(name: string) =>
  JSON.parse(readFileSync(path.join(folder, name), 'utf8')) as T;

const index = readJson<EditionsIndex>('index.json');
const facts = historyFacts(
  index,
  index.editions.map(({ series, year }) =>
    readJson<EditionFile>(`${series}-${year}.json`),
  ),
);
const text = factsFileText(facts);
const before = existsSync(factsFile) ? readFileSync(factsFile, 'utf8') : null;

if (text !== before) writeFileSync(factsFile, text);

for (const kind of FACT_ORDER) {
  console.log(`${kind}: ${facts.filter((fact) => fact.kind === kind).length}`);
}
console.log(`${facts.length} facts, ${Math.round(text.length / 1024)} KB.`);
console.log(
  text === before
    ? 'Nothing changed.'
    : 'facts.json updated. Bump EDITIONS_DATA_VERSION in src/history/editionsData.ts.',
);
