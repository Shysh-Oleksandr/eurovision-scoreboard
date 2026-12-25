import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import type { EditionFile, EditionsIndex } from './editionsData';
import { VotingEra, votingEraOf } from './votingEras';

/*
 * Every era sentence against what the ballots show. The sentences say more
 * than the data can prove (who voted: juries, televoters, jurors); these
 * checks hold the part the data does know: the points each ballot gave and
 * which channels were apart.
 */

const dir = path.join(process.cwd(), 'public', 'data', 'editions');
const index = JSON.parse(
  fs.readFileSync(path.join(dir, 'index.json'), 'utf8'),
) as EditionsIndex;
const fileOf = (series: string, year: number) =>
  JSON.parse(
    fs.readFileSync(path.join(dir, `${series}-${year}.json`), 'utf8'),
  ) as EditionFile;

const ballotsOf = (file: EditionFile, stage = 'GF') =>
  Object.values(file.rounds.find((r) => r.stage === stage)?.ballots ?? {})
    .flatMap((byVoter) => Object.values(byVoter ?? {}))
    .map((ballot) => Object.values(ballot));

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

const SCALE = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12];

/** What each Eurovision era's final ballots look like. */
const CHECKS: Partial<Record<VotingEra, (file: EditionFile) => void>> = {
  unpublished: (file) => expect(ballotsOf(file)).toEqual([]),
  tenJurors: (file) =>
    ballotsOf(file).forEach((ballot) => expect(sum(ballot)).toBe(10)),
  threeTwoOne: (file) =>
    ballotsOf(file).forEach((ballot) =>
      expect([...ballot].sort()).toEqual([1, 2, 3]),
    ),
  fiveToOne: (file) =>
    ballotsOf(file).forEach((ballot) => expect(sum(ballot)).toBe(15)),
  ninePoints: (file) =>
    ballotsOf(file).forEach((ballot) => expect(sum(ballot)).toBe(9)),
  // Two jurors × 1–5 points: 2–10 to every other song.
  twoJurors: (file) =>
    ballotsOf(file).forEach((ballot) => {
      expect(Math.min(...ballot)).toBeGreaterThanOrEqual(2);
      expect(Math.max(...ballot)).toBeLessThanOrEqual(10);
      expect(ballot.length).toBe(file.entries.length - 1);
    }),
};

const fullScale = (file: EditionFile) =>
  ballotsOf(file).forEach((ballot) =>
    expect([...ballot].sort((a, b) => a - b)).toEqual(SCALE),
  );
const channelsOf = (file: EditionFile, stage: string) =>
  file.rounds.find((r) => r.stage === stage)?.channels ?? [];

describe('voting eras', () => {
  it('give every edition one', () => {
    for (const edition of index.editions) {
      expect(
        votingEraOf(edition.series, edition.year, edition.cancelled),
      ).toBeTruthy();
    }
  });

  it('agree with the Eurovision ballots', () => {
    for (const edition of index.editions) {
      if (edition.series !== 'esc' || edition.cancelled) continue;
      const era = votingEraOf('esc', edition.year);
      const file = fileOf('esc', edition.year);
      const where = `${edition.year} (${era})`;

      if (CHECKS[era]) {
        try {
          CHECKS[era]?.(file);
        } catch (error) {
          throw new Error(`${where}: ${(error as Error).message}`);
        }
        continue;
      }

      fullScale(file);
      const split = ['split', 'splitFinalRestOfWorld', 'splitRestOfWorld'];

      expect(channelsOf(file, 'GF'), where).toEqual(
        split.includes(era) ? ['jury', 'televote'] : [],
      );
      if (era === 'splitFinalRestOfWorld') {
        expect(channelsOf(file, 'SF1'), where).toEqual([]);
      }
      if (
        era.startsWith('split') &&
        Number(edition.year) >= 2023 &&
        file.rounds.find((r) => r.stage === 'GF')
      ) {
        expect(
          Object.keys(
            file.rounds.find((r) => r.stage === 'GF')?.ballots.televote ?? {},
          ),
          where,
        ).toContain('WW');
      }
    }
  });

  it('agree with the Junior channels', () => {
    const expected: Partial<Record<VotingEra, string[]>> = {
      juniorTelevote: [],
      juniorHalfJury: [],
      juniorKidsJury: ['kids', 'national'],
      juniorThreeJuries: ['kids', 'adults', 'experts'],
      juniorOnline: ['jury', 'online'],
    };

    for (const edition of index.editions) {
      if (edition.series !== 'jesc') continue;
      const era = votingEraOf('jesc', edition.year);

      expect(
        channelsOf(fileOf('jesc', edition.year), 'GF'),
        `${edition.year}`,
      ).toEqual(expected[era]);
    }
  });
});
