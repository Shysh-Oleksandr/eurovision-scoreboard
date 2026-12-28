import { useShallow } from 'zustand/shallow';

import { useLowerPointsListStore } from '@/lowerPoints/store';
import { StageVotingMode, VotingCountry } from '@/models';
import { useResultsStore } from '@/resultsSoFar/store';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { VoterKind, voterKindOf } from '@/state/jurors';
import {
  isJuryTogether,
  isJuryTogetherPhase,
} from '@/state/scoreboard/juryAnnouncement';
import { useScoreboardStore } from '@/state/scoreboardStore';

export type VoterPhase =
  /** A jury (or combined) voter gives the points system to the board. */
  | 'jury'
  /** One country's televote points are entered, lowest jury score first. */
  | 'televote'
  /** ESC 2016-2018 style: a points value is revealed, the user picks who gets it. */
  | 'reveal';

export interface VoterInfo {
  phase: VoterPhase;
  /** The voter (jury) or the country receiving televote points. */
  country?: VotingCountry;
  /**
   * Every jury has voted and the televote waits for a press
   * (docs/results-so-far.md): the last voter stays, the voting controls go.
   */
  atStop: boolean;
  /** 1-based position in the order of voters / televote entries. */
  index: number;
  total: number;
  /** Share of the round already done, 0-1. */
  progress: number;
  /** The jury value given next, or the televote value being revealed. */
  points: number;
  isCombined: boolean;
  /** Who the round's voters are: the caption says jurors or voters when some are jurors. */
  voterKind: VoterKind;
  /**
   * The jury announces all at once (docs/jurors.md): the window shows the
   * whole jury (`juryVoters`) and the controls one button.
   */
  together: boolean;
  juryVoters: VotingCountry[];
}

/**
 * Who is voting right now, how far the round is and which value goes next:
 * the facts the spokesperson window, the sheet's peek and the stripe show.
 */
export const useVoterInfo = (): VoterInfo => {
  const {
    isJuryVoting,
    votingMode,
    stageCountriesLength,
    votingCountryIndex,
    televotingProgress,
    votingPoints,
    currentRevealTelevotePoints,
    juryTogether,
  } = useScoreboardStore(
    useShallow((state) => {
      const stage = state.getCurrentStage();

      return {
        isJuryVoting: !!stage?.isJuryVoting,
        votingMode: stage?.votingMode,
        stageCountriesLength: stage?.countries.length ?? 0,
        votingCountryIndex: state.votingCountryIndex,
        televotingProgress: state.televotingProgress,
        votingPoints: state.getVotingPoints(),
        currentRevealTelevotePoints: state.currentRevealTelevotePoints,
        juryTogether: isJuryTogetherPhase(stage),
      };
    }),
  );
  const revealTelevoteLowestToHighest = useGeneralStore(
    (state) => state.settings.revealTelevoteLowestToHighest,
  );
  const getVotingCountry = useCountriesStore((state) => state.getVotingCountry);
  const getVotingCountriesLength = useCountriesStore(
    (state) => state.getVotingCountriesLength,
  );
  const getStageVotingCountries = useCountriesStore(
    (state) => state.getStageVotingCountries,
  );

  // While the list of lower points is up, the next value is the one after it.
  const pointsAfterList = useLowerPointsListStore(
    (state) => state.list?.nextPoints,
  );

  const atStop = useResultsStore((state) => state.phase === 'stop');

  // Read imperatively; the subscriptions above (index, phase) keep it fresh.
  const votingCountry = getVotingCountry();
  const isCombined = votingMode === StageVotingMode.COMBINED;

  if (atStop) {
    const juryVoters = getStageVotingCountries(undefined, { channel: 'jury' });
    const together = isJuryTogether(
      useScoreboardStore.getState().getCurrentStage(),
    );

    return {
      phase: 'jury',
      country: juryVoters[juryVoters.length - 1],
      atStop,
      index: juryVoters.length,
      total: juryVoters.length,
      progress: 1,
      points: 0,
      isCombined: false,
      voterKind: voterKindOf(juryVoters),
      together,
      juryVoters: together ? juryVoters : [],
    };
  }

  if (isJuryVoting) {
    const total = getVotingCountriesLength();
    const juryVoters = getStageVotingCountries();

    return {
      phase: 'jury',
      country: votingCountry,
      atStop,
      index: votingCountryIndex + 1,
      total,
      progress: total ? Math.min(votingCountryIndex / total, 1) : 0,
      points: pointsAfterList ?? votingPoints,
      isCombined,
      voterKind: voterKindOf(juryVoters),
      together: juryTogether,
      juryVoters: juryTogether ? juryVoters : [],
    };
  }

  return {
    phase: revealTelevoteLowestToHighest ? 'reveal' : 'televote',
    country: revealTelevoteLowestToHighest ? undefined : votingCountry,
    atStop,
    index: televotingProgress + 1,
    total: stageCountriesLength,
    progress: stageCountriesLength
      ? Math.min(televotingProgress / stageCountriesLength, 1)
      : 0,
    points: currentRevealTelevotePoints ?? 0,
    isCombined,
    // The televote goes through the entries.
    voterKind: 'countries',
    together: false,
    juryVoters: [],
  };
};
