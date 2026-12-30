import { describe, expect, it } from 'vitest';

import { buildDetail, FINAL, pointsReceived, stagesOf } from './contestDetail';

import type { ContestSnapshot } from '@/types/contestSnapshot';
import type { MyContestResult } from '@/types/myResults';

/** Points ids of the standard system: 12 is 9, 10 is 8. */
const [TWELVE, TEN] = [9, 8];

const contest = (over: Partial<MyContestResult> = {}): MyContestResult => ({
  id: 'c1',
  name: 'Nova',
  year: 2025,
  baseYear: 2025,
  contestType: 'esc',
  hostingCountryCode: 'SE',
  isPublic: false,
  winnerCode: 'SE',
  participantCodes: ['SE', 'NO', 'custom-1', 'DK'],
  gfResults: [
    { code: 'SE', points: 34, jury: 22, televote: 12 },
    { code: 'NO', points: 22, jury: 12, televote: 10 },
  ],
  semiResults: [
    {
      stageId: 'SF',
      name: 'Heat',
      results: [
        { code: 'NO', points: 12 },
        { code: 'custom-1', points: 10 },
      ],
    },
  ],
  gfVotingMode: 'JURY_AND_TELEVOTE',
  ...over,
});

const snapshot = (over: {
  setup?: Partial<ContestSnapshot['setup']>;
  votes?: Record<string, unknown>;
  states?: Record<string, unknown[]>;
}) =>
  ({
    setup: {
      baseYear: 2025,
      stages: [
        { id: 'SF', name: 'Heat', order: 0, participants: [] },
        // A final that isn't called GF.
        { id: 'big-night', name: 'Big night', order: 1, participants: [] },
      ],
      ...over.setup,
    },
    simulation: {
      stages: [
        { id: 'SF', isSameAsSetup: true },
        { id: 'big-night', isSameAsSetup: true },
      ],
      results: {
        predefinedVotes: over.votes ?? {
          'big-night': {
            jury: {
              NO: [['SE', TWELVE]],
              DK: [
                ['NO', TWELVE],
                ['SE', TEN],
              ],
            },
            televote: {
              NO: [['SE', TWELVE]],
              SE: [['NO', TEN]],
            },
          },
          SF: {
            jury: {
              DK: [
                ['NO', TWELVE],
                ['custom-1', TEN],
              ],
            },
          },
        },
      },
      countriesStateByStage: over.states ?? {
        SF: [
          { code: 'custom-1', juryPoints: 10 },
          { code: 'NO', juryPoints: 12 },
        ],
        'big-night': [
          { code: 'NO', juryPoints: 12, televotePoints: 10 },
          { code: 'SE', juryPoints: 22, televotePoints: 12 },
        ],
      },
    },
    customEntriesUsed: [{ code: 'custom-1', name: 'Atlantis', flag: 'a.svg' }],
  } as unknown as ContestSnapshot);

const songs = { SE: { artist: 'KAJ', song: 'Bara bada bastu' } };

describe('stagesOf', () => {
  it('puts the final first, with the channels it counted apart', () => {
    const [final, semi] = stagesOf(contest());

    expect(final).toMatchObject({ id: FINAL, isFinal: true, isSplit: true });
    expect(final.results[1]).toEqual({
      code: 'NO',
      place: 2,
      points: 22,
      jury: 12,
      televote: 10,
    });
    expect(semi).toMatchObject({ id: 'SF', name: 'Heat', isFinal: false });
    expect(stagesOf(contest({ gfVotingMode: 'JURY_ONLY' }))[0].isSplit).toBe(
      false,
    );
    expect(
      stagesOf(contest({ gfResults: [], semiResults: undefined })),
    ).toEqual([]);
  });
});

describe('buildDetail', () => {
  it('finds the final by its entries and reads every ballot', () => {
    const detail = buildDetail(contest(), snapshot({}), songs);
    const votes = detail.votes.get(FINAL);

    expect(votes?.channels).toEqual(['jury', 'televote']);
    expect(votes?.runningOrder).toEqual(['NO', 'SE']);
    expect(votes?.douze).toBe(12);
    expect(
      pointsReceived(votes?.ballots.jury ?? {}, 'SE', (code) => code),
    ).toEqual([
      { points: 12, voters: ['NO'] },
      { points: 10, voters: ['DK'] },
    ]);
    // The semi-final gains its channels.
    expect(detail.stages[1]).toMatchObject({ isSplit: true });
    expect(detail.stages[1].results[0]).toMatchObject({
      jury: 12,
      televote: 0,
    });
  });

  it('leaves out ballots that aren’t the board’s', () => {
    // The televote's points typed in by hand.
    const detail = buildDetail(
      contest(),
      snapshot({
        states: {
          'big-night': [
            { code: 'NO', juryPoints: 12, televotePoints: 99 },
            { code: 'SE', juryPoints: 22, televotePoints: 98 },
          ],
        },
      }),
      songs,
    );

    expect(detail.votes.get(FINAL)?.channels).toEqual(['jury']);
  });

  it('reads the contest’s own points, names, songs and jurors', () => {
    const detail = buildDetail(
      contest({ gfVotingMode: 'JURY_ONLY' }),
      snapshot({
        setup: {
          stages: [
            { id: 'SF', name: 'Heat', order: 0, participants: [] },
            {
              id: 'big-night',
              name: 'Big night',
              order: 1,
              participants: [],
              votingMode: 'JURY_ONLY',
            },
          ],
          pointsSystem: [
            { id: TWELVE, value: 20, showDouzePoints: true },
            { id: TEN, value: 5 },
          ],
          entryOverrides: { NO: { name: 'Norge' } },
          entrySongs: { SE: { artist: 'Loreen', song: 'Tattoo' } },
          jurors: [{ code: 'juror-1', name: 'Ana' }],
        },
        votes: {
          'big-night': {
            jury: {
              'juror-1': [
                ['SE', TWELVE],
                ['NO', TEN],
              ],
            },
          },
        },
        states: {
          'big-night': [
            { code: 'NO', juryPoints: 5 },
            { code: 'SE', juryPoints: 20 },
          ],
        },
      }),
      songs,
    );
    const votes = detail.votes.get(FINAL);

    expect(votes?.channels).toEqual(['jury']);
    expect(votes?.douze).toBe(20);
    expect(votes?.ballots.jury).toEqual({
      'juror-1': [
        ['SE', 20],
        ['NO', 5],
      ],
    });
    expect(detail.entryOf('NO')?.name).toBe('Norge');
    expect(detail.entryOf('custom-1')).toMatchObject({
      name: 'Atlantis',
      flag: 'a.svg',
    });
    expect(detail.voterOf('juror-1').name).toBe('Ana');
    expect(detail.songOf('SE')?.artist).toBe('Loreen');
  });

  it('shows the edition’s songs only in its year', () => {
    const song = (year: number) =>
      buildDetail(contest({ year }), snapshot({}), songs).songOf('SE');

    expect(song(2025)?.artist).toBe('KAJ');
    expect(song(2026)).toBeUndefined();
  });

  it('copes with a contest saved without votes', () => {
    const detail = buildDetail(
      contest(),
      snapshot({ votes: {}, states: {} }),
      songs,
    );

    expect(detail.votes.size).toBe(0);
    expect(detail.stages[0].results).toHaveLength(2);
  });
});
