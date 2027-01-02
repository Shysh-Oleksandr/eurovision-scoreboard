import { useShallow } from 'zustand/shallow';

import { useParadeCard } from '@/flagParade/store';
import { useLowerPointsListStore } from '@/lowerPoints/store';
import { StageVotingMode, VotingCountry } from '@/models';
import { useResultsStore } from '@/resultsSoFar/store';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { VoterKind, voterKindOf } from '@/state/jurors';
import {
  useBallotChannel,
  useVoterIndex,
} from '@/state/scoreboard/ballotRound';
import {
  isJuryTogether,
  isJuryTogetherPhase,
} from '@/state/scoreboard/juryAnnouncement';
import { useScoreboardStore } from '@/state/scoreboardStore';

export type VoterPhase =
  /**
   * A voter gives the points system to the board: a jury, a combined voter,
   * or a country's televote (`isTelevote`).
   */
  | 'jury'
  /** One country's televote points are entered, lowest jury score first. */
  | 'televote'
  /** ESC 2016-2018 style: a points value is revealed, the user picks who gets it. */
  | 'reveal'
  /** Nobody votes yet: every entry is shown first (docs/flag-parade.md). */
  | 'parade';

export interface VoterInfo {
  phase: VoterPhase;
  /** The voter (jury), the country receiving televote points, or the parade's entry. */
  country?: VotingCountry;
  /**
   * Every jury has voted and the televote waits for a press
   * (docs/results-so-far.md): the voting controls go. `country` is the last
   * voter, then the leader (`isLeader`).
   */
  atStop: boolean;
  isLeader?: boolean;
  /** 1-based position in the order of voters / televote entries. */
  index: number;
  total: number;
  /** Share of the round already done, 0-1. */
  progress: number;
  /** The jury value given next, or the televote value being revealed. */
  points: number;
  isCombined: boolean;
  /** The voters give their televote (docs/televote-by-country.md). */
  isTelevote: boolean;
  /** They gave their jury's points before: the words say which these are. */
  isSecondRound: boolean;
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
    votingMode,
    stageCountriesLength,
    televotingProgress,
    votingPoints,
    currentRevealTelevotePoints,
    juryTogether,
  } = useScoreboardStore(
    useShallow((state) => {
      const stage = state.getCurrentStage();

      return {
        votingMode: stage?.votingMode,
        stageCountriesLength: stage?.countries.length ?? 0,
        televotingProgress: state.televotingProgress,
        votingPoints: state.getVotingPoints(),
        currentRevealTelevotePoints: state.currentRevealTelevotePoints,
        juryTogether: isJuryTogetherPhase(stage),
      };
    }),
  );
  const channel = useBallotChannel();
  const voterIndex = useVoterIndex();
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
  const leaderCode = useResultsStore((state) => state.leaderCode);
  const paradeCard = useParadeCard();

  // Read imperatively; the subscriptions above (index, phase) keep it fresh.
  const votingCountry = getVotingCountry();
  const isCombined = votingMode === StageVotingMode.COMBINED;
  const isTelevote = channel === 'televote';
  const isSecondRound =
    isTelevote && votingMode === StageVotingMode.JURY_AND_TELEVOTE;

  if (paradeCard) {
    const { entry, index, total } = paradeCard;

    return {
      phase: 'parade',
      country: entry as VotingCountry,
      atStop,
      index,
      total,
      progress: index / total,
      points: 0,
      isCombined,
      isTelevote: false,
      isSecondRound: false,
      voterKind: 'countries',
      together: false,
      juryVoters: [],
    };
  }

  if (atStop) {
    const juryVoters = getStageVotingCountries(undefined, { channel: 'jury' });
    const stage = useScoreboardStore.getState().getCurrentStage();
    const leader = stage?.countries.find(({ code }) => code === leaderCode);
    const together = !leader && isJuryTogether(stage);

    return {
      phase: 'jury',
      country: leader ?? juryVoters[juryVoters.length - 1],
      atStop,
      isLeader: !!leader,
      index: juryVoters.length,
      total: juryVoters.length,
      progress: 1,
      points: 0,
      isCombined: false,
      isTelevote: false,
      isSecondRound: false,
      voterKind: voterKindOf(juryVoters),
      together,
      juryVoters: together ? juryVoters : [],
    };
  }

  if (channel) {
    const total = getVotingCountriesLength();
    const voters = getStageVotingCountries();

    return {
      phase: 'jury',
      country: votingCountry,
      atStop,
      index: voterIndex + 1,
      total,
      progress: total ? Math.min(voterIndex / total, 1) : 0,
      points: pointsAfterList ?? votingPoints,
      isCombined,
      isTelevote,
      isSecondRound,
      voterKind: voterKindOf(voters),
      together: juryTogether,
      juryVoters: juryTogether ? voters : [],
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
    isTelevote: false,
    isSecondRound: false,
    // The televote goes through the entries.
    voterKind: 'countries',
    together: false,
    juryVoters: [],
  };
};
