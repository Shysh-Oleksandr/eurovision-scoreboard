import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  BallotEdit,
  CellOutcome,
  clearCell,
  giveNextPoint,
  pickCellPoint,
  typeCellValue,
} from './ballotEdits';
import {
  buildExportSectionsForStageVotes,
  downloadVoteSpreadsheet,
  importVotesFromSpreadsheetFile,
} from './voteSpreadsheet';
import { mergeImportedVotes } from './voteSpreadsheetParse';

import { getSetupStageVoters } from '@/components/setup/post-setup/defaultStageVoters';
import {
  BaseCountry,
  EventStage,
  StageVotingMode,
  StageVotingType,
} from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import {
  deriveCombined,
  HalfChannel,
  hasHalves,
  isCompleteBallot,
  isDirectCombined,
  isVoterInHalf,
  restAfterEdit,
  stageCombineBy,
  withoutHalves,
} from '@/state/scoreboard/combinedBallot';
import { resolveDiaspora } from '@/state/scoreboard/diaspora';
import {
  generateRankConsistentVotes,
  RankChannel,
  RankTarget,
  resolveRankTarget,
  totalsForChannels,
} from '@/state/scoreboard/rankToStageVotes';
import {
  computeChannelBudget,
  fitVotesToTotals,
  resolveTargetChannels,
  TargetField,
} from '@/state/scoreboard/totalsToStageVotes';
import {
  ManualShareTotalsRow,
  StageVotes,
  Vote,
} from '@/state/scoreboard/types';
import {
  filterVotersByChannel,
  getEffectiveVoterChannels,
  isVoterInChannel,
} from '@/state/scoreboard/voterChannels';
import {
  completeStageVotes,
  createRestDrawer,
  predefineStageVotes,
} from '@/state/scoreboard/votesPredefinition';
import { useScoreboardStore } from '@/state/scoreboardStore';

/** Totals: the typed numbers, and the votes the others' numbers come from. */
type TotalsSession = {
  /** The votes before anything was typed; clearing every number brings them back. */
  base: Partial<StageVotes> | null;
  /** `base` with its missing ballots drawn at random. */
  full: Partial<StageVotes>;
  typed: Record<string, ManualShareTotalsRow>;
  /** A loaded preset's numbers, for the countries that weren't typed. */
  shares?: Record<string, ManualShareTotalsRow>;
  result: Partial<StageVotes> | null;
};

type RankSession = {
  target: RankTarget;
  order: string[];
  result: Partial<StageVotes> | null;
};

export type VotesSnapshot = {
  votes: Partial<StageVotes> | null;
  rank: RankSession | null;
  totals: TotalsSession | null;
};

type VotesChange = {
  message: string;
  key: string | null;
  before: VotesSnapshot;
};

const MAX_UNDO = 30;

type UseVotingPredefinitionArgs = {
  stage: Pick<
    EventStage,
    'id' | 'name' | 'votingMode' | 'combineBy' | 'overrides' | 'voterChannels'
  > &
    Partial<
      Pick<EventStage, 'votingCountries' | 'runningOrder' | 'withdrawals'>
    > & {
      countries: (BaseCountry | any)[];
    };
};

export type VoteSpreadsheetActionSuccess = {
  ok: true;
  appliedCells: number;
  invalidVoters: string[];
  skippedSections: string[];
  unmatched: string[];
};

export type VoteSpreadsheetActionFailure = {
  ok: false;
  reason:
    | 'empty-file'
    | 'no-sections'
    | 'no-assignments'
    | 'multiple-points-blocked'
    | 'export-unavailable';
  unmatched?: string[];
  skippedSections?: string[];
};

export type VoteSpreadsheetActionResult =
  | VoteSpreadsheetActionSuccess
  | VoteSpreadsheetActionFailure;

/** Whether `voterCode` owes a ballot in `channel` on a stage of this mode. */
const owesBallot = (
  voterCode: string,
  channel: 'jury' | 'televote' | 'combined',
  votingMode: StageVotingMode,
  voterChannels?: EventStage['voterChannels'],
): boolean =>
  votingMode === StageVotingMode.COMBINED && channel !== 'combined'
    ? isVoterInHalf(voterCode, channel, voterChannels)
    : isVoterInChannel(voterCode, channel, voterChannels);

/**
 * The channels Save checks: a combined stage's halves, or its combined
 * ballots when they were made directly (ADR 0004).
 */
const channelsToValidate = (
  votingMode: StageVotingMode,
  votes: Partial<StageVotes> | null | undefined,
): Array<'jury' | 'televote' | 'combined'> => {
  switch (votingMode) {
    case StageVotingMode.JURY_ONLY:
      return ['jury'];
    case StageVotingMode.TELEVOTE_ONLY:
      return ['televote'];
    case StageVotingMode.COMBINED:
      return isDirectCombined(votes) ? ['combined'] : ['jury', 'televote'];
    default:
      return ['jury', 'televote'];
  }
};

const getInvalidVoterNames = (
  byVoter: Record<string, { pointsId: number }[]>,
  voters: Array<{ code: string; name: string }>,
  pointsSystem: Array<{ id: number }>,
  source: 'jury' | 'televote' | 'combined',
  votingMode: StageVotingMode,
  voterChannels?: EventStage['voterChannels'],
): string[] => {
  const expectedIds = pointsSystem.map((p) => p.id);
  const invalid: string[] = [];

  for (const voter of voters) {
    if (!owesBallot(voter.code, source, votingMode, voterChannels)) continue;

    const arr = byVoter[voter.code] || [];
    const usedIds = arr.map((v) => v.pointsId);
    const hasAll = expectedIds.every((id) => usedIds.includes(id));
    const noDuplicates = new Set(usedIds).size === usedIds.length;

    if (!hasAll || !noDuplicates || usedIds.length !== expectedIds.length) {
      invalid.push(voter.name);
    }
  }

  return invalid;
};

const getInvalidVotersForVotes = (
  votes: Partial<StageVotes>,
  voters: Array<{ code: string; name: string }>,
  juryPointsSystem: Array<{ id: number }>,
  televotePointsSystem: Array<{ id: number }>,
  votingMode: StageVotingMode,
  voterChannels?: EventStage['voterChannels'],
): string[] => {
  const invalid = new Set<string>();

  channelsToValidate(votingMode, votes).forEach((channel) =>
    getInvalidVoterNames(
      votes[channel] ?? {},
      voters,
      channel === 'televote' ? televotePointsSystem : juryPointsSystem,
      channel,
      votingMode,
      voterChannels,
    ).forEach((name) => invalid.add(name)),
  );

  return Array.from(invalid);
};

export const useVotingPredefinition = ({
  stage,
}: UseVotingPredefinitionArgs) => {
  const globalPointsSystem = useGeneralStore((s) => s.pointsSystem);
  const globalTelevotePointsSystem = useGeneralStore(
    (s) => s.televotePointsSystem,
  );
  const globalSplitPointsSystem = useGeneralStore(
    (s) => s.settings.splitPointsSystem,
  );
  const globalAllowMultiple = useGeneralStore(
    (s) => s.settings.allowMultiplePointsToSameEntry,
  );

  // configuredEventStages is updated before onSave(), so it's always fresher
  // than the `stage` prop (which may be stale, e.g. initialSetupStage).
  const configuredStage = useCountriesStore((state) =>
    state.configuredEventStages.find((s) => s.id === stage.id),
  );
  const effectiveVotingMode = configuredStage?.votingMode ?? stage.votingMode;
  const stageOverride =
    configuredStage?.overrides?.pointsSystem ?? stage.overrides?.pointsSystem;

  /** A combined stage: one points system, one slot per entry (docs/combined-voting.md). */
  const isCombinedStage = effectiveVotingMode === StageVotingMode.COMBINED;
  const combineBy = stageCombineBy(configuredStage ?? stage);
  const pointsSystem = stageOverride?.pointsSystem ?? globalPointsSystem;
  const televotePointsSystem =
    stageOverride?.televotePointsSystem ?? globalTelevotePointsSystem;
  const splitPointsSystem =
    (stageOverride?.splitPointsSystem ?? globalSplitPointsSystem) &&
    !isCombinedStage;
  const allowMultiplePointsToSameEntry =
    (stageOverride?.allowMultiplePointsToSameEntry ?? globalAllowMultiple) &&
    !isCombinedStage;

  // When a split points system is enabled, televote uses its own system while
  // jury (and everything else) uses the default `pointsSystem`.
  const effectiveTelevotePointsSystem = splitPointsSystem
    ? televotePointsSystem
    : pointsSystem;

  const getPointsSystemForSource = (source: 'jury' | 'televote' | 'combined') =>
    source === 'televote' ? effectiveTelevotePointsSystem : pointsSystem;

  const globalRandomnessLevel = useGeneralStore(
    (s) => s.settings.randomnessLevel,
  );
  const globalPointsSpread = useGeneralStore((s) => s.settings.pointsSpread);
  const diasporaSettings = useGeneralStore((s) => s.settings.diaspora);
  const getStageVotingCountries = useCountriesStore(
    (s) => s.getStageVotingCountries,
  );
  const { countryOdds: globalCountryOdds } = useCountriesStore();

  // Per-stage odds override (configuredStage is fresher than the stage prop),
  // mirroring the points-system resolution above.
  const oddsOverride =
    configuredStage?.overrides?.odds ?? stage.overrides?.odds;
  const randomnessLevel =
    oddsOverride?.randomnessLevel ?? globalRandomnessLevel;
  const pointsSpread = oddsOverride?.pointsSpread ?? globalPointsSpread;
  const countryOdds = oddsOverride
    ? { ...globalCountryOdds, ...oddsOverride.countryOdds }
    : globalCountryOdds;

  const isReplayingSavedVotes = useScoreboardStore(
    (s) => s.isReplayingSavedVotes,
  );

  // When replaying a saved contest (presentation mode), the authoritative votes
  // for this stage already live in the scoreboard store. If the user has the
  // per-stage predefinition modal enabled, seed it from those saved votes
  // instead of showing an empty grid. Returns a deep clone so edits in the
  // modal don't mutate the store before the user saves.
  const getSeedVotes = (): Partial<StageVotes> | null => {
    if (!isReplayingSavedVotes) return null;

    const saved = useScoreboardStore.getState().predefinedVotes?.[stage.id];

    if (!saved || Object.keys(saved).length === 0) return null;

    return JSON.parse(JSON.stringify(saved)) as Partial<StageVotes>;
  };

  const [selectedType, setSelectedType] = useState<'Total' | StageVotingType>(
    'Total',
  );
  const [votes, setVotes] = useState<Partial<StageVotes> | null>(() =>
    getSeedVotes(),
  );
  const [isSorting, setIsSorting] = useState(false);

  // Edits read and write through refs as well as state, so two edits in one
  // tick (a commit on blur, then a pick) never work from a stale matrix.
  const votesRef = useRef(votes);

  votesRef.current = votes;

  const commitVotes = (next: Partial<StageVotes> | null) => {
    votesRef.current = next;
    setVotes(next);
  };

  // Rank and Totals each remember what they made of the votes, and it counts
  // only while the votes are still those (`result`): a change anywhere else
  // (a cell, a preset, Undo) starts them afresh from the votes themselves.
  const [rank, setRankState] = useState<RankSession | null>(null);
  const rankRef = useRef(rank);
  const setRank = (next: RankSession | null) => {
    rankRef.current = next;
    setRankState(next);
  };
  const [totals, setTotalsState] = useState<TotalsSession | null>(null);
  const totalsRef = useRef(totals);
  const setTotals = (next: TotalsSession | null) => {
    totalsRef.current = next;
    setTotalsState(next);
  };
  /** Keeps the drawn votes the same while one number after another is typed. */
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));

  // --- Undo: each change that rewrites many votes keeps what it replaced.
  const [changes, setChanges] = useState<VotesChange[]>([]);

  const takeSnapshot = (): VotesSnapshot => ({
    votes: votesRef.current,
    rank: rankRef.current,
    totals: totalsRef.current,
  });

  /** `key`: changes in a row with the same one (typing a number) are one step. */
  const noteChange = (
    message: string,
    before: VotesSnapshot,
    key: string | null = null,
  ) =>
    setChanges((prev) => {
      const last = prev[prev.length - 1];

      return key !== null && last?.key === key
        ? [...prev.slice(0, -1), { ...last, message }]
        : [...prev, { message, key, before }].slice(-MAX_UNDO);
    });

  const undoChange = () => {
    const last = changes[changes.length - 1];

    if (!last) return;
    commitVotes(last.before.votes);
    setRank(last.before.rank);
    setTotals(last.before.totals);
    setChanges(changes.slice(0, -1));
  };

  const [lastStageId, setLastStageId] = useState<string | null>(stage.id);
  const [lastStageVotingMode, setLastStageVotingMode] =
    useState<StageVotingMode | null>(effectiveVotingMode);

  // Overrides are paused outside Jury and Televote mode.
  const voterChannels = getEffectiveVoterChannels({
    votingMode: effectiveVotingMode,
    voterChannels: stage.voterChannels,
  });
  // Every voter of the stage; the engine filters per channel itself. The
  // setup keeps no list while the voters are the defaults
  // (`votersToKeepInSetup`): then the list the stage setup gave the stage
  // (a next stage's, on the board), else the defaults it committed.
  const configuredVoters = getStageVotingCountries(stage.id, {
    fromScoreboard: false,
    channel: 'all',
  });
  const votingCountries =
    configuredVoters.length > 0 || configuredStage?.votingCountries?.length
      ? configuredVoters
      : getSetupStageVoters({
          ...stage,
          runningOrder: configuredStage?.runningOrder ?? stage.runningOrder,
          withdrawals: configuredStage?.withdrawals ?? stage.withdrawals,
        });
  const isCombinedVoting = effectiveVotingMode === StageVotingMode.COMBINED;
  /**
   * A combined stage's ballots made directly (Totals, Rank, presets, "Set by
   * hand"…): no halves, and the Combined tab is edited itself. Otherwise a
   * combined stage works from its halves (ADR 0004).
   */
  const isDirectCombinedStage = isCombinedVoting && isDirectCombined(votes);
  /** A combined stage whose ballots come from halves (a Rank/Totals warning). */
  const combinedHasHalves = hasHalves(votes, effectiveVotingMode);

  // Voters shown as columns on the selected tab. A combined stage's half
  // tabs show the voters giving that half; its Combined tab every voter
  // with a combined ballot.
  const tabChannel =
    selectedType === StageVotingType.JURY
      ? 'jury'
      : selectedType === StageVotingType.TELEVOTE
      ? 'televote'
      : null;
  const visibleVotingCountries = isCombinedVoting
    ? votingCountries.filter((voter) =>
        tabChannel
          ? isVoterInHalf(voter.code, tabChannel, voterChannels)
          : isVoterInChannel(voter.code, 'combined', voterChannels),
      )
    : filterVotersByChannel(
        votingCountries,
        tabChannel ?? 'all',
        voterChannels,
      );

  const totalBadgeLabel = useMemo(() => {
    if (effectiveVotingMode === StageVotingMode.JURY_ONLY) return 'Jury';
    if (effectiveVotingMode === StageVotingMode.TELEVOTE_ONLY)
      return 'Televote';
    if (effectiveVotingMode === StageVotingMode.COMBINED) return 'Combined';

    return 'Total';
  }, [effectiveVotingMode]);

  const isTotalVoteType =
    selectedType === 'Total' && totalBadgeLabel === 'Total';
  /** The read-only Total tab: jury + televote, or a combined stage's worked-out ballots. */
  const isTotalOrCombinedVoteType =
    selectedType === 'Total' &&
    (totalBadgeLabel === 'Total' ||
      (totalBadgeLabel === 'Combined' && !isDirectCombinedStage));

  const voteTypeOptions = useMemo(() => {
    if (
      effectiveVotingMode === StageVotingMode.JURY_AND_TELEVOTE ||
      (effectiveVotingMode === StageVotingMode.COMBINED &&
        !isDirectCombinedStage)
    ) {
      return [StageVotingType.JURY, StageVotingType.TELEVOTE];
    }

    return [] as StageVotingType[];
  }, [effectiveVotingMode, isDirectCombinedStage]);

  // Ballots made directly have no half tabs to stay on.
  useEffect(() => {
    if (isDirectCombinedStage && selectedType !== 'Total') {
      setSelectedType('Total');
    }
  }, [isDirectCombinedStage, selectedType]);

  const getActiveSource = (): 'jury' | 'televote' | 'combined' | null => {
    if (
      selectedType === StageVotingType.JURY ||
      effectiveVotingMode === StageVotingMode.JURY_ONLY
    )
      return 'jury';
    if (
      selectedType === StageVotingType.TELEVOTE ||
      effectiveVotingMode === StageVotingMode.TELEVOTE_ONLY
    )
      return 'televote';
    if (isDirectCombinedStage) return 'combined';

    return null;
  };

  // Points system shown in the header / used for reference. When the televote
  // tab is active and a split system is configured, show the televote system.
  const displayPointsSystem =
    getActiveSource() === 'televote'
      ? effectiveTelevotePointsSystem
      : pointsSystem;

  // Which running total the rank view controls, from the active badge:
  // Jury/Televote rank those channels; Total ranks the combined outcome. A
  // combined stage ranks its combined ballots only.
  const rankTarget: RankTarget = isCombinedVoting
    ? 'total'
    : selectedType === StageVotingType.JURY
    ? 'jury'
    : selectedType === StageVotingType.TELEVOTE
    ? 'televote'
    : 'total';

  const rankChannels = useMemo<RankChannel[]>(
    () => resolveRankTarget(rankTarget, effectiveVotingMode).rankChannels,
    [rankTarget, effectiveVotingMode],
  );

  const stageCodes = useMemo<string[]>(
    () => stage.countries.map((c: any) => c.code),
    [stage.countries],
  );

  /**
   * A combined stage's ballots worked out again from its halves (all voters,
   * or `voterCodes`): `deriveCombined` with the engine drawing a missing rest.
   */
  const deriveCombinedVotes = (
    next: Partial<StageVotes> | null,
    voterCodes?: readonly string[],
  ): Partial<StageVotes> =>
    deriveCombined({
      votes: next,
      stageCodes,
      votingCountries,
      voterChannels,
      combineBy,
      pointsSystem,
      halfPointsSystem: getPointsSystemForSource,
      drawRest: createRestDrawer({
        stageCountries: stage.countries,
        countryOdds,
        randomnessLevel,
        pointsSpread,
        diaspora: resolveDiaspora(diasporaSettings),
      }),
      voterCodes,
    });

  /**
   * The votes with `voterCode`'s ballot in `source` set to `ballot`. On a
   * combined stage, a half's rest follows the edit and the voter's combined
   * ballot is worked out again.
   */
  const withBallot = (
    prev: Partial<StageVotes> | null,
    source: 'jury' | 'televote' | 'combined',
    voterCode: string,
    ballot: Vote[],
  ): Partial<StageVotes> => {
    const next: Partial<StageVotes> = {
      ...(prev ?? {}),
      [source]: { ...(prev?.[source] ?? {}), [voterCode]: ballot },
    };

    if (!isCombinedVoting || source === 'combined') return next;

    const half: HalfChannel = source;
    const storedRest = prev?.rankingRest?.[half]?.[voterCode];
    const rest = restAfterEdit(
      storedRest
        ? { ballot: prev?.[half]?.[voterCode] ?? [], rest: storedRest }
        : undefined,
      ballot,
      stageCodes.filter((code) => code !== voterCode),
    );

    if (rest) {
      next.rankingRest = {
        ...(prev?.rankingRest ?? {}),
        [half]: { ...(prev?.rankingRest?.[half] ?? {}), [voterCode]: rest },
      };
    }

    return deriveCombinedVotes(next, [voterCode]);
  };

  /** Every ballot of `mode` drawn at random by the engine. */
  const drawVotes = (mode: StageVotingMode) =>
    predefineStageVotes(
      stage.countries,
      votingCountries,
      mode,
      countryOdds,
      randomnessLevel,
      pointsSpread,
      pointsSystem,
      effectiveTelevotePointsSystem,
      allowMultiplePointsToSameEntry,
      resolveDiaspora(diasporaSettings),
      voterChannels,
      combineBy,
    );

  /** New votes on the open tab: one channel, or all of them on Total. */
  const randomizeAll = () => {
    const isSplit = totalBadgeLabel === 'Total';
    const prev = votesRef.current;

    if (isSplit && selectedType === StageVotingType.JURY) {
      commitVotes({ ...prev, jury: drawVotes(StageVotingMode.JURY_ONLY).jury });
    } else if (isSplit && selectedType === StageVotingType.TELEVOTE) {
      commitVotes({
        ...prev,
        televote: drawVotes(StageVotingMode.TELEVOTE_ONLY).televote,
      });
    } else {
      commitVotes(drawVotes(effectiveVotingMode));
    }

    setIsSorting(true);
  };

  const resetVotes = () => {
    commitVotes(null);
    setSelectedType('Total');
    setIsSorting(false);
  };

  // Called when the modal's stage/voting-mode changes (e.g. advancing to the
  // next stage while the modal stays mounted). During a saved-contest replay we
  // reseed from the stored votes for the new stage rather than clearing.
  const reseedVotesForStage = () => {
    const saved = getSeedVotes();

    commitVotes(saved);
    setSelectedType('Total');
    setIsSorting(!!saved);
    setRank(null);
    setTotals(null);
    setChanges([]);
  };

  // --- Rank: the countries in the order they should finish.

  /** Each country's total in what's being ranked (null: no votes there yet). */
  const getRankTotals = (): Record<string, number> | null =>
    rankChannels.some((channel) =>
      Object.values(votesRef.current?.[channel] ?? {}).some(
        (ballot) => ballot.length > 0,
      ),
    )
      ? totalsForChannels(votesRef.current ?? {}, rankChannels, stageCodes)
      : null;

  /** The order just made, else the votes' own (the running order on a tie). */
  const getRankOrder = (): string[] => {
    const { current } = rankRef;

    if (
      current &&
      current.target === rankTarget &&
      current.result === votesRef.current
    ) {
      return current.order;
    }

    const byCode = getRankTotals() ?? {};

    return [...stageCodes].sort((a, b) => (byCode[b] ?? 0) - (byCode[a] ?? 0));
  };

  /** New votes that finish in `order`, for the channels being ranked. */
  const rankInOrder = (order: string[]) => {
    const { votes: generated } = generateRankConsistentVotes({
      orderedCodes: order,
      stageCountries: stage.countries,
      votingCountries,
      voterChannels,
      target: rankTarget,
      votingMode: effectiveVotingMode,
      juryPointsSystem: pointsSystem,
      televotePointsSystem: effectiveTelevotePointsSystem,
      randomnessLevel,
      pointsSpread,
      allowMultiplePointsToSameEntry,
      combineBy,
      diaspora: resolveDiaspora(diasporaSettings),
    });
    const prev = votesRef.current;
    // A combined stage's ranking sets its ballots directly: no halves.
    const next: Partial<StageVotes> = {
      ...(isCombinedVoting ? withoutHalves(prev) : prev ?? {}),
      ...generated,
    };

    commitVotes(next);
    setRank({ target: rankTarget, order, result: next });
    setIsSorting(true);
  };

  // --- Totals: typed numbers, the others follow (totalsToStageVotes.ts).

  const targetChannels = resolveTargetChannels(
    effectiveVotingMode,
    pointsSystem,
    effectiveTelevotePointsSystem,
  );

  /** What's typed, as long as the votes are still the ones it made. */
  const getTotalsSession = (): TotalsSession | null =>
    totalsRef.current && totalsRef.current.result === votesRef.current
      ? totalsRef.current
      : null;

  /** `base` with every ballot the stage needs: the missing ones at random. */
  const completeBase = (
    base: Partial<StageVotes> | null,
  ): Partial<StageVotes> => {
    const known = new Set(stageCodes);
    const channels = targetChannels.map(({ channel }) => channel);
    // Entries and voters may have changed since these votes were made.
    const clean: Partial<StageVotes> = { ...(base ?? {}) };

    channels.forEach((channel) => {
      const byVoter = clean[channel];

      if (!byVoter) return;
      clean[channel] = Object.fromEntries(
        Object.entries(byVoter).map(([voter, ballot]) => [
          voter,
          ballot.every((vote) => known.has(vote.countryCode))
            ? ballot
            : ballot.filter((vote) => known.has(vote.countryCode)),
        ]),
      );
    });

    const full = completeStageVotes({
      votes: clean,
      channels,
      stageCountries: stage.countries,
      votingCountries,
      votingMode: effectiveVotingMode,
      countryOdds,
      randomnessLevel,
      pointsSpread,
      juryPointsSystem: pointsSystem,
      televotePointsSystem: effectiveTelevotePointsSystem,
      allowMultiplePointsToSameEntry,
      diaspora: resolveDiaspora(diasporaSettings),
      voterChannels,
      combineBy,
    });

    channels.forEach((channel) => {
      const voters = filterVotersByChannel(
        votingCountries,
        channel,
        voterChannels,
      ).map((voter) => voter.code);

      full[channel] = Object.fromEntries(
        voters.flatMap((code) => {
          const ballot = full[channel]?.[code];

          return ballot ? [[code, ballot]] : [];
        }),
      );
    });

    return full;
  };

  const applyTotals = (session: Omit<TotalsSession, 'result'>) => {
    const { base, full, typed, shares } = session;
    let next = base;

    if (Object.keys(typed).length > 0 || shares) {
      const fitted = fitVotesToTotals({
        targets: typed,
        base: full,
        channels: targetChannels,
        codes: stageCodes,
        weights: shares,
        allowMultipleInJury: allowMultiplePointsToSameEntry,
        diaspora: resolveDiaspora(diasporaSettings),
        seed,
      });

      next = {
        ...(isCombinedVoting ? withoutHalves(base) : base ?? {}),
        ...fitted,
      };
    }

    commitVotes(next);
    setTotals({ ...session, result: next });
    setIsSorting(!!next);
  };

  const openTotalsSession = (): Omit<TotalsSession, 'result'> => {
    const session = getTotalsSession();

    if (session) return session;

    const base = votesRef.current;

    return { base, full: completeBase(base), typed: {} };
  };

  /** Types one total, or clears it (`undefined`): it follows the others again. */
  const setTotal = (
    countryCode: string,
    field: TargetField,
    value: number | undefined,
  ) => {
    const session = openTotalsSession();
    const row: ManualShareTotalsRow = { ...session.typed[countryCode] };

    if (value === undefined) delete row[field];
    else row[field] = value;

    const typed = { ...session.typed, [countryCode]: row };

    if (Object.keys(row).length === 0) delete typed[countryCode];
    applyTotals({ ...session, typed });
  };

  /** Every number typed goes: the votes are again what they were before. */
  const clearTyped = () => {
    const session = getTotalsSession();

    if (session) applyTotals({ ...session, typed: {} });
  };

  /** New random numbers for every total that wasn't typed. */
  const redrawTotals = () => {
    const drawn = drawVotes(effectiveVotingMode);

    applyTotals({
      base: drawn,
      full: drawn,
      typed: getTotalsSession()?.typed ?? {},
    });
  };

  /** A preset's totals. Without `typed`, every one counts as typed. */
  const loadTotals = (
    rows: Record<string, ManualShareTotalsRow>,
    typed: Record<string, ManualShareTotalsRow> = rows,
  ) => {
    const base = votesRef.current;

    applyTotals({ base, full: completeBase(base), typed, shares: rows });
  };

  /** Every country's total per channel, or null where there are no votes. */
  const getChannelTotals = (): Partial<
    Record<TargetField, Record<string, number> | null>
  > =>
    Object.fromEntries(
      targetChannels.map(({ channel, field }) => [
        field,
        Object.values(votesRef.current?.[channel] ?? {}).some(
          (ballot) => ballot.length > 0,
        )
          ? totalsForChannels(votesRef.current ?? {}, [channel], stageCodes)
          : null,
      ]),
    );

  const getTotalsBudgets = () =>
    targetChannels.map((spec) => ({
      field: spec.field,
      ...computeChannelBudget(
        spec,
        votingCountries,
        stage.countries.length,
        voterChannels,
      ),
    }));

  const activeSource = getActiveSource();
  /** The points of the channel being edited (the bar's chips). */
  const activePointsSystem = activeSource
    ? getPointsSystemForSource(activeSource)
    : displayPointsSystem;
  /** Several points per entry apply to the jury only, and never on combined stages. */
  const isMultipleActive =
    allowMultiplePointsToSameEntry &&
    activeSource === 'jury' &&
    !isCombinedVoting;

  /**
   * The most one cell can show, for the shading: the channel's top value, or
   * a jury and a televote top value summed on Total.
   */
  const maxValue = (system: readonly { value: number }[]) =>
    Math.max(0, ...system.map((item) => item.value));
  const cellTop = activeSource
    ? maxValue(activePointsSystem)
    : effectiveVotingMode === StageVotingMode.JURY_AND_TELEVOTE
    ? maxValue(pointsSystem) + maxValue(effectiveTelevotePointsSystem)
    : maxValue(pointsSystem);

  /** `voterCode`'s ballot in the channel being edited. */
  const getBallot = (voterCode: string): Vote[] =>
    (activeSource && votesRef.current?.[activeSource]?.[voterCode]) || [];

  /**
   * A change made by hand in the matrix. Undo would take it back along with
   * the change before it, so it ends there.
   */
  const commitByHand = (next: Partial<StageVotes>) => {
    commitVotes(next);
    setChanges([]);
  };

  /**
   * Runs one ballot edit on the channel being edited and returns what
   * happened (null on the read-only Total tab).
   */
  const editBallot = (
    voterCode: string,
    edit: (ballot: Vote[]) => BallotEdit,
  ): BallotEdit | null => {
    const source = getActiveSource();

    if (!source) return null;

    const prev = votesRef.current;
    const result = edit(prev?.[source]?.[voterCode] || []);

    if (result.outcome.kind === 'unchanged') return result;

    commitByHand(withBallot(prev, source, voterCode, result.ballot));

    return result;
  };

  /** Typing into a cell: see `typeCellValue`. */
  const applyInputValue = (
    participantCode: string,
    voterCode: string,
    rawValue: string,
  ): CellOutcome | null =>
    editBallot(voterCode, (ballot) =>
      typeCellValue(
        ballot,
        participantCode,
        rawValue,
        activePointsSystem,
        isMultipleActive,
      ),
    )?.outcome ?? null;

  /** A chip picked in the points bar: see `pickCellPoint`. */
  const pickPoint = (
    participantCode: string,
    voterCode: string,
    pointsId: number,
  ): CellOutcome | null =>
    editBallot(voterCode, (ballot) =>
      pickCellPoint(
        ballot,
        participantCode,
        pointsId,
        activePointsSystem,
        isMultipleActive,
      ),
    )?.outcome ?? null;

  const clearCellPoints = (participantCode: string, voterCode: string) =>
    editBallot(voterCode, (ballot) => clearCell(ballot, participantCode))
      ?.outcome ?? null;

  /**
   * "Whole vote" mode: a tap on a row gives the voter's next value (or takes
   * back what the row has). Returns the ballot after the tap.
   */
  const giveNext = (
    participantCode: string,
    voterCode: string,
    preferredId: number | null,
  ): Vote[] =>
    editBallot(voterCode, (ballot) =>
      giveNextPoint(
        ballot,
        participantCode,
        activePointsSystem,
        isMultipleActive,
        preferredId,
      ),
    )?.ballot ?? getBallot(voterCode);

  /**
   * "Set by hand" on a combined stage: the halves go, the worked-out ballots
   * stay, and the Combined tab is edited itself from then on.
   */
  const setCombinedByHand = () => {
    commitByHand(withoutHalves(votesRef.current));
    setSelectedType('Total');
  };

  const clearBallot = (voterCode: string) => {
    const source = getActiveSource();
    const prev = votesRef.current;

    if (!source || !prev?.[source]?.[voterCode]) return;

    // A combined stage's half: the cleared songs keep their places in the
    // rest, and the voter has no combined ballot until the half is given.
    if (isCombinedVoting && source !== 'combined') {
      commitByHand(withBallot(prev, source, voterCode, []));

      return;
    }

    const rest = { ...prev[source] };

    delete rest[voterCode];

    commitByHand({ ...prev, [source]: rest });
  };

  /** The channels the open tab shows: one, or all the mode uses on Total. */
  const getScopeChannels = (): Array<'jury' | 'televote' | 'combined'> => {
    const source = getActiveSource();

    if (source) return [source];

    return effectiveVotingMode === StageVotingMode.JURY_ONLY
      ? ['jury']
      : effectiveVotingMode === StageVotingMode.TELEVOTE_ONLY
      ? ['televote']
      : ['jury', 'televote'];
  };

  /** Whether the open tab's channels hold any points yet. */
  const hasVotesInScope = () =>
    getScopeChannels().some((channel) =>
      Object.values(votesRef.current?.[channel] ?? {}).some(
        (ballot) => ballot.length > 0,
      ),
    );

  /**
   * "Fill the rest": gives every incomplete ballot on the open tab (or just
   * `voterCode`'s) its missing points at random, keeping every point already
   * given. Returns how many ballots changed.
   */
  const fillVotesRandomly = (
    voterCode?: string,
    channels = getScopeChannels(),
  ): number => {
    const prev = votesRef.current;
    const next = completeStageVotes({
      votes: prev,
      channels,
      voterCodes: voterCode ? [voterCode] : undefined,
      stageCountries: stage.countries,
      votingCountries,
      votingMode: effectiveVotingMode,
      countryOdds,
      randomnessLevel,
      pointsSpread,
      juryPointsSystem: pointsSystem,
      televotePointsSystem: effectiveTelevotePointsSystem,
      allowMultiplePointsToSameEntry,
      diaspora: resolveDiaspora(diasporaSettings),
      voterChannels,
      combineBy,
    });
    const changed = (['jury', 'televote', 'combined'] as const).reduce(
      (count, channel) =>
        count +
        Object.keys(next[channel] ?? {}).filter(
          (code) => next[channel]![code] !== prev?.[channel]?.[code],
        ).length,
      0,
    );

    if (changed > 0) {
      if (voterCode) commitByHand(next);
      else commitVotes(next);
    }

    return changed;
  };

  /** "Fill the rest" on every channel the stage needs, whichever is open. */
  const fillEveryVote = () =>
    fillVotesRandomly(
      undefined,
      channelsToValidate(effectiveVotingMode, votesRef.current),
    );

  const getVoterValidity = (voterCode: string) => {
    const source = getActiveSource();

    if (!source || !votes) return null;

    const used = (votes as any)[source]?.[voterCode] || [];

    if (!used || used.length === 0) return 'incomplete';

    const expectedIds = getPointsSystemForSource(source).map((p) => p.id);

    const usedIds = used.map((v: any) => v.pointsId);

    const hasAll = expectedIds.every((id) => usedIds.includes(id));
    const noDuplicates = new Set(usedIds).size === usedIds.length;

    if (!noDuplicates) return 'invalid';
    if (hasAll && usedIds.length === expectedIds.length) return 'valid';

    return hasAll ? 'invalid' : 'incomplete';
  };

  const getTotalPointsForCountry = (countryCode: string): number => {
    if (!votes) return 0;

    const addFrom = (arr: any[] | undefined, acc: number) => {
      if (!arr) return acc;

      for (const v of arr) {
        if (v.countryCode === countryCode) acc += v.points || 0;
      }

      return acc;
    };

    if (isTotalOrCombinedVoteType) {
      if (isCombinedVoting) {
        let sum = 0;

        Object.values(votes.combined || {}).forEach((a: any) => {
          sum = addFrom(a as any[], sum);
        });

        return sum;
      }

      let sum = 0;

      Object.values(votes.jury || {}).forEach((a: any) => {
        sum = addFrom(a as any[], sum);
      });
      Object.values(votes.televote || {}).forEach((a: any) => {
        sum = addFrom(a as any[], sum);
      });

      return sum;
    }

    const source = getActiveSource() || 'televote';
    let sum = 0;

    Object.values(votes[source] || {}).forEach((a: any) => {
      sum = addFrom(a as any[], sum);
    });

    return sum;
  };

  const getCellValue = (participantCode: string, voterCode: string): number => {
    if (!votes) return 0;

    if (isTotalOrCombinedVoteType) {
      const juryArr = votes.jury?.[voterCode] || [];
      const televoteArr = votes.televote?.[voterCode] || [];
      const combinedArr = votes.combined?.[voterCode] || [];
      const arr = isCombinedVoting ? combinedArr : [...juryArr, ...televoteArr];
      const found = arr
        .filter((v: any) => v.countryCode === participantCode)
        .reduce((acc, v) => acc + v.points, 0);

      return found || 0;
    }

    const source = getActiveSource() || 'televote';
    const arr = votes?.[source]?.[voterCode] || [];
    const total = arr
      .filter((v: any) => v.countryCode === participantCode)
      .reduce((acc: number, v: any) => acc + v.points, 0);

    return total || 0;
  };

  const rankedCountries = (() => {
    const totals: Record<string, number> = {};

    stage.countries.forEach((c) => {
      totals[c.code] = 0;
    });
    if (votes) {
      const add = (arr: any[]) => {
        arr.forEach((v) => {
          totals[v.countryCode] = (totals[v.countryCode] || 0) + v.points;
        });
      };

      if (selectedType === 'Total') {
        if (isCombinedVoting) {
          Object.values(votes.combined || {}).forEach((arr: any) =>
            add(arr as any[]),
          );
        } else {
          Object.values(votes.jury || {}).forEach((arr: any) =>
            add(arr as any[]),
          );
          Object.values(votes.televote || {}).forEach((arr: any) =>
            add(arr as any[]),
          );
        }
      } else if (selectedType === StageVotingType.JURY) {
        Object.values(votes.jury || {}).forEach((arr: any) =>
          add(arr as any[]),
        );
      } else {
        Object.values(votes.televote || {}).forEach((arr: any) =>
          add(arr as any[]),
        );
      }
    }
    const withRank = [...stage.countries]
      .sort((a, b) => (totals[b.code] || 0) - (totals[a.code] || 0))
      .map((c, i) => ({ ...c, rank: i + 1 }));
    const finalCountries = isSorting
      ? withRank
      : withRank.sort((a, b) => a.name.localeCompare(b.name));

    return finalCountries as Array<BaseCountry & { rank: number }>;
  })();

  const validateAllBeforeSave = () => {
    const modesToValidate = channelsToValidate(effectiveVotingMode, votes);
    const errors: Array<{ label: string; reasons: string[] }> = [];

    for (const mode of modesToValidate) {
      const expected = getPointsSystemForSource(mode).map((p) => ({
        id: p.id,
        value: p.value,
      }));

      for (const voter of votingCountries) {
        if (!owesBallot(voter.code, mode, effectiveVotingMode, voterChannels)) {
          continue;
        }

        const arr: any[] = (votes as any)?.[mode]?.[voter.code] || [];
        const usedIds: number[] = arr.map((v) => v.pointsId as number);
        const reasons: string[] = [];

        const missingValues = expected
          .filter((p) => !usedIds.includes(p.id))
          .map((p) => p.value);

        if (missingValues.length > 0) {
          reasons.push(
            `not all points are used (missing: ${missingValues.join(', ')})`,
          );
        }

        const countsById = new Map<number, number>();

        for (const id of usedIds)
          countsById.set(id, (countsById.get(id) || 0) + 1);

        const duplicateIds: number[] = Array.from(countsById.entries())
          .filter(([, count]) => count > 1)
          .map(([id]) => id);

        if (duplicateIds.length > 0) {
          const duplicateValues = expected
            .filter((p) => duplicateIds.includes(p.id))
            .map((p) => p.value);

          reasons.push(`duplicate points (${duplicateValues.join(', ')})`);
        }

        if (usedIds.length > expected.length) {
          reasons.push('too many assignments');
        }
        if (usedIds.length === 0) {
          reasons.push('no points assigned');
        }
        if (reasons.length > 0) {
          const label = `${voter.name} (${mode})`;

          errors.push({ label, reasons });
        }
      }
    }

    return { ok: errors.length === 0, errors } as const;
  };

  /** The voters who gave everything they owe, and the names of the others. */
  const getProgress = () => {
    const channels = channelsToValidate(effectiveVotingMode, votes);
    let total = 0;
    const missing: string[] = [];

    votingCountries.forEach((voter) => {
      const owed = channels.filter((channel) =>
        owesBallot(voter.code, channel, effectiveVotingMode, voterChannels),
      );

      if (owed.length === 0) return;
      total += 1;
      if (
        owed.some(
          (channel) =>
            !isCompleteBallot(
              votes?.[channel]?.[voter.code],
              getPointsSystemForSource(channel),
            ),
        )
      ) {
        missing.push(voter.name);
      }
    });

    return { total, complete: total - missing.length, missing };
  };

  const importVotesFromSpreadsheet = useCallback(
    async (file: File): Promise<VoteSpreadsheetActionResult> => {
      // Combined stages never give several points to one entry.
      if (allowMultiplePointsToSameEntry && !isCombinedVoting) {
        return { ok: false, reason: 'multiple-points-blocked' };
      }

      const result = await importVotesFromSpreadsheetFile(file, {
        participants: stage.countries.map((c: any) => ({
          code: c.code,
          name: c.name,
        })),
        voters: votingCountries.map((c) => ({
          code: c.code,
          name: c.name,
        })),
        juryPointsSystem: pointsSystem,
        televotePointsSystem: effectiveTelevotePointsSystem,
        votingMode: effectiveVotingMode,
      });

      if (!result.ok) {
        return {
          ok: false,
          reason: result.error,
          unmatched: result.unmatched,
          skippedSections: result.skippedSections,
        };
      }

      const imported = {
        jury: result.votes.jury,
        televote: result.votes.televote,
        combined: result.votes.combined,
        unmatched: result.unmatched,
        skippedSections: result.skippedSections,
        appliedCells: result.appliedCells,
      };
      let nextVotes: Partial<StageVotes>;

      if (!isCombinedVoting) {
        nextVotes = mergeImportedVotes(votes, imported);
      } else if (result.votes.combined) {
        // Only a Combined section: the ballots are set directly.
        nextVotes = mergeImportedVotes(withoutHalves(votes), imported);
      } else {
        // Halves: they decide the ballots. An imported half's rest is drawn
        // afresh (the file can't say it), the others' are kept.
        const base: Partial<StageVotes> = isDirectCombined(votes)
          ? {}
          : { ...(votes ?? {}) };
        const rankingRest = { ...(base.rankingRest ?? {}) };

        (['jury', 'televote'] as const).forEach((half) => {
          if (!result.votes[half]) return;
          rankingRest[half] = {};
        });
        nextVotes = deriveCombinedVotes(
          mergeImportedVotes({ ...base, rankingRest }, imported),
        );
      }

      commitVotes(nextVotes);
      setIsSorting(true);

      return {
        ok: true,
        appliedCells: result.appliedCells,
        invalidVoters: getInvalidVotersForVotes(
          nextVotes,
          votingCountries,
          pointsSystem,
          effectiveTelevotePointsSystem,
          effectiveVotingMode,
          voterChannels,
        ),
        skippedSections: result.skippedSections,
        unmatched: result.unmatched,
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      allowMultiplePointsToSameEntry,
      effectiveTelevotePointsSystem,
      effectiveVotingMode,
      pointsSystem,
      stage.countries,
      voterChannels,
      votes,
      votingCountries,
    ],
  );

  const exportVotesToSpreadsheet = useCallback(
    async (filename: string): Promise<VoteSpreadsheetActionResult> => {
      const participants = rankedCountries.map((country) => ({
        code: country.code,
        name: country.name,
        rank: country.rank,
      }));

      const getParticipantTotal = (
        code: string,
        source: 'jury' | 'televote' | 'combined',
      ) => {
        if (!votes) return 0;

        const sumFrom = (channel: 'jury' | 'televote' | 'combined') => {
          let sum = 0;

          Object.values(votes[channel] ?? {}).forEach((ballot) => {
            ballot
              .filter((vote) => vote.countryCode === code)
              .forEach((vote) => {
                sum += vote.points;
              });
          });

          return sum;
        };

        if (
          source === 'combined' &&
          effectiveVotingMode === StageVotingMode.JURY_AND_TELEVOTE
        ) {
          return sumFrom('jury') + sumFrom('televote');
        }

        return sumFrom(source);
      };

      const sections = buildExportSectionsForStageVotes({
        stageName: stage.name,
        votingMode: effectiveVotingMode,
        participants,
        voters: votingCountries.map((c) => ({ code: c.code, name: c.name })),
        votes,
        getParticipantTotal,
      });

      if (sections.length === 0) {
        return { ok: false, reason: 'export-unavailable' };
      }

      await downloadVoteSpreadsheet({ filename, sections });

      return {
        ok: true,
        appliedCells: 0,
        invalidVoters: [],
        skippedSections: [],
        unmatched: [],
      };
    },
    [effectiveVotingMode, rankedCountries, stage.name, votes, votingCountries],
  );

  useEffect(() => {
    if (stage.id !== lastStageId) {
      reseedVotesForStage();
    }
    setLastStageId(stage.id);
  }, [stage.id, lastStageId]);

  useEffect(() => {
    if (effectiveVotingMode !== lastStageVotingMode) {
      reseedVotesForStage();
    }
    setLastStageVotingMode(effectiveVotingMode);
  }, [effectiveVotingMode, lastStageVotingMode]);

  return {
    // stores & config
    pointsSystem,
    displayPointsSystem,
    // state
    selectedType,
    setSelectedType,
    votes,
    commitVotes,
    isSorting,
    setIsSorting,
    // derived
    effectiveVotingMode,
    isCombinedVoting,
    isDirectCombinedStage,
    combinedHasHalves,
    totalBadgeLabel,
    isTotalVoteType,
    isTotalOrCombinedVoteType,
    /** Voters shown as columns on the selected tab. */
    votingCountries: visibleVotingCountries,
    /** Every voter of the stage regardless of channel. */
    allVotingCountries: votingCountries,
    voteTypeOptions,
    rankedCountries,
    // actions
    randomizeAll,
    resetVotes,
    applyInputValue,
    pickPoint,
    clearCellPoints,
    giveNext,
    clearBallot,
    fillVotesRandomly,
    fillEveryVote,
    hasVotesInScope,
    setCombinedByHand,
    // editing
    activeSource,
    activePointsSystem,
    isMultipleActive,
    cellTop,
    getBallot,
    // getters
    getVoterValidity,
    getTotalPointsForCountry,
    getCellValue,
    // rank view
    getRankTotals,
    getRankOrder,
    rankInOrder,
    // totals view
    typedTotals: getTotalsSession()?.typed ?? {},
    getChannelTotals,
    getTotalsBudgets,
    setTotal,
    clearTyped,
    redrawTotals,
    loadTotals,
    // undo
    lastChange: changes[changes.length - 1]?.message ?? null,
    takeSnapshot,
    noteChange,
    undoChange,
    // validation
    validateAllBeforeSave,
    getProgress,
    importVotesFromSpreadsheet,
    exportVotesToSpreadsheet,
  };
};

export type UseVotingPredefinitionReturn = ReturnType<
  typeof useVotingPredefinition
>;
