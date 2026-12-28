import { describe, expect, it } from 'vitest';

import { resolveStagePickQualifiers } from './stageOverrides';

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
