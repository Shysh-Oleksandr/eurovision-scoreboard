import { describe, expect, it } from 'vitest';

import {
  resolveStageDrawPoints,
  resolveStagePickQualifiers,
} from './stageOverrides';

import type { EventStage } from '@/models';

type PickStage = Pick<EventStage, 'qualifiesTo' | 'overrides'>;

const sendsOne: PickStage = {
  qualifiesTo: [{ targetStageId: 'F', amount: 0, minRank: 1, maxRank: 1 }],
};
const final: PickStage = { qualifiesTo: [] };

const on = { isPickQualifiersMode: true };
const off = { isPickQualifiersMode: false };

describe('resolveStagePickQualifiers', () => {
  it('never picks a stage that sends nobody on, whatever its id or choice', () => {
    expect(resolveStagePickQualifiers(final, on)).toBe(false);
    expect(resolveStagePickQualifiers({}, on)).toBe(false);
    expect(
      resolveStagePickQualifiers(
        { ...final, overrides: { pickQualifiers: true } },
        on,
      ),
    ).toBe(false);
    expect(resolveStagePickQualifiers(undefined, on)).toBe(false);
  });

  it('follows Settings while the stage has no choice of its own', () => {
    expect(resolveStagePickQualifiers(sendsOne, on)).toBe(true);
    expect(resolveStagePickQualifiers(sendsOne, off)).toBe(false);
  });

  it("puts the stage's own choice over Settings, both ways", () => {
    expect(
      resolveStagePickQualifiers(
        { ...sendsOne, overrides: { pickQualifiers: true } },
        off,
      ),
    ).toBe(true);
    expect(
      resolveStagePickQualifiers(
        { ...sendsOne, overrides: { pickQualifiers: false } },
        on,
      ),
    ).toBe(false);
  });
});

describe('resolveStageDrawPoints', () => {
  const values = (list: { value: number }[]) => list.map((p) => p.value);
  const eurovision = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map((value, id) => ({
    id,
    value,
    showDouzePoints: value === 12,
  }));
  const general = (isPickQualifiersMode: boolean) =>
    ({
      pointsSystem: eurovision,
      televotePointsSystem: eurovision,
      settings: {
        isPickQualifiersMode,
        splitPointsSystem: false,
        allowMultiplePointsToSameEntry: false,
      },
    } as unknown as Parameters<typeof resolveStageDrawPoints>[1]);
  const stage = (entries: number, maxRank: number, extra = {}) =>
    ({
      id: 'SF',
      countries: Array.from({ length: entries }, (_, i) => ({ code: `c${i}` })),
      qualifiesTo: [
        { targetStageId: 'F', amount: 0, minRank: 1, maxRank: 10 },
        ...(maxRank > 10
          ? [{ targetStageId: 'WC', amount: 0, minRank: 11, maxRank }]
          : []),
      ],
      ...extra,
    } as unknown as EventStage);

  it('ranks every entry when a picked stage sends on more places than a ballot reaches', () => {
    const drawn = resolveStageDrawPoints(stage(67, 15), general(true));

    expect(values(drawn.pointsSystem)).toHaveLength(67);
    expect(values(drawn.televotePointsSystem)[66]).toBe(67);
    expect(drawn.pointsSystem.some((p) => p.showDouzePoints)).toBe(false);
  });

  it('keeps its own points when a ballot reaches every place, or the stage is scored', () => {
    expect(
      values(resolveStageDrawPoints(stage(15, 10), general(true)).pointsSystem),
    ).toEqual(values(eurovision));
    expect(
      values(
        resolveStageDrawPoints(stage(67, 15), general(false)).pointsSystem,
      ),
    ).toEqual(values(eurovision));
  });
});
