import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { realSetupFromEdition, realSetupFromHistory } from './buildRealSetup';

import { HISTORY_YEARS } from '@/data/history/editionHistory';
import { CountriesPreset, StageVotingMode } from '@/models';

/*
 * The lineup files' `realSetup` against the results files it is written
 * from (`yarn import:real-setups`).
 */

const read = (...parts: string[]) =>
  JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'public/data', ...parts), 'utf8'),
  );
const preset = (file: string): CountriesPreset => {
  const raw = read('countries', file);

  return Array.isArray(raw) ? { countries: raw } : raw;
};

describe('the lineup files’ real setup', () => {
  it.each(HISTORY_YEARS)('Eurovision %i', (year) => {
    const lineup = preset(`countries-${year}.json`);
    const history = read('history', `esc-${year}.json`);

    expect(lineup.realSetup).toEqual(realSetupFromHistory(history, lineup));

    const known = new Set([
      ...lineup.countries.map((c) => c.code),
      ...(lineup.voters ?? []).map((c) => c.code),
      'WW',
    ]);

    lineup.realSetup?.stages.forEach((stage) => {
      expect([...(stage.voters ?? [])].filter((c) => !known.has(c))).toEqual(
        [],
      );
      expect(new Set(stage.runningOrder).size).toBe(stage.runningOrder?.length);
    });
  });

  it.each([2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025])(
    'Junior %i',
    (year) => {
      const lineup = preset(`junior-countries-${year}.json`);

      expect(lineup.realSetup).toEqual(
        realSetupFromEdition(read('editions', `jesc-${year}.json`), lineup),
      );
      // Everyone sings, and everyone votes.
      const codes = lineup.countries.map((c) => c.code).sort();
      const [final] = lineup.realSetup!.stages;

      expect([...final.runningOrder!].sort()).toEqual(codes);
      expect([...final.voters!].sort()).toEqual(codes);
    },
  );

  it('knows the eras', () => {
    const modes = (year: number) =>
      preset(`countries-${year}.json`).realSetup!.stages.map((stage) => [
        stage.votingMode,
        stage.combineBy ?? null,
        stage.televoteByBallot ?? false,
      ]);

    expect(modes(2008)).toEqual([
      [StageVotingMode.TELEVOTE_ONLY, null, false],
      [StageVotingMode.TELEVOTE_ONLY, null, false],
      [StageVotingMode.COMBINED, null, true],
    ]);
    expect(modes(2012)[2]).toEqual([StageVotingMode.COMBINED, 'points', false]);
    expect(modes(2013)[2]).toEqual([StageVotingMode.COMBINED, null, false]);
    expect(modes(2024)).toEqual([
      [StageVotingMode.TELEVOTE_ONLY, null, false],
      [StageVotingMode.TELEVOTE_ONLY, null, false],
      [StageVotingMode.JURY_AND_TELEVOTE, null, false],
    ]);
  });

  it('is left out where there are no results', () => {
    ['countries-2020', 'countries-2027', 'junior-countries-2026'].forEach(
      (name) => expect(preset(`${name}.json`).realSetup).toBeUndefined(),
    );
  });
});
