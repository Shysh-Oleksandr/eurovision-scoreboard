import { describe, expect, it } from 'vitest';

import { Country, EventStage, StageVotingMode } from '../../models';

import { distributeQualifiers } from './qualification';

const country = (code: string, points = 0, televotePoints = 0): Country => ({
  code,
  name: code,
  juryPoints: points - televotePoints,
  televotePoints,
  points,
  lastReceivedPoints: null,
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

describe('distributeQualifiers', () => {
  it('sends the top entries of a finished stage to the next one by amount, after its pre-qualifiers', () => {
    const semi = stage(
      'SF1',
      [
        country('AA', 40),
        country('BB', 90),
        country('CC', 10),
        country('DD', 70),
      ],
      { isOver: true, qualifiesTo: [{ targetStageId: 'GF', amount: 2 }] },
    );
    const final = stage('GF', [country('FR'), country('DE')]);

    const result = distributeQualifiers([semi, final], 'SF1', undefined);
    const gf = result.find((s) => s.id === 'GF');

    expect(codes(gf)?.sort()).toEqual(['BB', 'DD', 'DE', 'FR']);
    expect(gf?.runningOrder).toEqual(['FR', 'DE', 'BB', 'DD']);
    // Qualifiers start the next stage from zero.
    expect(gf?.countries.find((c) => c.code === 'BB')).toMatchObject({
      points: 0,
      juryPoints: 0,
      televotePoints: 0,
      isVotingFinished: false,
    });
    // The finished stage itself is left as it was.
    expect(result.find((s) => s.id === 'SF1')).toBe(semi);
  });

  it('splits places between stages by rank: the final and a second chance', () => {
    const heat = stage(
      'H1',
      [
        country('AA', 60),
        country('BB', 50),
        country('CC', 40),
        country('DD', 30),
        country('EE', 20),
      ],
      {
        isOver: true,
        qualifiesTo: [
          { targetStageId: 'GF', amount: 0, minRank: 1, maxRank: 2 },
          { targetStageId: 'SC', amount: 0, minRank: 3, maxRank: 4 },
        ],
      },
    );

    const result = distributeQualifiers(
      [heat, stage('SC', []), stage('GF', [])],
      'H1',
      undefined,
    );

    expect(codes(result.find((s) => s.id === 'GF'))).toEqual(['AA', 'BB']);
    expect(codes(result.find((s) => s.id === 'SC'))).toEqual(['CC', 'DD']);
  });

  it('breaks a tie on points with the televote, then the running order', () => {
    const semi = stage(
      'SF1',
      [
        country('AA', 50, 10),
        country('BB', 50, 30),
        country('CC', 20),
        country('DD', 20),
      ],
      { isOver: true, qualifiesTo: [{ targetStageId: 'GF', amount: 3 }] },
    );

    // DD performed before CC.
    semi.runningOrder = ['DD', 'AA', 'BB', 'CC'];

    const result = distributeQualifiers(
      [semi, stage('GF', [])],
      'SF1',
      undefined,
    );

    expect(result.find((s) => s.id === 'GF')?.runningOrder).toEqual([
      'BB',
      'AA',
      'DD',
    ]);
  });

  it('adds nobody twice when a qualifier is already in the target stage', () => {
    const semi = stage('SF1', [country('AA', 10), country('BB', 5)], {
      isOver: true,
      qualifiesTo: [{ targetStageId: 'GF', amount: 1 }],
    });
    const final = stage('GF', [country('AA')]);

    const result = distributeQualifiers([semi, final], 'SF1', undefined);

    expect(codes(result.find((s) => s.id === 'GF'))).toEqual(['AA']);
  });
});
