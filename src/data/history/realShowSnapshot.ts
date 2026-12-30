import {
  EditionHistory,
  HistoryChannel,
  HistoryRound,
  historyRunningOrder,
  historyStageVotes,
} from './editionHistory';
import {
  isTelevoteByBallot,
  replayCombineBy,
  replayVoters,
  replayVotingMode,
  roundVoters,
} from './roundRules';

import { CONTEST_TYPE_NAMES } from '@/data/contestTypes';
import type { EntryOverrides } from '@/data/countries/entryOverrides';
import {
  BaseCountry,
  LineupVoter,
  PointsItem,
  StageId,
  StageVotingMode,
  VoterChannels,
  VotingCountry,
} from '@/models';
import { normalizeVoterChannels } from '@/state/scoreboard/voterChannels';
import type { Contest } from '@/types/contest';
import type {
  CompactStageVotes,
  ContestSnapshot,
} from '@/types/contestSnapshot';

/*
 * A real show as a saved contest, so it replays through the same path as a
 * saved contest's Replay (`applyContestSnapshotToStores` in presentation
 * mode): the edition's real stages, voting systems, running orders, voters
 * and ballots (docs/edition-history.md §6), or its final with some of the
 * real ballots left out (a what-if, §7).
 */

const REST_OF_WORLD = 'WW';

const SEMI_NAMES: Record<string, string> = {
  [StageId.SF1]: 'Semi-Final 1',
  [StageId.SF2]: 'Semi-Final 2',
};

/**
 * A what-if: the real final with some of its ballots left out. Always the
 * final alone, with the real finalists: changed semi-finals would send
 * countries to the final without real votes there.
 */
export type WhatIf = {
  /** Only this channel's ballots count (a final with both). */
  only?: 'jury' | 'televote';
  /** The Rest of the World's televote doesn't count. */
  withoutRestOfWorld?: boolean;
  /** Countries whose ballots don't count. They still sing. */
  leftOut?: string[];
};

/** Whether the what-if changes anything at all. */
export const isWhatIf = (whatIf: WhatIf | undefined): whatIf is WhatIf =>
  !!whatIf &&
  !!(whatIf.only || whatIf.withoutRestOfWorld || whatIf.leftOut?.length);

const finalRound = (history: EditionHistory) =>
  history.rounds.find((round) => round.stage === StageId.GF)!;

/** The switches an edition's final can take. */
export const whatIfOptions = (history: EditionHistory) => {
  const final = finalRound(history);
  const voters = roundVoters(final);

  return {
    /** Juries only / Televote only: the final had both. */
    channels: !!final.ballots.jury && !!final.ballots.televote,
    /** Without the Rest of the World: it voted in the final. */
    restOfWorld: voters.has(REST_OF_WORLD),
    /** Who can be left out. */
    voters: [...voters].filter((code) => code !== REST_OF_WORLD),
    finalists: final.entries.length,
  };
};

/**
 * How a what-if shows the final: with one channel, as that channel alone
 * (the televote revealed as it is today); otherwise as the real final.
 */
const whatIfVotingMode = (round: HistoryRound, whatIf: WhatIf) =>
  whatIf.only === 'jury' && round.ballots.jury
    ? StageVotingMode.JURY_ONLY
    : whatIf.only === 'televote' && round.ballots.televote
    ? StageVotingMode.TELEVOTE_ONLY
    : replayVotingMode(round);

/** The final with the what-if's ballots left out. */
const applyWhatIf = (round: HistoryRound, whatIf: WhatIf): HistoryRound => {
  const dropped = new Set([
    ...(whatIf.leftOut ?? []),
    ...(whatIf.withoutRestOfWorld ? [REST_OF_WORLD] : []),
  ]);
  // One channel only where the final had both.
  const only = whatIf.only && round.ballots[whatIf.only] ? whatIf.only : null;
  const channels = (Object.keys(round.ballots) as HistoryChannel[]).filter(
    (channel) => !only || channel === only,
  );

  return {
    ...round,
    ballots: Object.fromEntries(
      channels.map((channel) => [
        channel,
        Object.fromEntries(
          Object.entries(round.ballots[channel] ?? {}).filter(
            ([voter]) => !dropped.has(voter),
          ),
        ),
      ]),
    ),
  };
};

/**
 * How many of a semi-final's qualifiers its ranking picks. In 2008 and 2009
 * a jury picked one qualifier from outside the top 10, which the ballots
 * can't do: the ranking takes the top 9 and the jury's pick waits in the
 * final. (The Netherlands, disqualified after qualifying in 2024, counts:
 * the semi-final really put it through.)
 */
export const qualifiersByRanking = (round: HistoryRound) => {
  const qualifiers = round.entries.filter((entry) => entry.qualified);

  return qualifiers.filter((entry) => entry.place <= qualifiers.length).length;
};

/**
 * Who votes in which channel, when the round has both. So far only the Rest
 * of the World differs (televote only), which is the app's default anyway:
 * only what differs from the defaults is kept (`normalizeVoterChannels`). A
 * televote-only final shown as COMBINED has every voter on the televote.
 */
const replayVoterChannels = (
  round: HistoryRound,
  voters: string[],
  votingMode: StageVotingMode,
): VoterChannels | undefined => {
  if (isTelevoteByBallot(round, votingMode)) {
    return normalizeVoterChannels(
      voters.map((code) => ({ code } as VotingCountry)),
      Object.fromEntries(voters.map((code) => [code, 'televote' as const])),
    );
  }

  if (!round.ballots.jury || !round.ballots.televote) return undefined;

  const jury = new Set(Object.keys(round.ballots.jury));
  const televote = new Set(Object.keys(round.ballots.televote));
  const channels: VoterChannels = {};

  voters.forEach((code) => {
    channels[code] =
      jury.has(code) && televote.has(code)
        ? 'both'
        : jury.has(code)
        ? 'jury'
        : 'televote';
  });

  return normalizeVoterChannels(
    voters.map((code) => ({ code } as VotingCountry)),
    channels,
  );
};

/** The round's ballots as a snapshot stores them: `[entry, pointsId]`. */
const replayBallots = (
  round: HistoryRound,
  votingMode: StageVotingMode,
  pointsSystem: PointsItem[],
): Partial<CompactStageVotes> => {
  const votes = historyStageVotes(round, pointsSystem);
  const compact: Partial<CompactStageVotes> = {};

  (['jury', 'televote', 'combined'] as const).forEach((channel) => {
    if (!votes[channel]) return;

    compact[channel] = Object.fromEntries(
      Object.entries(votes[channel] ?? {}).map(([voter, ballot]) => [
        voter,
        ballot.map((vote) => [vote.countryCode, vote.pointsId]),
      ]),
    );
  });

  // A final without juries shown as COMBINED: each country's televote is
  // its televote half and its whole ballot, so the stats call it televote.
  if (isTelevoteByBallot(round, votingMode)) {
    compact.combined = compact.televote;
    compact.fromHalves = true;
  }

  return compact;
};

/** One round as a snapshot stage, with how it's voted and its ballots. */
const replayStage = (
  round: HistoryRound,
  {
    year,
    order,
    votingMode,
    voterOrder,
    isSingleSemi,
  }: {
    year: number;
    order: number;
    votingMode: StageVotingMode;
    /** The lineup, then who voted without an entry (`replayVoters`). */
    voterOrder: readonly LineupVoter[];
    isSingleSemi: boolean;
  },
) => {
  const voters = replayVoters(round, voterOrder);
  const voterChannels = replayVoterChannels(round, voters, votingMode);

  return {
    id: round.stage,
    name:
      round.stage === StageId.GF
        ? 'Grand Final'
        : isSingleSemi
        ? 'Semi-Final'
        : SEMI_NAMES[round.stage] ?? round.stage,
    order,
    votingMode,
    ...replayCombineBy(year, round, votingMode),
    ...(round.stage === StageId.GF
      ? {}
      : {
          qualifiesTo: [
            {
              targetStageId: StageId.GF as string,
              amount: qualifiersByRanking(round),
            },
          ],
        }),
    // The final already holds every real finalist, in its running order:
    // the semi-finals' qualifiers don't add to it (prepareForNextStage).
    participants: historyRunningOrder(round),
    voters,
    ...(voterChannels ? { voterChannels } : {}),
  };
};

export type RealShowInput = {
  history: EditionHistory;
  /** The edition's lineup file (`allCountriesForYear`). */
  lineup: BaseCountry[];
  /** Who voted that year without an entry (`lineupVoters`). */
  lineupVoters: LineupVoter[];
  /** Grand Final only: just the final, with its real finalists. */
  isGfOnly: boolean;
  /** 12, 10, 8 … 1: every ballot's scores must be in it. */
  pointsSystem: PointsItem[];
  /** The names and flags a new edition starts with (`freshEntryOverrides`). */
  entryOverrides: EntryOverrides;
  hostingCountryCode: string;
  /** Replays only the final, with these ballots left out. */
  whatIf?: WhatIf;
};

export const buildRealShowSnapshot = ({
  history,
  lineup,
  lineupVoters,
  isGfOnly,
  pointsSystem,
  entryOverrides,
  hostingCountryCode,
  whatIf,
}: RealShowInput): { contest: Contest; snapshot: ContestSnapshot } => {
  const voterOrder = [...lineup, ...lineupVoters];
  const isSingleSemi =
    history.rounds.filter((round) => round.stage !== StageId.GF).length === 1;
  // The setup always holds the real edition; a what-if's show is its final.
  const setupRounds = history.rounds.filter(
    (round) => !isGfOnly || round.stage === StageId.GF,
  );
  const shownRounds = isWhatIf(whatIf)
    ? [applyWhatIf(finalRound(history), whatIf)]
    : setupRounds;

  const setupStages = setupRounds.map((round, order) =>
    replayStage(round, {
      year: history.year,
      order,
      votingMode: replayVotingMode(round),
      voterOrder,
      isSingleSemi,
    }),
  );
  const shownStages = shownRounds.map((round, order) =>
    replayStage(round, {
      year: history.year,
      order,
      votingMode: isWhatIf(whatIf)
        ? whatIfVotingMode(round, whatIf)
        : replayVotingMode(round),
      voterOrder,
      isSingleSemi,
    }),
  );

  const snapshot: ContestSnapshot = {
    _id: '',
    contestId: '',
    schemaVersion: 1,
    setup: {
      baseYear: history.year,
      pointsSystem,
      splitPointsSystem: false,
      allowMultiplePointsToSameEntry: false,
      stages: setupStages,
      ...(Object.keys(entryOverrides).length > 0 ? { entryOverrides } : {}),
      // Its votes are the real ones: loading it sets `holdsRealShowVotes`.
      realShow: true,
    },
    simulation: {
      pointsSystem,
      stages: shownStages.map((stage) => ({
        ...stage,
        isOver: false,
        isJuryVoting: stage.votingMode !== StageVotingMode.TELEVOTE_ONLY,
      })),
      results: {
        predefinedVotes: Object.fromEntries(
          shownRounds.map((round, index) => [
            round.stage,
            replayBallots(round, shownStages[index].votingMode, pointsSystem),
          ]),
        ),
        currentStageId: shownStages[0]?.id ?? null,
        votingCountryIndex: 0,
        votingPointsIndex: 0,
        televotingProgress: 0,
      },
      countriesStateByStage: Object.fromEntries(
        shownStages.map((stage) => [
          stage.id,
          stage.participants.map((code) => ({ code })),
        ]),
      ),
    },
    customEntriesUsed: [],
    createdAt: '',
    updatedAt: '',
  };

  const contest: Contest = {
    _id: '',
    userId: '',
    name: CONTEST_TYPE_NAMES.esc,
    description: '',
    isPublic: false,
    kind: 'real',
    year: history.year,
    hostingCountryCode,
    likes: 0,
    saves: 0,
    snapshotId: '',
    createdAt: '',
    updatedAt: '',
    stageNames: setupStages.map((stage) => stage.name),
    totalParticipants: lineup.length,
    grandFinalParticipants: finalRound(history).entries.length,
    customEntriesCount: 0,
    isSimulationStarted: true,
  };

  return { contest, snapshot };
};
