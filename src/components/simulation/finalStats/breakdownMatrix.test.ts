import { describe, expect, it } from 'vitest';

import { buildMatrix, matrixShade } from './breakdownMatrix';

import { Country, EventStage, StageVotingMode } from '@/models';
import type { StageVotes } from '@/state/scoreboard/types';

const entry = (code: string) => ({ code, name: code, points: 0 } as Country);
const vote = (countryCode: string, points: number) => ({
  countryCode,
  points,
  pointsId: points,
  showDouzePointsAnimation: false,
});
const countries = [entry('SE'), entry('NO')];
const voters = [{ code: 'SE' }, { code: 'NO' }, { code: 'FI' }];
const votes = {
  jury: { FI: [vote('SE', 12)], NO: [vote('SE', 10)] },
  televote: { FI: [vote('NO', 12)], NO: [vote('SE', 8)] },
} as unknown as StageVotes;
const cells: Record<string, number> = {
  'SE:FI': 12,
  'SE:NO': 18,
  'NO:FI': 12,
  // Never counted: nobody votes for itself.
  'NO:NO': 99,
};
const getCellPoints = (country: string, voter: string) =>
  cells[`${country}:${voter}`] ?? '';

describe('buildMatrix', () => {
  const stage = {
    id: 'GF',
    countries,
    votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  } as unknown as EventStage;
  const input = { rankedCountries: countries, voters, getCellPoints, votes };

  it('has a cell per entry and voter, none for its own vote', () => {
    const { values, min } = buildMatrix({ ...input, stage, voteType: 'Total' });

    expect(values).toEqual([
      [0, 18, 12],
      [0, 0, 12],
    ]);
    expect(min).toBe(12);
  });

  it('tops out at a jury 12 plus a televote 12 when they are summed', () => {
    expect(buildMatrix({ ...input, stage, voteType: 'Total' }).top).toBe(24);
  });

  it('tops out at the highest cell on a stage with one vote', () => {
    const single = { ...stage, votingMode: StageVotingMode.TELEVOTE_ONLY };

    expect(
      buildMatrix({ ...input, stage: single, voteType: 'Total' }).top,
    ).toBe(18);
  });

  it('shades by the points, nothing without a top', () => {
    expect(matrixShade(24, 24)).toBe(26);
    expect(matrixShade(12, 24)).toBeLessThan(13);
    expect(matrixShade(0, 0)).toBe(0);
  });
});
