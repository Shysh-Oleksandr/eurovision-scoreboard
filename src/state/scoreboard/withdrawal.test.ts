import { describe, expect, it } from 'vitest';

import { Country, EventStage, StageVotingMode } from '../../models';

import { distributeQualifiers } from './qualification';
import {
  applyWithdrawalsToOrder,
  applyWithdrawalsToVoters,
  findNextInLine,
  getWithdrawableStages,
  stagesWithQualifiersSent,
  withdrawEntry,
} from './withdrawal';

import { reconcileRunningOrder } from '@/components/setup/post-setup/running-order/useRunningOrder';

const country = (
  code: string,
  points = 0,
  qualifiedFromStageIds?: string[],
): Country => ({
  code,
  name: code,
  juryPoints: points,
  televotePoints: 0,
  points,
  lastReceivedPoints: null,
  ...(qualifiedFromStageIds ? { qualifiedFromStageIds } : {}),
});

const stage = (
  id: string,
  countries: Country[],
  extra: Partial<EventStage> = {},
): EventStage => ({
  id,
  name: id,
  order: 0,
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  countries,
  isOver: false,
  isJuryVoting: true,
  runningOrder: countries.map((c) => c.code),
  ...extra,
});

const codes = (s: EventStage | undefined) => s?.countries.map((c) => c.code);

/** SF1 is over: AA, BB, CC qualified (3 places); DD, EE, FF didn't. */
const finishedSemi = () =>
  stage(
    'SF1',
    [
      country('AA', 100, ['SF1']),
      country('BB', 90, ['SF1']),
      country('CC', 80, ['SF1']),
      country('DD', 70),
      country('EE', 60),
      country('FF', 50),
    ],
    { isOver: true, qualifiesTo: [{ targetStageId: 'GF', amount: 3 }] },
  );

const finalWithQualifiers = (extra: Partial<EventStage> = {}) =>
  stage(
    'GF',
    [
      country('FR'),
      country('AA', 0, ['SF1']),
      country('BB', 0, ['SF1']),
      country('CC', 0, ['SF1']),
    ],
    { runningOrder: ['AA', 'FR', 'BB', 'CC'], ...extra },
  );

const base = {
  label: 'withdrawn' as const,
  votes: true,
  predefinedVotes: {},
  qualificationOrder: {},
};

describe('findNextInLine', () => {
  it('is the best-placed entry of the stage it qualified from that went on nowhere', () => {
    const stages = [finishedSemi(), finalWithQualifiers()];
    const next = findNextInLine(stages, 'GF', 'BB', {});

    expect(next?.country.code).toBe('DD');
    expect(next?.place).toBe(4);
    expect(next?.from.id).toBe('SF1');
  });

  it('is nobody for an entry that went straight to the stage', () => {
    const stages = [finishedSemi(), finalWithQualifiers()];

    expect(findNextInLine(stages, 'GF', 'FR', {})).toBeNull();
  });
});

describe('withdrawEntry', () => {
  it('puts the next in line in its place, in its running-order slot', () => {
    const result = withdrawEntry({
      ...base,
      stages: [finishedSemi(), finalWithQualifiers()],
      stageId: 'GF',
      code: 'AA',
      replace: true,
    });
    const [semi, final] = result!.stages;

    expect(result?.replacement?.code).toBe('DD');
    expect(codes(final)).toEqual(['FR', 'DD', 'BB', 'CC']);
    expect(final.runningOrder).toEqual(['DD', 'FR', 'BB', 'CC']);
    expect(final.countries.find((c) => c.code === 'DD')).toMatchObject({
      points: 0,
      qualifiedFromStageIds: ['SF1'],
    });
    expect(final.withdrawals).toEqual([
      {
        code: 'AA',
        label: 'withdrawn',
        fromStageId: 'SF1',
        replacedBy: 'DD',
        votes: true,
      },
    ]);
    // In the semi it came from, the next in line went on in its place.
    expect(
      semi.countries.find((c) => c.code === 'AA')?.qualifiedFromStageIds,
    ).toEqual([]);
    expect(
      semi.countries.find((c) => c.code === 'DD')?.qualifiedFromStageIds,
    ).toEqual(['SF1']);
    // Its points there stay.
    expect(semi.countries.find((c) => c.code === 'AA')?.points).toBe(100);
  });

  it('leaves the place empty when asked, and the halves shrink', () => {
    const result = withdrawEntry({
      ...base,
      stages: [finishedSemi(), finalWithQualifiers({ firstHalfSize: 2 })],
      stageId: 'GF',
      code: 'AA',
      replace: false,
      label: 'disqualified',
    });
    const [, final] = result!.stages;

    expect(result?.replacement).toBeNull();
    expect(codes(final)).toEqual(['FR', 'BB', 'CC']);
    expect(final.runningOrder).toEqual(['FR', 'BB', 'CC']);
    expect(final.firstHalfSize).toBe(1);
    expect(final.withdrawals?.[0]).toMatchObject({
      code: 'AA',
      label: 'disqualified',
      fromStageId: 'SF1',
    });
    expect(final.withdrawals?.[0].replacedBy).toBeUndefined();
  });

  it('leaves the place empty for a pre-qualified entry, even when replacing was asked', () => {
    const result = withdrawEntry({
      ...base,
      stages: [finishedSemi(), finalWithQualifiers()],
      stageId: 'GF',
      code: 'FR',
      replace: true,
    });

    expect(result?.replacement).toBeNull();
    expect(codes(result!.stages[1])).toEqual(['AA', 'BB', 'CC']);
    expect(result?.withdrawal.fromStageId).toBeUndefined();
  });

  it("won't leave a stage with fewer than two entries", () => {
    const tiny = stage('GF', [country('FR'), country('DE')]);

    expect(
      withdrawEntry({
        ...base,
        stages: [tiny],
        stageId: 'GF',
        code: 'FR',
        replace: false,
      }),
    ).toBeNull();
  });

  it('skips entries already withdrawn when the replacement is withdrawn too', () => {
    const first = withdrawEntry({
      ...base,
      stages: [finishedSemi(), finalWithQualifiers()],
      stageId: 'GF',
      code: 'AA',
      replace: true,
    });
    const second = withdrawEntry({
      ...base,
      stages: first!.stages,
      stageId: 'GF',
      code: 'DD',
      replace: true,
    });

    expect(second?.replacement?.code).toBe('EE');
    expect(codes(second!.stages[1])).toEqual(['FR', 'EE', 'BB', 'CC']);
    expect(second!.stages[1].withdrawals?.map((w) => w.code)).toEqual([
      'AA',
      'DD',
    ]);
  });

  it('updates the voters the stage already holds', () => {
    const voters = ['FR', 'AA', 'BB', 'CC', 'DD'].map((code) => ({
      code,
      name: code,
    }));
    const kept = withdrawEntry({
      ...base,
      stages: [
        finishedSemi(),
        finalWithQualifiers({ votingCountries: voters }),
      ],
      stageId: 'GF',
      code: 'AA',
      replace: true,
    });
    const silent = withdrawEntry({
      ...base,
      stages: [
        finishedSemi(),
        finalWithQualifiers({
          votingCountries: voters,
          voterChannels: { AA: 'jury' },
        }),
      ],
      stageId: 'GF',
      code: 'AA',
      replace: true,
      votes: false,
    });

    expect(kept!.stages[1].votingCountries?.map((v) => v.code)).toEqual([
      'FR',
      'AA',
      'BB',
      'CC',
      'DD',
    ]);
    expect(silent!.stages[1].votingCountries?.map((v) => v.code)).toEqual([
      'FR',
      'BB',
      'CC',
      'DD',
    ]);
    expect(silent!.stages[1].voterChannels).toBeUndefined();
  });

  it('gives the next in line the withdrawn entry’s number in Pick qualifiers mode', () => {
    const result = withdrawEntry({
      ...base,
      stages: [finishedSemi(), finalWithQualifiers()],
      stageId: 'GF',
      code: 'BB',
      replace: true,
      qualificationOrder: { SF1: { AA: 1, BB: 2, CC: 3 } },
    });

    expect(result?.qualificationOrder).toEqual({
      SF1: { AA: 1, DD: 2, CC: 3 },
    });
  });
});

describe('the stages an entry can be taken out of', () => {
  it('are the ones after the stage on the board', () => {
    const sf2 = stage('SF2', [country('GG'), country('HH'), country('II')]);
    const stages = [finishedSemi(), sf2, finalWithQualifiers()];

    expect(getWithdrawableStages(stages, 'SF1').map((s) => s.id)).toEqual([
      'SF2',
      'GF',
    ]);
    expect(getWithdrawableStages(stages, 'GF')).toEqual([]);
    expect(getWithdrawableStages(stages, null)).toEqual([]);
  });

  it('hold a finished stage’s qualifiers before Continue sends them on', () => {
    const final = stage('GF', [country('FR'), country('DE')]);
    const stages = stagesWithQualifiersSent({
      eventStages: [finishedSemi(), final],
      currentStageId: 'SF1',
      predefinedVotes: {},
    });

    expect(codes(stages[1])).toEqual(['FR', 'DE', 'AA', 'BB', 'CC']);
  });
});

describe('a replayed contest', () => {
  it('doesn’t send a withdrawn entry on again', () => {
    const final = stage('GF', [country('FR'), country('DD')], {
      withdrawals: [
        {
          code: 'AA',
          label: 'withdrawn',
          fromStageId: 'SF1',
          replacedBy: 'DD',
          votes: true,
        },
      ],
    });
    const result = distributeQualifiers(
      [finishedSemi(), final],
      'SF1',
      undefined,
    );

    expect(codes(result[1])).toEqual(['FR', 'DD', 'BB', 'CC']);
  });
});

describe('applyWithdrawalsToOrder', () => {
  it('replaces in place or leaves out', () => {
    expect(
      applyWithdrawalsToOrder(
        ['FR', 'AA', 'BB'],
        [
          { code: 'AA', label: 'withdrawn', replacedBy: 'DD', votes: true },
          { code: 'BB', label: 'disqualified', votes: true },
        ],
      ),
    ).toEqual(['FR', 'DD']);
  });
});

describe('applyWithdrawalsToVoters', () => {
  const lookup = (code: string) => ({ code, name: code });

  it('keeps a withdrawn entry voting, or not', () => {
    const voters = [{ code: 'FR', name: 'FR' }];

    expect(
      applyWithdrawalsToVoters(
        voters,
        [{ code: 'AA', label: 'withdrawn', votes: true }],
        lookup,
      ).map((v) => v.code),
    ).toEqual(['FR', 'AA']);
    expect(
      applyWithdrawalsToVoters(
        [...voters, { code: 'AA', name: 'AA' }],
        [{ code: 'AA', label: 'withdrawn', votes: false }],
        lookup,
      ).map((v) => v.code),
    ).toEqual(['FR']);
  });
});

describe('reconcileRunningOrder', () => {
  const countries = (list: string[]) =>
    list.map((code) => ({ code, name: code }));

  it('keeps the user’s order, puts a replacement in its slot and closes a gap', () => {
    expect(
      reconcileRunningOrder(
        ['CC', 'AA', 'BB', 'FR'],
        2,
        countries(['FR', 'DD', 'BB', 'CC']),
        { AA: 'DD' },
      ),
    ).toEqual({ codes: ['CC', 'DD', 'BB', 'FR'], firstHalfSize: 2 });

    expect(
      reconcileRunningOrder(
        ['CC', 'AA', 'BB', 'FR'],
        2,
        countries(['FR', 'BB', 'CC']),
      ),
    ).toEqual({ codes: ['CC', 'BB', 'FR'], firstHalfSize: 1 });
  });
});
