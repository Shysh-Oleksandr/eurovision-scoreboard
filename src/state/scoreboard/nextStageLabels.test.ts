import { describe, expect, it } from 'vitest';

import { Country, EventStage, StageVotingMode } from '../../models';

import { getNextStageLabels } from './nextStageLabels';
import { distributeQualifiers } from './qualification';

const country = (code: string, points = 0): Country => ({
  code,
  name: code,
  juryPoints: points,
  televotePoints: 0,
  points,
  lastReceivedPoints: null,
});

const stage = (
  id: string,
  name: string,
  countries: Country[],
  extra: Partial<EventStage> = {},
): EventStage => ({
  id,
  name,
  order: 0,
  votingMode: StageVotingMode.JURY_ONLY,
  countries,
  isOver: false,
  isJuryVoting: true,
  runningOrder: countries.map((c) => c.code),
  ...extra,
});

const heat = stage(
  'h1',
  'Heat 1',
  [country('AA', 40), country('BB', 90), country('CC', 10), country('DD', 70)],
  {
    isOver: true,
    qualifiesTo: [
      { targetStageId: 'q1', amount: 1, minRank: 1, maxRank: 1 },
      { targetStageId: 'q2', amount: 2, minRank: 2, maxRank: 3 },
    ],
  },
);
const stages = [
  heat,
  stage('q1', 'Quarter-Final 1', []),
  stage('q2', 'Quarter-Final 2', [country('FR')]),
];
const labels = { AA: 'QF2', BB: 'QF1', CC: 'NQ', DD: 'QF2' };

describe('getNextStageLabels', () => {
  it('names the stage each entry goes to, before and after Continue', () => {
    expect(getNextStageLabels(stages, 'h1', undefined)).toEqual(labels);
    expect(
      getNextStageLabels(
        distributeQualifiers(stages, 'h1', undefined),
        'h1',
        undefined,
      ),
    ).toEqual(labels);
  });

  it('says a qualifier was withdrawn', () => {
    const withdrawn = stages.map((s) =>
      s.id === 'q1'
        ? {
            ...s,
            withdrawals: [
              {
                code: 'BB',
                label: 'disqualified' as const,
                fromStageId: 'h1',
              },
            ],
          }
        : s,
    ) as EventStage[];

    expect(getNextStageLabels(withdrawn, 'h1', undefined)?.BB).toBe('DQ');
  });

  it('has none for a stage still voting or a final', () => {
    expect(
      getNextStageLabels([{ ...heat, isOver: false }], 'h1', undefined),
    ).toBeNull();
    expect(
      getNextStageLabels(
        [stage('GF', 'Grand Final', [country('AA')], { isOver: true })],
        'GF',
        undefined,
      ),
    ).toBeNull();
  });
});
