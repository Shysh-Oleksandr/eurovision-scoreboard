import { describe, expect, it } from 'vitest';

import { moveStage, targetCount } from './stageOrder';

import { EventStage } from '@/models';

const stage = (
  id: string,
  order: number,
  qualifiesTo?: EventStage['qualifiesTo'],
): EventStage =>
  ({ id, name: id.toUpperCase(), order, qualifiesTo } as EventStage);

describe('moveStage', () => {
  it('renumbers the stages in their new order', () => {
    const { stages, removedTargets } = moveStage(
      [stage('sf2', 1), stage('sf1', 0), stage('gf', 2)],
      0,
      1,
    );

    expect(stages.map((s) => [s.id, s.order])).toEqual([
      ['sf2', 0],
      ['sf1', 1],
      ['gf', 2],
    ]);
    expect(removedTargets).toEqual([]);
  });

  it('drops targets that now run earlier and names them', () => {
    const heat = stage('heat', 0, [{ targetStageId: 'semi', amount: 5 }]);
    const semi = stage('semi', 1, [{ targetStageId: 'gf', amount: 10 }]);
    const { stages, removedTargets } = moveStage(
      [heat, semi, stage('gf', 2)],
      1,
      0,
    );

    expect(stages.find((s) => s.id === 'heat')?.qualifiesTo).toEqual([]);
    expect(stages.find((s) => s.id === 'semi')?.qualifiesTo).toHaveLength(1);
    expect(removedTargets).toEqual(['SEMI']);
  });
});

describe('targetCount', () => {
  it('counts places when set by place', () => {
    expect(targetCount({ amount: 3, minRank: 1, maxRank: 10 })).toBe(10);
    expect(targetCount({ amount: 3 })).toBe(3);
  });
});
