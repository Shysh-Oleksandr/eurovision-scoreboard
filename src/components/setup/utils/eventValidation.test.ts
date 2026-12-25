import { describe, expect, it } from 'vitest';

import { rankedPointsOverride, validateEventSetup } from './eventValidation';

import { PREDEFINED_SYSTEMS_MAP } from '@/data/data';
import { EventStage, StageVotingMode } from '@/models';

/*
 * The low-participants check (.scratch/national-final-scoring, issue 02):
 * one entry more than the point values only when a voter also competes.
 */

const t = (key: string, values?: Record<string, unknown>) =>
  values ? `${key} ${JSON.stringify(values)}` : key;

const general = {
  settings: {
    splitPointsSystem: false,
    allowMultiplePointsToSameEntry: false,
  },
  settingsPointsSystem: PREDEFINED_SYSTEMS_MAP.default,
  settingsTelevotePointsSystem: PREDEFINED_SYSTEMS_MAP.default,
} as unknown as Parameters<typeof validateEventSetup>[0];

const country = (code: string) => ({ code, name: code, flag: '' });
const codes = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);

const stage = (
  id: string,
  entries: string[],
  voters: string[],
  extra: Partial<EventStage> = {},
): EventStage =>
  ({
    id,
    name: id,
    order: 0,
    votingMode: StageVotingMode.JURY_AND_TELEVOTE,
    countries: entries.map(country),
    votingCountries: voters.map(country),
    isOver: false,
    isJuryVoting: true,
    ...extra,
  } as unknown as EventStage);

const validate = (stages: EventStage[]) =>
  validateEventSetup(general, { stages }, t);

describe('validateEventSetup: fewer entries than point values', () => {
  it("doesn't warn a national final with as many entries as point values", () => {
    // Vidbir: 9 entries + 1 from the wildcard, UA votes, 10 point values.
    const wildcard = stage('WC', codes('custom-nf-', 10), ['UA'], {
      votingMode: StageVotingMode.TELEVOTE_ONLY,
      qualifiesTo: [{ targetStageId: 'F', amount: 1 }],
    });
    const final = stage('F', codes('custom-nf-f', 9), ['UA'], { order: 1 });

    expect(validate([wildcard, final])).toBeNull();
  });

  it('warns a semi-final whose entries vote, with only as many entries as values', () => {
    const entries = codes('C', 10);
    const result = validate([
      stage('SF1', entries, entries, {
        qualifiesTo: [{ targetStageId: 'GF', amount: 5 }],
      }),
      stage('GF', codes('G', 5), [...entries, ...codes('G', 5)], {
        order: 1,
      }),
    ]);

    expect(result?.kind).toBe('warning');
    expect(result).toMatchObject({
      fewerEntries: { stageId: 'SF1', count: 9 },
    });
  });

  it('warns a national final one entry short, offering that many to 1', () => {
    const result = validate([stage('F', codes('custom-nf-', 9), ['UA'])]);

    expect(result).toMatchObject({
      kind: 'warning',
      fewerEntries: { stageId: 'F', count: 9 },
    });
  });

  it('is satisfied by the stage’s own count-to-1 points', () => {
    const result = validate([
      stage('F', codes('custom-nf-', 9), ['UA'], {
        overrides: { pointsSystem: rankedPointsOverride(9) },
      }),
    ]);

    expect(result).toBeNull();
  });
});

describe('rankedPointsOverride', () => {
  it('gives count to 1 to the jury and the televote, lowest first, no douze', () => {
    const o = rankedPointsOverride(4);

    expect(o.pointsSystem.map((p) => p.value)).toEqual([1, 2, 3, 4]);
    expect(o.televotePointsSystem.map((p) => p.value)).toEqual([1, 2, 3, 4]);
    expect(o.splitPointsSystem).toBe(true);
    expect(o.pointsSystem.some((p) => p.showDouzePoints)).toBe(false);
  });
});
