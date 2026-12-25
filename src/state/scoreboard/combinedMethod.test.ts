import { describe, expect, it } from 'vitest';

import { EventStage, StageVotingMode } from '../../models';
import { useGeneralStore } from '../generalStore';

import { combineBallot, CombineBy } from './combinedBallot';
import { drawStageVotes, rederiveCombinedVotes } from './predefinitionActions';
import { StageVotes } from './types';
import { predefineStageVotes } from './votesPredefinition';

/*
 * A combined stage's method (`combineBy`, docs/combined-voting.md): the
 * engine and Quick result use it, and changing it works the ballots out
 * again from the halves.
 */

const codes = Array.from({ length: 16 }, (_, i) => `C${i + 1}`);
const countries = codes.map((code) => ({
  code,
  name: code,
  flag: '',
  juryPoints: 0,
  televotePoints: 0,
  points: 0,
  lastReceivedPoints: null,
}));
const stageWith = (combineBy?: CombineBy) =>
  ({
    id: 'GF',
    name: 'Grand Final',
    order: 0,
    votingMode: StageVotingMode.COMBINED,
    ...(combineBy ? { combineBy } : {}),
    countries,
    votingCountries: countries.map(({ code, name, flag }) => ({
      code,
      name,
      flag,
    })),
    isOver: false,
    isJuryVoting: true,
  } as unknown as EventStage);

/** Every voter's ballot is what its halves give by `combineBy`. */
const expectBallotsBy = (votes: Partial<StageVotes>, combineBy: CombineBy) => {
  const { pointsSystem } = useGeneralStore.getState();

  codes.forEach((voter) => {
    expect(votes.combined![voter]).toEqual(
      combineBallot({
        combineBy,
        jury: {
          ballot: votes.jury![voter],
          rest: votes.rankingRest!.jury![voter],
        },
        televote: {
          ballot: votes.televote![voter],
          rest: votes.rankingRest!.televote![voter],
        },
        candidates: codes.filter((code) => code !== voter),
        pointsSystem,
      }),
    );
  });
};

describe('a combined stage’s method', () => {
  it('draws the ballots by it (Quick result too)', () => {
    expectBallotsBy(drawStageVotes(stageWith('points')), 'points');
    expectBallotsBy(drawStageVotes(stageWith()), 'ranks');
  });

  it('works the ballots out again when it changes', () => {
    const { pointsSystem } = useGeneralStore.getState();
    const stage = stageWith();
    const drawn = predefineStageVotes(
      stage.countries,
      stage.votingCountries!,
      StageVotingMode.COMBINED,
      {},
      50,
      50,
      pointsSystem,
      pointsSystem,
    );

    expectBallotsBy(drawn, 'ranks');

    const rederived = rederiveCombinedVotes(stageWith('points'), drawn);

    expectBallotsBy(rederived, 'points');
    // The halves themselves don't change.
    expect(rederived.jury).toEqual(drawn.jury);
    expect(rederived.televote).toEqual(drawn.televote);
    // Some ballot differs, or the two methods would be the same.
    expect(rederived.combined).not.toEqual(drawn.combined);
  });

  it('leaves ballots made directly as they are', () => {
    const direct = { combined: drawStageVotes(stageWith()).combined };

    expect(rederiveCombinedVotes(stageWith('points'), direct)).toBe(direct);
  });
});

describe('countries that vote with one half', () => {
  const withChannels = (combineBy?: CombineBy) =>
    ({
      ...stageWith(combineBy),
      votingCountries: [
        ...stageWith().votingCountries!,
        { code: 'WW', name: 'Rest of the World', flag: '' },
      ],
      // C1's jury only; C2's televote only; WW keeps its default, televote.
      voterChannels: { C1: 'jury', C2: 'televote' },
    } as EventStage);

  it.each(['points', 'ranks'] as const)(
    'give that half’s ballot whole (%s added)',
    (combineBy) => {
      const votes = drawStageVotes(withChannels(combineBy));

      expect(votes.combined!.C1).toEqual(votes.jury!.C1);
      expect(votes.televote!.C1).toBeUndefined();
      expect(votes.combined!.C2).toEqual(votes.televote!.C2);
      expect(votes.jury!.C2).toBeUndefined();
      // Everyone else still has both halves behind one ballot.
      expect(votes.jury!.C3).toBeDefined();
      expect(votes.televote!.C3).toBeDefined();
    },
  );

  it('lets the Rest of the World vote with its televote', () => {
    const votes = drawStageVotes(withChannels());

    expect(votes.combined!.WW).toHaveLength(10);
    expect(votes.combined!.WW).toEqual(votes.televote!.WW);
    expect(votes.jury!.WW).toBeUndefined();
  });
});
