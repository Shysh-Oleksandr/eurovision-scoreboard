/**
 * Writes each lineup file's `realSetup` (docs/first-visit.md §1): how the
 * real show was set up, stage by stage. Eurovision's comes from the results
 * in public/data/history, Junior's from public/data/editions. Lineups
 * without results keep what they have, and so do the older editions
 * (`yarn import:older-editions`). The same bytes on every run.
 *
 *   yarn import:real-setups
 *
 * Run it after `yarn import:history` or `yarn import:editions`, then bump
 * `COUNTRIES_DATA_VERSION`.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';

import type { CountriesPreset, RealSetup } from '../src/models';
import {
  realSetupFromEdition,
  realSetupFromHistory,
} from '../src/realSetup/buildRealSetup';

import { OLDER_EDITIONS_VOTING } from './olderEditionsVoting';

const data = path.join(__dirname, '..', 'public', 'data');
const lineups = path.join(data, 'countries');

for (const name of readdirSync(lineups).sort()) {
  const match = /^(junior-)?countries-(\d{4})\.json$/.exec(name);

  if (!match) continue;

  const [, junior, year] = match;

  const isOlder =
    Number(year) in OLDER_EDITIONS_VOTING[junior ? 'jesc' : 'esc'] ||
    year === '1956';

  if (isOlder) continue;

  const results = junior
    ? path.join(data, 'editions', `jesc-${year}.json`)
    : path.join(data, 'history', `esc-${year}.json`);

  if (!existsSync(results)) continue;

  const before = readFileSync(path.join(lineups, name), 'utf8');
  const raw = JSON.parse(before);
  const preset: CountriesPreset = Array.isArray(raw) ? { countries: raw } : raw;
  const source = JSON.parse(readFileSync(results, 'utf8'));
  const realSetup: RealSetup = junior
    ? realSetupFromEdition(source, preset)
    : realSetupFromHistory(source, preset);
  const { semiFinalVotingMode, voters, countries } = preset;
  const text = `${JSON.stringify(
    {
      ...(semiFinalVotingMode ? { semiFinalVotingMode } : {}),
      realSetup,
      ...(voters ? { voters } : {}),
      countries,
    },
    null,
    2,
  )}\n`;

  if (text !== before) writeFileSync(path.join(lineups, name), text);
  console.log(
    `${name}: ${realSetup.stages.map((stage) => stage.id).join(', ')}${
      text === before ? '' : ' (changed)'
    }`,
  );
}
