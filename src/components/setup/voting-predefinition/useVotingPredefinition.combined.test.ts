import { beforeEach, describe, expect, it } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useVotingPredefinition } from './useVotingPredefinition';

import { EventStage, StageVotingMode, StageVotingType } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { combineBallot } from '@/state/scoreboard/combinedBallot';
import type { StageVotes } from '@/state/scoreboard/types';

/*
 * The votes matrix on a combined stage (docs/combined-voting.md §3): the
 * halves decide the ballots until "Set by hand" or Totals set them directly.
 */

const codes = Array.from({ length: 14 }, (_, i) => `C${i + 1}`);
const countries = codes.map((code) => ({ code, name: code, flag: '' }));
const stage = {
  id: 'GF',
  name: 'Grand Final',
  votingMode: StageVotingMode.COMBINED,
  countries,
} as unknown as EventStage;

const consistentFor = (votes: Partial<StageVotes>, voter: string) => {
  const { pointsSystem } = useGeneralStore.getState();

  return combineBallot({
    combineBy: 'ranks',
    jury: { ballot: votes.jury![voter], rest: votes.rankingRest!.jury![voter] },
    televote: {
      ballot: votes.televote![voter],
      rest: votes.rankingRest!.televote![voter],
    },
    candidates: codes.filter((code) => code !== voter),
    pointsSystem,
  });
};

beforeEach(() => {
  useGeneralStore.setState((s) => ({
    settings: {
      ...s.settings,
      splitPointsSystem: false,
      allowMultiplePointsToSameEntry: false,
    },
  }));
  useCountriesStore.setState({
    configuredEventStages: [{ ...stage, votingCountries: countries }],
  });
});

describe('useVotingPredefinition on a combined stage', () => {
  it('works each ballot out from the halves, also after an edit', () => {
    const { result } = renderHook(() => useVotingPredefinition({ stage }));

    act(() => {
      result.current.randomizeAll();
    });

    expect(result.current.votes?.fromHalves).toBe(true);
    expect(result.current.voteTypeOptions).toEqual([
      StageVotingType.JURY,
      StageVotingType.TELEVOTE,
    ]);
    // The Combined tab is read-only while the halves decide.
    expect(result.current.isTotalOrCombinedVoteType).toBe(true);
    expect(result.current.validateAllBeforeSave().ok).toBe(true);

    act(() => result.current.setSelectedType(StageVotingType.JURY));

    const before = result.current.votes!;
    const [top] = [...before.jury!.C1].sort((a, b) => b.points - a.points);
    const [unpointed] = before.rankingRest!.jury!.C1;

    // C1's jury gives its top points to the first song it had left out.
    act(() => {
      result.current.pickPoint(unpointed, 'C1', top.pointsId);
    });

    const after = result.current.votes!;

    expect(
      after.jury!.C1.find((vote) => vote.pointsId === top.pointsId)
        ?.countryCode,
    ).toBe(unpointed);
    expect(after.rankingRest!.jury!.C1).not.toContain(unpointed);
    expect(after.combined!.C1).toEqual(consistentFor(after, 'C1'));
    expect(after.combined!.C2).toBe(before.combined!.C2);
  });

  it('edits the combined ballots themselves once set by hand', () => {
    const { result } = renderHook(() => useVotingPredefinition({ stage }));

    act(() => {
      result.current.randomizeAll();
    });

    const { combined } = result.current.votes!;

    act(() => result.current.setCombinedByHand());

    expect(result.current.isDirectCombinedStage).toBe(true);
    expect(result.current.voteTypeOptions).toEqual([]);
    expect(result.current.activeSource).toBe('combined');
    expect(result.current.votes).toEqual({ combined });
    expect(result.current.validateAllBeforeSave().ok).toBe(true);

    const [given] = combined!.C1;

    act(() => {
      result.current.clearCellPoints(given.countryCode, 'C1');
    });

    const check = result.current.validateAllBeforeSave();

    expect(check.ok).toBe(false);
    expect(check.errors.map((error) => error.label)).toEqual(['C1 (combined)']);
  });

  it('sets the ballots directly from typed totals', () => {
    const { result } = renderHook(() => useVotingPredefinition({ stage }));

    act(() => {
      result.current.randomizeAll();
    });
    act(() => {
      result.current.setTotal('C1', 'combined', 40);
    });

    expect(Object.keys(result.current.votes ?? {})).toEqual(['combined']);
    expect(result.current.getChannelTotals().combined?.C1).toBe(40);
    expect(result.current.isDirectCombinedStage).toBe(true);
    expect(result.current.validateAllBeforeSave().ok).toBe(true);
  });

  it('saves a stage where every voter votes with its televote only', () => {
    const voterChannels = Object.fromEntries(
      codes.map((code) => [code, 'televote' as const]),
    );
    const televoteStage = { ...stage, voterChannels };

    useCountriesStore.setState({
      configuredEventStages: [{ ...televoteStage, votingCountries: countries }],
    });

    const { result } = renderHook(() =>
      useVotingPredefinition({ stage: televoteStage }),
    );

    act(() => {
      result.current.randomizeAll();
    });

    const votes = result.current.votes!;

    expect(votes.jury).toEqual({});
    expect(votes.combined!.C1).toEqual(votes.televote!.C1);
    expect(result.current.validateAllBeforeSave().ok).toBe(true);

    // The Jury tab has no voters to show.
    act(() => result.current.setSelectedType(StageVotingType.JURY));
    expect(result.current.votingCountries).toEqual([]);
  });
});
