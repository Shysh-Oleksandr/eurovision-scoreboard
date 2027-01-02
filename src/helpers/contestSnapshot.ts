import isDeepEqual from 'fast-deep-equal';

import { isDefaultPointsSystem } from './pointsSystem';

import { buildEventStagesFromAssignments } from '@/components/setup/utils/buildEventStagesFromAssignments';
import { Year } from '@/config';
import { resolveContestType } from '@/data/contestTypes';
import { sanitizeEntryColors } from '@/data/countries/entryColors';
import { sanitizeEntryOverrides } from '@/data/countries/entryOverrides';
import { sanitizeContestSongs } from '@/data/countries/entrySongs';
import { POINTS_ARRAY } from '@/data/data';
import {
  BaseCountry,
  Country,
  CountryAssignmentGroup,
  EventStage,
  PointsItem,
  StageOverrides,
  StageVotingMode,
  StageWithdrawal,
  Juror,
  VotingCountry,
} from '@/models';
import { placeInRealOrder } from '@/realSetup/order';
import {
  createOfficialRules,
  DrawRules,
  OFFICIAL_RULES,
} from '@/state/allocationDraw/types';
import {
  DrawnStageInfo,
  useAllocationDrawStore,
} from '@/state/allocationDrawStore';
import { CountryOdds, useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import {
  cleanJurors,
  isJurorCode,
  normalizeJuror,
  voterLookup,
} from '@/state/jurors';
import { normalizeCombinedVotes } from '@/state/scoreboard/combinedBallot';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { getWinnerCountry } from '@/state/scoreboard/helpers';
import { rankingPointsValue } from '@/state/scoreboard/pickedDraw';
import {
  buildStageTiebreak,
  createTiebreakComparator,
} from '@/state/scoreboard/tiebreak';
import {
  readTypedTelevote,
  TypedTelevoteByStage,
  withTypedTelevote,
} from '@/state/scoreboard/typedTelevote';
import type { StageVotes } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { Contest } from '@/types/contest';
import type {
  CompactStageVotes,
  ContestSnapshot,
  CompactVote,
  CountriesStateItem,
} from '@/types/contestSnapshot';

const DEFAULT_VOTING_MODE = 'JURY_AND_TELEVOTE';

const hasVoterChannels = (stage: Pick<EventStage, 'voterChannels'>): boolean =>
  !!stage.voterChannels && Object.keys(stage.voterChannels).length > 0;

/** A stage's `combineBy` as saved: on a combined stage, only when it isn't ranks added. */
const combineByPayload = (
  stage: Pick<EventStage, 'votingMode' | 'combineBy'>,
): { combineBy?: 'points' } =>
  stage.votingMode === StageVotingMode.COMBINED && stage.combineBy === 'points'
    ? { combineBy: 'points' }
    : {};

/** A saved stage's `combineBy`: only points added is ever stored. */
const readCombineBy = (saved: unknown): { combineBy?: 'points' } =>
  (saved as { combineBy?: unknown } | undefined)?.combineBy === 'points'
    ? { combineBy: 'points' }
    : {};

/** A stage's withdrawals for `simulation.stages` (docs/withdrawals.md), only when it has any. */
/** A televote that started country by country goes on so once it's loaded. */
const televoteStartPayload = (stage: Pick<EventStage, 'televoteByCountry'>) =>
  stage.televoteByCountry ? { televoteByCountry: true as const } : {};

/** Watched again it starts over, the way it's chosen now. */
const readTelevoteStart = (
  stage: { televoteByCountry?: unknown },
  isPresentationMode: boolean,
) =>
  stage.televoteByCountry === true && !isPresentationMode
    ? { televoteByCountry: true as const }
    : {};

const withdrawalsPayload = (stage: Pick<EventStage, 'withdrawals'>) =>
  stage.withdrawals && stage.withdrawals.length > 0
    ? { withdrawals: stage.withdrawals }
    : {};

/** The withdrawals a saved stage holds, keeping only well-formed ones. */
const readWithdrawals = (
  saved: unknown,
): { withdrawals?: StageWithdrawal[] } => {
  const list = (saved as { withdrawals?: unknown })?.withdrawals;

  if (!Array.isArray(list)) return {};

  const withdrawals = list
    .filter(
      (w): w is StageWithdrawal =>
        !!w && typeof w === 'object' && typeof w.code === 'string',
    )
    .map(
      (w): StageWithdrawal => ({
        code: w.code,
        label: w.label === 'disqualified' ? 'disqualified' : 'withdrawn',
        ...(typeof w.fromStageId === 'string'
          ? { fromStageId: w.fromStageId }
          : {}),
        ...(typeof w.replacedBy === 'string'
          ? { replacedBy: w.replacedBy }
          : {}),
        votes: w.votes !== false,
      }),
    );

  return withdrawals.length > 0 ? { withdrawals } : {};
};

const DEFAULT_ODDS = { juryOdds: 50, televoteOdds: 50 };
const DEFAULT_RANDOMNESS_LEVEL = 50;
const DEFAULT_POINTS_SPREAD = 50;

/** A combined stage's halves as saved: the mark, and each half's rest as codes. */
const encodeHalvesExtras = (stageVotes: Partial<StageVotes>) => {
  if (!stageVotes.fromHalves) return {};

  const rankingRest: CompactStageVotes['rankingRest'] = {};

  for (const half of ['jury', 'televote'] as const) {
    const byVoter = stageVotes.rankingRest?.[half];

    if (byVoter) rankingRest[half] = { ...byVoter };
  }

  return {
    fromHalves: true as const,
    ...(Object.keys(rankingRest).length > 0 ? { rankingRest } : {}),
  };
};

const encodePredefinedVotes = (
  predefinedVotes: Record<string, any>,
  votingModeByStage?: Map<string, StageVotingMode>,
): Record<string, any> => {
  const out: Record<string, any> = {};

  for (const [stageId, savedVotes] of Object.entries(predefinedVotes || {})) {
    // A combined stage's halves are saved only when they made its ballots
    // (ADR 0004); older unmarked ones are dropped here.
    const stageVotes = normalizeCombinedVotes(
      savedVotes as Partial<StageVotes>,
      votingModeByStage?.get(stageId),
    );
    const encodedStage: any = stageVotes ? encodeHalvesExtras(stageVotes) : {};

    for (const source of ['jury', 'televote', 'combined'] as const) {
      const byVoter = (stageVotes as any)?.[source];

      if (!byVoter) continue;
      const encodedByVoter: Record<string, CompactVote[]> = {};

      for (const [voterCode, votes] of Object.entries(byVoter)) {
        encodedByVoter[voterCode] = (votes as any[]).map((v) => [
          (v as any).countryCode,
          (v as any).pointsId,
        ]);
      }
      encodedStage[source] = encodedByVoter;
    }
    out[stageId] = encodedStage;
  }

  return out;
};

const decodePredefinedVotes = (
  encoded: Record<string, any>,
  juryPointsSystem: PointsItem[],
  televotePointsSystem: PointsItem[],
  stagePointsMaps?: Map<
    string,
    { juryById: Map<number, PointsItem>; televoteById: Map<number, PointsItem> }
  >,
  /** Combined stages give both halves the main (jury) points system. */
  combinedStageIds?: ReadonlySet<string>,
) => {
  const globalJuryById = new Map(juryPointsSystem.map((p) => [p.id, p]));
  const globalTelevoteById = new Map(
    televotePointsSystem.map((p) => [p.id, p]),
  );
  const out: Record<string, any> = {};

  for (const [stageId, stageVotes] of Object.entries(encoded || {})) {
    const stageMaps = stagePointsMaps?.get(stageId);
    const juryById = stageMaps?.juryById ?? globalJuryById;
    const televoteById = combinedStageIds?.has(stageId)
      ? juryById
      : stageMaps?.televoteById ?? globalTelevoteById;
    // A picked stage's votes can be a ranking draw (`pickedDraw.ts`): N…1, so
    // ids past the points system, which would all come back as 0.
    const isRanking = (['jury', 'televote', 'combined'] as const).some(
      (source) => {
        const byId = source === 'televote' ? televoteById : juryById;

        return Object.values(
          ((stageVotes as any)?.[source] ?? {}) as Record<
            string,
            CompactVote[]
          >,
        ).some((votes) => votes.some(([, pointsId]) => !byId.has(pointsId)));
      },
    );

    const decodedStage: any = {};

    for (const source of ['jury', 'televote', 'combined'] as const) {
      const byVoter = (stageVotes as any)?.[source];

      if (!byVoter) continue;
      const byId = source === 'televote' ? televoteById : juryById;
      const decodedByVoter: Record<string, any[]> = {};

      for (const [voterCode, votes] of Object.entries(byVoter)) {
        decodedByVoter[voterCode] = (votes as any[]).map((tuple) => {
          const [countryCode, pointsId] = tuple as [string, number];
          const p = isRanking ? undefined : byId.get(pointsId);

          return {
            countryCode,
            pointsId,
            points: isRanking ? rankingPointsValue(pointsId) : p?.value ?? 0,
            showDouzePointsAnimation: !!p?.showDouzePoints,
          };
        });
      }
      decodedStage[source] = decodedByVoter;
    }
    if ((stageVotes as any)?.fromHalves === true) {
      decodedStage.fromHalves = true;

      const rankingRest = (stageVotes as any)?.rankingRest;

      if (rankingRest && typeof rankingRest === 'object') {
        decodedStage.rankingRest = {};
        for (const half of ['jury', 'televote'] as const) {
          if (rankingRest[half]) {
            decodedStage.rankingRest[half] = { ...rankingRest[half] };
          }
        }
      }
    }
    out[stageId] = decodedStage;
  }

  return out;
};

const calculateCountryPointsByStage = (
  stages: EventStage[],
  predefinedVotes: any,
) => {
  const byStage: Record<
    string,
    Record<
      string,
      { juryPoints: number; televotePoints: number; combinedPoints: number }
    >
  > = {};

  for (const stage of stages) {
    const stageVotes = predefinedVotes?.[stage.id];
    const pointsByCountry: Record<
      string,
      { juryPoints: number; televotePoints: number; combinedPoints: number }
    > = {};

    stage.countries.forEach((c) => {
      pointsByCountry[c.code] = {
        juryPoints: 0,
        televotePoints: 0,
        combinedPoints: 0,
      };
    });
    if (stageVotes?.jury) {
      Object.values(stageVotes.jury).forEach((votes: any) => {
        votes?.forEach((v: any) => {
          if (pointsByCountry[v.countryCode])
            pointsByCountry[v.countryCode].juryPoints += v.points;
        });
      });
    }
    if (stageVotes?.televote) {
      Object.values(stageVotes.televote).forEach((votes: any) => {
        votes?.forEach((v: any) => {
          if (pointsByCountry[v.countryCode])
            pointsByCountry[v.countryCode].televotePoints += v.points;
        });
      });
    }
    if (stageVotes?.combined) {
      Object.values(stageVotes.combined).forEach((votes: any) => {
        votes?.forEach((v: any) => {
          if (pointsByCountry[v.countryCode])
            pointsByCountry[v.countryCode].combinedPoints += v.points;
        });
      });
    }
    byStage[stage.id] = pointsByCountry;
  }

  return byStage;
};

/**
 * The televotes a loaded contest gives as totals instead of by its ballots:
 * watched again, the ones typed in when it was played; resumed mid-replay,
 * the ones that replay had left.
 */
const readSavedTypedTelevote = (
  snapshot: ContestSnapshot,
  stages: EventStage[],
  votes: Record<string, Partial<StageVotes>>,
  {
    isPresentationMode,
    isResume,
  }: { isPresentationMode: boolean; isResume: boolean },
): TypedTelevoteByStage => {
  const saved = snapshot.simulation?.results.typedTelevote ?? {};

  if (isResume) return saved;
  if (!isPresentationMode) return {};

  const byStage: TypedTelevoteByStage = {};

  for (const stage of stages) {
    const state = snapshot.simulation?.countriesStateByStage?.[stage.id] ?? [];
    const typed = readTypedTelevote(
      stage,
      state.map((c) => ({ ...c, televotePoints: c.televotePoints ?? 0 })),
      votes[stage.id],
    );
    // A replay saved before this stage ended: what it had left still counts.
    const left = stage.isOver ? undefined : saved[stage.id];

    if (typed || left) byStage[stage.id] = { ...left, ...typed };
  }

  return byStage;
};

const defaultPointsSystem: PointsItem[] = POINTS_ARRAY.map((value, id) => ({
  id,
  value,
  showDouzePoints: value === 12,
}));

const getPointsSystem = (
  pointsSystem:
    | Array<{ id: number; value: number; showDouzePoints?: boolean }>
    | undefined,
) => {
  return pointsSystem
    ? pointsSystem.map((p) => ({
        id: p.id,
        value: p.value,
        showDouzePoints: p.showDouzePoints ?? p.value === 12, // Use saved value or default to value === 12
      }))
    : defaultPointsSystem;
};

const buildStageOverridesFromSnapshot = (
  raw: ContestSnapshot['setup']['stages'][number]['overrides'],
): StageOverrides | undefined => {
  if (!raw) return undefined;

  const result: StageOverrides = {};

  if (raw.pointsSystem) {
    const o = raw.pointsSystem;
    const splitPointsSystem = o.splitPointsSystem ?? false;

    result.pointsSystem = {
      pointsSystem: getPointsSystem(o.pointsSystem),
      televotePointsSystem: splitPointsSystem
        ? getPointsSystem(o.televotePointsSystem)
        : getPointsSystem(o.pointsSystem),
      splitPointsSystem,
      allowMultiplePointsToSameEntry: o.allowMultiplePointsToSameEntry ?? false,
    };
  }

  if (raw.odds) {
    const countryOdds: CountryOdds = {};

    (raw.odds.countryOdds || []).forEach(([code, juryOdds, televoteOdds]) => {
      countryOdds[code] = { juryOdds, televoteOdds };
    });

    result.odds = {
      countryOdds,
      randomnessLevel: raw.odds.randomnessLevel ?? DEFAULT_RANDOMNESS_LEVEL,
      pointsSpread: raw.odds.pointsSpread ?? DEFAULT_POINTS_SPREAD,
    };
  }

  if (typeof raw.enablePredefinedVotes === 'boolean') {
    result.enablePredefinedVotes = raw.enablePredefinedVotes;
  }

  if (typeof raw.pickQualifiers === 'boolean') {
    result.pickQualifiers = raw.pickQualifiers;
  }

  if (raw.juryAnnouncement === 'together') {
    result.juryAnnouncement = 'together';
  }

  if (typeof raw.televoteByCountry === 'boolean') {
    result.televoteByCountry = raw.televoteByCountry;
  }

  return Object.keys(result).length > 0 ? result : undefined;
};

export function buildContestSnapshotFromStores() {
  const countriesStore = useCountriesStore.getState();
  const scoreboard = useScoreboardStore.getState();
  const general = useGeneralStore.getState();

  const getOrderedStageParticipantCodes = (stage: EventStage): string[] => {
    const stageCountries = stage.countries || [];
    const codesInStage = new Set(stageCountries.map((c) => c.code));

    const baseOrder =
      stage.runningOrder && stage.runningOrder.length > 0
        ? stage.runningOrder.filter((code) => codesInStage.has(code))
        : stageCountries.map((c) => c.code);

    const baseSet = new Set(baseOrder);
    const missing = stageCountries
      .filter((c) => !baseSet.has(c.code))
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => c.code);

    return [...baseOrder, ...missing];
  };

  const allCountries = countriesStore.getAllCountries(true);
  const { configuredEventStages, eventAssignments, countryOdds } =
    countriesStore;

  const built = buildEventStagesFromAssignments(
    allCountries,
    configuredEventStages,
    eventAssignments,
  );

  // Always use the current setup configuration
  const setupStages: EventStage[] = built.eventStagesWithCountries.map(
    (stage) => ({
      ...stage,
      isOver: false,
      isJuryVoting: stage.votingMode !== StageVotingMode.TELEVOTE_ONLY,
    }),
  );

  // Custom entries referenced by setup participants or voters
  const customCodes = new Set<string>();

  for (const stage of setupStages) {
    stage.countries.forEach((c) => {
      if (c.code.startsWith('custom-')) customCodes.add(c.code);
    });
    stage.votingCountries?.forEach((v) => {
      if (v.code.startsWith('custom-')) customCodes.add(v.code);
    });
  }
  // A custom entry hosting travels with the contest too, in the line-up or
  // not: whoever opens it gets its name and flag.
  if (general.settings.hostingCountryCode?.startsWith('custom-'))
    customCodes.add(general.settings.hostingCountryCode);
  // The contest's own entries (ADR 0002: a national final's) live only
  // here, so one waiting in the pool stays with it too.
  countriesStore.customCountries.forEach((c) => {
    if (c.isImported) customCodes.add(c.code);
  });

  const customEntriesUsed = countriesStore.customCountries
    .filter((c) => customCodes.has(c.code))
    .map((c) => ({
      code: c.code,
      name: c.name,
      flag: c.flag || '',
      ...(c.shortCode ? { shortCode: c.shortCode } : {}),
      ...(c.colors?.length ? { colors: c.colors } : {}),
    }));

  // The contest's jurors, and any a running stage still has after it left
  // the contest (removeJuror keeps the show's copy), so every saved voter
  // code comes back with its name.
  const jurors: Juror[] = [...countriesStore.jurors];
  const jurorCodesSaved = new Set(jurors.map((j) => j.code));

  for (const stage of scoreboard.eventStages || []) {
    stage.votingCountries?.forEach((voter) => {
      if (!isJurorCode(voter.code) || jurorCodesSaved.has(voter.code)) return;
      jurorCodesSaved.add(voter.code);
      jurors.push(
        normalizeJuror({
          code: voter.code,
          name: voter.name,
          picture: voter.flag,
        }),
      );
    });
  }

  // Compact odds for setup participants (includes custom entries)
  const participantCodes = Array.from(
    new Set(setupStages.flatMap((s) => s.countries.map((c) => c.code))),
  );

  // Get default odds for the current year to optimize storage
  const { allCountriesForYear } = countriesStore;
  const yearOddsMap = new Map(
    (countriesStore.isFromScratch ? [] : allCountriesForYear).map((c) => [
      c.code,
      {
        juryOdds: c.juryOdds ?? DEFAULT_ODDS.juryOdds,
        televoteOdds: c.televoteOdds ?? DEFAULT_ODDS.televoteOdds,
      },
    ]),
  );

  // Only save odds that differ from year defaults and aren't the fallback 50/50
  const countryOddsTuples: Array<[string, number, number]> = participantCodes
    .map((code) => {
      const currentOdds = {
        juryOdds: countryOdds[code]?.juryOdds ?? DEFAULT_ODDS.juryOdds,
        televoteOdds:
          countryOdds[code]?.televoteOdds ?? DEFAULT_ODDS.televoteOdds,
      };
      const defaultOdds = yearOddsMap.get(code) || {
        juryOdds: DEFAULT_ODDS.juryOdds,
        televoteOdds: DEFAULT_ODDS.televoteOdds,
      };

      // Only save if odds differ from defaults
      if (
        currentOdds.juryOdds !== defaultOdds.juryOdds ||
        currentOdds.televoteOdds !== defaultOdds.televoteOdds
      ) {
        return [code, currentOdds.juryOdds, currentOdds.televoteOdds] as [
          string,
          number,
          number,
        ];
      }

      return null;
    })
    .filter((tuple): tuple is [string, number, number] => tuple !== null);

  const pointsSystem = general.pointsSystem as unknown as PointsItem[];
  const settingsPointsSystem =
    general.settingsPointsSystem as unknown as PointsItem[];
  const televotePointsSystem =
    general.televotePointsSystem as unknown as PointsItem[];
  const settingsTelevotePointsSystem =
    general.settingsTelevotePointsSystem as unknown as PointsItem[];
  const { splitPointsSystem } = general.settings;
  const { allowMultiplePointsToSameEntry } = general.settings;

  // Helper to create optimized points payload
  const createPointsPayload = (points: PointsItem[]) => {
    return points.map((p) => ({
      id: p.id,
      value: p.value,
      ...(p.showDouzePoints ? { showDouzePoints: true } : {}), // Only save when true
    }));
  };

  let setupPointsPayload: any = undefined;
  let simulationPointsPayload: any = undefined;
  let setupJuryPointsPayload: any = undefined;
  let setupTelevotePointsPayload: any = undefined;
  let simulationJuryPointsPayload: any = undefined;
  let simulationTelevotePointsPayload: any = undefined;

  if (splitPointsSystem) {
    // Save jury and televote systems separately
    if (!isDefaultPointsSystem(settingsPointsSystem)) {
      setupJuryPointsPayload = createPointsPayload(settingsPointsSystem);
    }
    if (!isDefaultPointsSystem(settingsTelevotePointsSystem)) {
      setupTelevotePointsPayload = createPointsPayload(
        settingsTelevotePointsSystem,
      );
    }
    if (
      !isDeepEqual(pointsSystem, settingsPointsSystem) &&
      !isDefaultPointsSystem(pointsSystem)
    ) {
      simulationJuryPointsPayload = createPointsPayload(pointsSystem);
    }
    if (
      !isDeepEqual(televotePointsSystem, settingsTelevotePointsSystem) &&
      !isDefaultPointsSystem(televotePointsSystem)
    ) {
      simulationTelevotePointsPayload =
        createPointsPayload(televotePointsSystem);
    }
  } else {
    // Determine what to save based on setup vs simulation points systems
    const isSetupDefault = isDefaultPointsSystem(settingsPointsSystem);
    const isSimulationDefault = isDefaultPointsSystem(pointsSystem);
    const isSamePointsSystems = isDeepEqual(pointsSystem, settingsPointsSystem);

    // If both are default, save nothing
    if (isSetupDefault && isSimulationDefault) {
      // No points systems to save
    }
    // If they're the same (but not default), save only in setup
    else if (isSamePointsSystems) {
      setupPointsPayload = createPointsPayload(settingsPointsSystem);
      // simulationPointsPayload remains undefined - will use setup when loading
    }
    // If they're different, save both
    else {
      setupPointsPayload = createPointsPayload(settingsPointsSystem);
      simulationPointsPayload = createPointsPayload(pointsSystem);
    }
  }

  // setup.stages: stable config with participants/voters by code
  const setupStagesPayload = setupStages.map((stage) => {
    const participants = getOrderedStageParticipantCodes(stage);
    const o = stage.overrides?.pointsSystem;
    const oddsOverride = stage.overrides?.odds;
    const overridesPayload: NonNullable<
      ContestSnapshot['setup']['stages'][number]['overrides']
    > = {};

    if (o) {
      overridesPayload.pointsSystem = {
        pointsSystem: createPointsPayload(o.pointsSystem),
        ...(o.splitPointsSystem
          ? {
              televotePointsSystem: createPointsPayload(o.televotePointsSystem),
            }
          : {}),
        ...(o.splitPointsSystem ? { splitPointsSystem: true } : {}),
        ...(o.allowMultiplePointsToSameEntry
          ? { allowMultiplePointsToSameEntry: true }
          : {}),
      };
    }

    if (oddsOverride) {
      // Save every stage country's odds explicitly (all-or-nothing), so the
      // override still resolves correctly if the global odds later change.
      const oddsCountryTuples = Object.entries(oddsOverride.countryOdds).map(
        ([code, odds]) =>
          [
            code,
            odds.juryOdds ?? DEFAULT_ODDS.juryOdds,
            odds.televoteOdds ?? DEFAULT_ODDS.televoteOdds,
          ] as [string, number, number],
      );

      overridesPayload.odds = {
        ...(oddsCountryTuples.length > 0
          ? { countryOdds: oddsCountryTuples }
          : {}),
        randomnessLevel: oddsOverride.randomnessLevel,
        pointsSpread: oddsOverride.pointsSpread,
      };
    }

    // The stage's own switches; unset follows Settings.
    if (stage.overrides?.enablePredefinedVotes !== undefined) {
      overridesPayload.enablePredefinedVotes =
        stage.overrides.enablePredefinedVotes;
    }

    if (stage.overrides?.pickQualifiers !== undefined) {
      overridesPayload.pickQualifiers = stage.overrides.pickQualifiers;
    }

    // All at once (docs/jurors.md); juror by juror is the default.
    if (stage.overrides?.juryAnnouncement === 'together') {
      overridesPayload.juryAnnouncement = 'together';
    }

    if (stage.overrides?.televoteByCountry !== undefined) {
      overridesPayload.televoteByCountry = stage.overrides.televoteByCountry;
    }

    const stageOverridesPayload =
      Object.keys(overridesPayload).length > 0
        ? { overrides: overridesPayload }
        : {};
    const stageData: any = {
      id: stage.id,
      name: stage.name,
      order: stage.order ?? 0,
      ...(stage.votingMode !== DEFAULT_VOTING_MODE
        ? { votingMode: stage.votingMode }
        : {}),
      ...combineByPayload(stage),
      ...(stage.qualifiesTo ? { qualifiesTo: stage.qualifiesTo } : {}),
      participants,
      ...(stage.votingCountries && stage.votingCountries.length > 0
        ? { voters: stage.votingCountries.map((v) => v.code) }
        : {}),
      ...(hasVoterChannels(stage)
        ? { voterChannels: stage.voterChannels }
        : {}),
      ...(stage.firstHalfSize !== undefined &&
      stage.firstHalfSize > 0 &&
      stage.firstHalfSize < participants.length
        ? { firstHalfSize: stage.firstHalfSize }
        : {}),
      ...stageOverridesPayload,
    };

    return stageData;
  });

  // Allocation draw: only what differs from a fresh contest, so untouched
  // contests keep their fingerprint.
  const drawState = useAllocationDrawStore.getState();
  const setupStageIds = new Set(setupStages.map((s) => s.id));
  const drawnEntries = Object.entries(drawState.drawn).filter(([id]) =>
    setupStageIds.has(id),
  );
  const changedRules = Object.fromEntries(
    (Object.keys(OFFICIAL_RULES) as Array<keyof DrawRules>)
      .filter((key) => !isDeepEqual(drawState.rules[key], OFFICIAL_RULES[key]))
      .map((key) => [key, drawState.rules[key]]),
  );
  const allocationDraw =
    drawnEntries.length > 0 || Object.keys(changedRules).length > 0
      ? {
          ...(Object.keys(changedRules).length > 0
            ? { rules: changedRules }
            : {}),
          ...(drawnEntries.length > 0
            ? { drawn: Object.fromEntries(drawnEntries) }
            : {}),
        }
      : undefined;

  const waitingForDraw = Object.entries(eventAssignments ?? {})
    .filter(([, group]) => group === CountryAssignmentGroup.TO_BE_DRAWN)
    .map(([code]) => code);

  const snapshot: any = {
    schemaVersion: 1,
    setup: {
      ...(countriesStore.isFromScratch
        ? { fromScratch: true }
        : { baseYear: general.year }),
      ...(general.settings.contestType !== 'esc'
        ? { contestType: general.settings.contestType }
        : {}),
      // The real ballots (a replay, a what-if, or a contest saved from one):
      // kept out of the fans' numbers per edition (backend).
      ...(scoreboard.realShow !== null || scoreboard.holdsRealShowVotes
        ? { realShow: true }
        : {}),
      ...(countriesStore.usesRealSetup ? { realSetup: true } : {}),
      ...(general.settings.randomnessLevel !== DEFAULT_RANDOMNESS_LEVEL
        ? { randomnessLevel: general.settings.randomnessLevel }
        : {}),
      ...(general.settings.pointsSpread !== DEFAULT_POINTS_SPREAD
        ? { pointsSpread: general.settings.pointsSpread }
        : {}),
      ...(setupPointsPayload ? { pointsSystem: setupPointsPayload } : {}),
      ...(splitPointsSystem ? { splitPointsSystem: true } : {}),
      ...(allowMultiplePointsToSameEntry
        ? { allowMultiplePointsToSameEntry: true }
        : {}),
      ...(setupJuryPointsPayload
        ? { juryPointsSystem: setupJuryPointsPayload }
        : {}),
      ...(setupTelevotePointsPayload
        ? { televotePointsSystem: setupTelevotePointsPayload }
        : {}),
      ...(countryOddsTuples.length > 0
        ? { countryOdds: countryOddsTuples }
        : {}),
      stages: setupStagesPayload,
      ...(allocationDraw ? { allocationDraw } : {}),
      // The countries waiting for the draw: a pre-draw lineup (a season's
      // 2027 main contest) keeps them across a save and a load.
      ...(waitingForDraw.length > 0 ? { toBeDrawn: waitingForDraw } : {}),
      // Every override, not just the line-up's: one picked for a pool
      // country is part of the contest too.
      ...(Object.keys(countriesStore.entryOverrides).length > 0
        ? { entryOverrides: countriesStore.entryOverrides }
        : {}),
      // Only what differs from the base edition's songs (docs/entry-songs.md).
      ...(Object.keys(countriesStore.contestSongs).length > 0
        ? { entrySongs: countriesStore.contestSongs }
        : {}),
      // The Voting data's jury size, only when one was picked.
      ...(countriesStore.jurySize !== undefined
        ? { jurySize: countriesStore.jurySize }
        : {}),
      ...(jurors.length > 0 ? { jurors } : {}),
    },
    ...(customEntriesUsed.length > 0 ? { customEntriesUsed } : {}),
  };

  // Include simulation state if simulation is active
  const hasActiveStages = (scoreboard.eventStages || []).length > 0;

  if (hasActiveStages) {
    const countriesStateByStage: Record<string, CountriesStateItem[]> = {};

    for (const stage of scoreboard.eventStages) {
      const orderedCodes = getOrderedStageParticipantCodes(stage);
      const byCode = new Map(stage.countries.map((c) => [c.code, c]));

      countriesStateByStage[stage.id] = orderedCodes
        .map((code) => byCode.get(code))
        .filter((c): c is Country => !!c)
        .map((c) => {
          const countryState: CountriesStateItem = {
            code: c.code,
            qualifiedFromStageIds: c.qualifiedFromStageIds,
          };
          // Only save points if they are non-zero (0 is default)
          const juryPoints = c.juryPoints ?? 0;
          const televotePoints = c.televotePoints ?? 0;

          if (juryPoints !== 0) {
            countryState.juryPoints = juryPoints;
          }
          if (televotePoints !== 0) {
            countryState.televotePoints = televotePoints;
          }
          // Only save isVotingFinished if it's true (false is default)
          if (c.isVotingFinished) {
            countryState.isVotingFinished = true;
          }

          return countryState;
        });
    }

    // Create lookup map for setup stages
    const setupStagesMap = new Map(setupStagesPayload.map((s) => [s.id, s]));

    // Save simulation stages with optimization for identical stages
    const simulationStages = scoreboard.eventStages.map((stage) => {
      const setupStage = setupStagesMap.get(stage.id);

      // Compare all fields except runtime state (isOver, isJuryVoting)
      const isSameAsSetupWithoutParticipants =
        setupStage &&
        setupStage.name === stage.name &&
        (setupStage.order ?? 0) === (stage.order ?? 0) &&
        (setupStage.votingMode || DEFAULT_VOTING_MODE) ===
          (stage.votingMode || DEFAULT_VOTING_MODE) &&
        isDeepEqual(setupStage.qualifiesTo, stage.qualifiesTo) &&
        isDeepEqual(
          setupStage.voters || [],
          (stage.votingCountries || []).map((v) => v.code),
        ) &&
        isDeepEqual(setupStage.voterChannels, stage.voterChannels) &&
        (setupStage.combineBy ?? null) ===
          (combineByPayload(stage).combineBy ?? null);

      if (isSameAsSetupWithoutParticipants) {
        const participants = getOrderedStageParticipantCodes(stage);
        const isParticipantsSame = isDeepEqual(
          setupStage.participants,
          participants,
        );

        // Only store runtime state - setup data will be used during loading
        return {
          id: stage.id,
          ...(isParticipantsSame
            ? { isSameAsSetup: true }
            : { isSameAsSetupWithoutParticipants: true, participants }),
          isOver: !!stage.isOver,
          isJuryVoting: !!stage.isJuryVoting,
          ...televoteStartPayload(stage),
          ...withdrawalsPayload(stage),
        };
      }

      // Store full stage data (including any differences from setup)
      return {
        id: stage.id,
        name: stage.name,
        order: stage.order ?? 0,
        votingMode: stage.votingMode,
        ...combineByPayload(stage),
        qualifiesTo: stage.qualifiesTo,
        participants: getOrderedStageParticipantCodes(stage),
        voters: (stage.votingCountries || []).map((v) => v.code),
        ...(hasVoterChannels(stage)
          ? { voterChannels: stage.voterChannels }
          : {}),
        isOver: !!stage.isOver,
        isJuryVoting: !!stage.isJuryVoting,
        ...televoteStartPayload(stage),
        ...withdrawalsPayload(stage),
      };
    });

    snapshot.simulation = {
      ...(simulationPointsPayload
        ? { pointsSystem: simulationPointsPayload }
        : {}),
      ...(simulationJuryPointsPayload
        ? { juryPointsSystem: simulationJuryPointsPayload }
        : {}),
      ...(simulationTelevotePointsPayload
        ? { televotePointsSystem: simulationTelevotePointsPayload }
        : {}),
      stages: simulationStages,
      results: {
        predefinedVotes: encodePredefinedVotes(
          scoreboard.predefinedVotes,
          new Map(
            scoreboard.eventStages.map((stage) => [stage.id, stage.votingMode]),
          ),
        ),
        currentStageId: scoreboard.currentStageId,
        votingCountryIndex: scoreboard.votingCountryIndex,
        votingPointsIndex: scoreboard.votingPointsIndex,
        televotingProgress: scoreboard.televotingProgress,
        currentRevealTelevotePoints: scoreboard.currentRevealTelevotePoints,
        winnerCountryCode: scoreboard.winnerCountry?.code,
        // What only the resume load reads, kept out unless it says something.
        ...(Object.values(scoreboard.qualificationOrder ?? {}).some(
          (order) => Object.keys(order).length > 0,
        )
          ? { qualificationOrder: scoreboard.qualificationOrder }
          : {}),
        ...(scoreboard.juryScaleReveal
          ? { juryScaleReveal: scoreboard.juryScaleReveal }
          : {}),
        ...(scoreboard.isReplayingSavedVotes
          ? { replayingSavedVotes: true }
          : {}),
        ...(scoreboard.isReplayingSavedVotes &&
        Object.keys(scoreboard.typedTelevote).length > 0
          ? { typedTelevote: scoreboard.typedTelevote }
          : {}),
      },
      countriesStateByStage,
    };
  }

  return snapshot;
}

/**
 * A saved contest's ballots with their points, by stage: each vote's id read
 * through the points system its stage used. What a load puts in the store,
 * and what History's Yours shows without loading the contest.
 */
export const decodeSnapshotVotes = (
  snapshot: ContestSnapshot,
): Record<string, Partial<StageVotes>> => {
  if (!snapshot.simulation) return {};

  // Resolve jury and televote systems for vote decoding
  let decodeJurySystem: PointsItem[];
  let decodeTelevoteSystem: PointsItem[];

  if (snapshot.setup.splitPointsSystem) {
    decodeJurySystem = getPointsSystem(
      snapshot.simulation.juryPointsSystem || snapshot.setup.juryPointsSystem,
    );
    decodeTelevoteSystem = getPointsSystem(
      snapshot.simulation.televotePointsSystem ||
        snapshot.setup.televotePointsSystem,
    );
  } else {
    const sharedSource =
      snapshot.simulation.pointsSystem || snapshot.setup.pointsSystem;
    const sharedSystem = getPointsSystem(sharedSource);

    decodeJurySystem = sharedSystem;
    decodeTelevoteSystem = sharedSystem;
  }

  // Build per-stage decode maps for stages that have points system overrides
  const stagePointsMaps = new Map<
    string,
    {
      juryById: Map<number, PointsItem>;
      televoteById: Map<number, PointsItem>;
    }
  >();

  for (const setupStage of snapshot.setup.stages) {
    const o = setupStage.overrides?.pointsSystem;

    if (!o) continue;
    const splitInOverride = o.splitPointsSystem ?? false;
    const jurySystem = getPointsSystem(o.pointsSystem);
    const televoteSystem = splitInOverride
      ? getPointsSystem(o.televotePointsSystem)
      : jurySystem;

    stagePointsMaps.set(setupStage.id, {
      juryById: new Map(jurySystem.map((p) => [p.id, p])),
      televoteById: new Map(televoteSystem.map((p) => [p.id, p])),
    });
  }

  const setupVotingModes = new Map(
    snapshot.setup.stages.map((s) => [s.id, s.votingMode]),
  );
  const combinedStageIds = new Set(
    (snapshot.simulation.stages as any[])
      .filter(
        (s) =>
          (s.votingMode ?? setupVotingModes.get(s.id)) ===
          StageVotingMode.COMBINED,
      )
      .map((s) => s.id as string),
  );

  return decodePredefinedVotes(
    snapshot.simulation.results.predefinedVotes as any,
    decodeJurySystem,
    decodeTelevoteSystem,
    stagePointsMaps.size > 0 ? stagePointsMaps : undefined,
    combinedStageIds,
  );
};

export enum SimulationLoadOptions {
  RESULTS = 'results',
  PRESENTATION = 'presentation',
  /**
   * Exactly where the show was left (seasons switch contests this way):
   * the same stage, voter, value and televote progress, the qualifiers
   * picked so far, the jury scale reveal's cursor, no presentation running
   * and no undo history.
   */
  RESUME = 'resume',
}

export interface LoadContestOptions {
  generalInfo: boolean;
  theme?: boolean;
  setup: boolean;
  simulation: boolean;
  simulationLoadOption?: SimulationLoadOptions;
}

export async function applyContestSnapshotToStores(
  snapshot: ContestSnapshot,
  contest: Contest,
  updateMetadataOnly = false,
  loadOptions: LoadContestOptions = {
    generalInfo: true,
    theme: true,
    setup: true,
    simulation: true,
    simulationLoadOption: SimulationLoadOptions.RESULTS,
  },
) {
  const countriesStore = useCountriesStore.getState();
  const general = useGeneralStore.getState();

  if (updateMetadataOnly) {
    if (loadOptions.generalInfo) {
      useGeneralStore.setState({
        settings: {
          ...general.settings,
          contestName: contest.name,
          contestDescription: contest.description ?? '',
          contestYear: contest.year?.toString() ?? '',
          hostingCountryCode: contest.hostingCountryCode,
        },
      });
    }

    return;
  }

  // A full snapshot load needs the lazily-installed engine further down
  // (resetJuryScaleReveal). Start the chunk download now so it overlaps the
  // countries fetch and the snapshot decode instead of serializing after them
  // (a deep link into a saved contest can arrive before the idle preloader
  // has fired).
  const scoreboardEnginePromise = ensureScoreboardEngine();

  // The await further down surfaces a load failure; this handler only stops
  // the rejection going unhandled if the decode throws before reaching it.
  scoreboardEnginePromise.catch(() => undefined);

  // Apply custom entries if setup is enabled
  if (loadOptions.setup || loadOptions.simulation) {
    // The account's own entries stay; the entries another loaded contest
    // brought along (a season's national finals: ADR 0002) go when this
    // contest's setup replaces its setup.
    const existing = (countriesStore.customCountries || []).filter(
      (c) => !loadOptions.setup || !c.isImported,
    );

    // Merge custom entries into local custom countries (portable)
    const importedCustoms: BaseCountry[] = (
      snapshot.customEntriesUsed || []
    ).map((e) => {
      // Someone else's contest: keep only colours the app can draw.
      const colors = sanitizeEntryColors(e.colors);

      return {
        code: e.code,
        name: e.name,
        category: 'Custom',
        flag: e.flag,
        ...(e.shortCode ? { shortCode: e.shortCode } : {}),
        ...(colors ? { colors } : {}),
        isImported: true,
      };
    });

    // Store imported entries separately for persistence
    useGeneralStore.setState({ importedCustomEntries: importedCustoms });

    const mergedCustomCountries = [...existing, ...importedCustoms].filter(
      (c, index, self) => index === self.findIndex((t) => t.code === c.code),
    );

    useCountriesStore.setState({ customCountries: mergedCustomCountries });

    // The contest's own names and flags replace the previous contest's
    // (none saved: every country as it ships). Before the lookup below,
    // so voters and stages are built with them.
    useCountriesStore
      .getState()
      .replaceEntryOverrides(
        sanitizeEntryOverrides(snapshot.setup.entryOverrides),
      );
    // Its own artists and songs too (none saved: the edition's, if any).
    useCountriesStore
      .getState()
      .setContestSongs(sanitizeContestSongs(snapshot.setup.entrySongs));
    // And its jury size (none saved: the default for its year).
    useCountriesStore.getState().setJurySize(snapshot.setup.jurySize);
  }

  // Its jurors (none saved: none). Only with the setup, since they go with
  // its stages' voter lists.
  const savedJurors = cleanJurors(snapshot.setup.jurors);

  if (loadOptions.setup) useCountriesStore.getState().setJurors(savedJurors);

  const allCountries = countriesStore.getAllCountries(true);
  const byCode = new Map(allCountries.map((c) => [c.code, c]));
  // Voters come back by code: a country (with the contest's own names), a
  // custom entry, or one of the contest's jurors.
  const voterByCode = voterLookup(allCountries, savedJurors);

  const toVotingCountry = (code: string): VotingCountry => {
    const found = voterByCode.get(code);

    return {
      code,
      name: found?.name ?? code,
      ...(found?.flag ? { flag: found.flag } : {}),
    };
  };

  const isPresentationMode =
    loadOptions.simulationLoadOption === SimulationLoadOptions.PRESENTATION;
  const isResume =
    loadOptions.simulationLoadOption === SimulationLoadOptions.RESUME;

  // Apply general info settings
  const generalSettingsUpdate: any = {};
  const generalSettingsUpdateSettings: any = {};

  if (loadOptions.generalInfo) {
    generalSettingsUpdateSettings.contestName = contest.name;
    generalSettingsUpdateSettings.contestDescription =
      contest.description ?? '';
    generalSettingsUpdateSettings.contestYear = contest.year?.toString() ?? '';
    generalSettingsUpdateSettings.hostingCountryCode =
      contest.hostingCountryCode;
  }

  // Apply setup settings
  if (loadOptions.setup) {
    if (snapshot.setup.splitPointsSystem) {
      const jurySystem = getPointsSystem(snapshot.setup.juryPointsSystem);
      const televoteSystem = getPointsSystem(
        snapshot.setup.televotePointsSystem,
      );

      generalSettingsUpdate.pointsSystem = jurySystem;
      generalSettingsUpdate.settingsPointsSystem = jurySystem;
      generalSettingsUpdate.televotePointsSystem = televoteSystem;
      generalSettingsUpdate.settingsTelevotePointsSystem = televoteSystem;
      generalSettingsUpdateSettings.splitPointsSystem = true;
    } else {
      const settingsPointsSystem = getPointsSystem(snapshot.setup.pointsSystem);

      generalSettingsUpdate.pointsSystem = settingsPointsSystem;
      generalSettingsUpdate.settingsPointsSystem = settingsPointsSystem;
      generalSettingsUpdate.televotePointsSystem = settingsPointsSystem;
      generalSettingsUpdate.settingsTelevotePointsSystem = settingsPointsSystem;
      generalSettingsUpdateSettings.splitPointsSystem = false;
    }
    generalSettingsUpdateSettings.allowMultiplePointsToSameEntry =
      !!snapshot.setup.allowMultiplePointsToSameEntry;
    generalSettingsUpdateSettings.randomnessLevel =
      snapshot.setup.randomnessLevel ?? DEFAULT_RANDOMNESS_LEVEL;
    generalSettingsUpdateSettings.pointsSpread =
      snapshot.setup.pointsSpread ?? DEFAULT_POINTS_SPREAD;
  }

  // Apply simulation settings
  if (loadOptions.simulation) {
    if (snapshot.setup.splitPointsSystem) {
      const simJurySystem = getPointsSystem(
        snapshot.simulation?.juryPointsSystem ||
          snapshot.setup.juryPointsSystem,
      );
      const simTelevoteSystem = getPointsSystem(
        snapshot.simulation?.televotePointsSystem ||
          snapshot.setup.televotePointsSystem,
      );

      generalSettingsUpdate.pointsSystem = simJurySystem;
      generalSettingsUpdate.settingsPointsSystem = getPointsSystem(
        snapshot.setup.juryPointsSystem,
      );
      generalSettingsUpdate.televotePointsSystem = simTelevoteSystem;
      generalSettingsUpdate.settingsTelevotePointsSystem = getPointsSystem(
        snapshot.setup.televotePointsSystem,
      );
      generalSettingsUpdateSettings.splitPointsSystem = true;
    } else {
      const simulationPointsSystem = getPointsSystem(
        snapshot.simulation?.pointsSystem || snapshot.setup.pointsSystem,
      );

      generalSettingsUpdate.pointsSystem = simulationPointsSystem;
      generalSettingsUpdate.settingsPointsSystem = getPointsSystem(
        snapshot.setup.pointsSystem,
      );
      generalSettingsUpdate.televotePointsSystem = simulationPointsSystem;
      generalSettingsUpdate.settingsTelevotePointsSystem = getPointsSystem(
        snapshot.setup.pointsSystem,
      );
      generalSettingsUpdateSettings.splitPointsSystem = false;
    }

    generalSettingsUpdateSettings.allowMultiplePointsToSameEntry =
      !!snapshot.setup.allowMultiplePointsToSameEntry;

    // Enable presentation mode if selected
    if (isPresentationMode) {
      generalSettingsUpdateSettings.presentationModeEnabled = true;
    }
  }

  if (Object.keys(generalSettingsUpdate).length > 0) {
    useGeneralStore.setState({
      ...generalSettingsUpdate,
      settings: {
        ...general.settings,
        ...generalSettingsUpdateSettings,
      },
      presentationSettings: {
        ...general.presentationSettings,
        isPresenting: isResume ? false : general.settings.autoStartPresentation,
      },
    });
  }

  // Apply odds - merge with base year defaults
  if (loadOptions.setup) {
    const oddsRecord: Record<
      string,
      { juryOdds?: number; televoteOdds?: number }
    > = {};

    // First, load base year defaults for all participants
    const { baseYear } = snapshot.setup;
    const contestType = resolveContestType(snapshot.setup);

    if (baseYear) {
      // Load the base year countries to get correct defaults (ESC / JESC / Asia)
      await useCountriesStore
        .getState()
        .setInitialCountriesForYear(baseYear.toString() as Year, {
          force: true,
          contestType,
        });

      // The app is now on the contest's edition. Saving writes `year` and
      // `contestType` back as the contest's base, and the odds are saved as
      // differences from that edition's line-up: left on the previous one, a
      // re-save would read them against the wrong line-up on the next load.
      // `setYear` would also reset the setup, so only the fields move.
      useGeneralStore.setState((state) => ({
        year: baseYear.toString() as Year,
        settings: { ...state.settings, contestType },
      }));

      const baseYearCountries =
        useCountriesStore.getState().allCountriesForYear;
      const yearDefaults = baseYearCountries.reduce((acc, country) => {
        acc[country.code] = {
          juryOdds: country.juryOdds ?? DEFAULT_ODDS.juryOdds,
          televoteOdds: country.televoteOdds ?? DEFAULT_ODDS.televoteOdds,
        };

        return acc;
      }, {} as Record<string, { juryOdds: number; televoteOdds: number }>);

      // Apply defaults first
      Object.entries(yearDefaults).forEach(([code, defaults]) => {
        oddsRecord[code] = defaults;
      });
    }

    // Then override with saved custom odds
    (snapshot.setup.countryOdds || []).forEach(
      ([code, juryOdds, televoteOdds]) => {
        oddsRecord[code] = { juryOdds, televoteOdds };
      },
    );
    // Replace (not merge) so odds from a previously loaded contest — e.g. custom
    // entries no longer present — don't linger and pollute this contest's results.
    useCountriesStore.getState().setBulkCountryOdds(oddsRecord, true);
  }

  // Rebuild eventAssignments + configuredEventStages for setup UI
  if (loadOptions.setup) {
    const assignments: Record<string, string> = {};

    allCountries.forEach((c) => {
      assignments[c.code] = CountryAssignmentGroup.NOT_PARTICIPATING;
    });
    snapshot.setup.stages.forEach((stage) => {
      stage.participants.forEach((code) => {
        const currentAssignment = assignments[code];

        if (currentAssignment === CountryAssignmentGroup.NOT_PARTICIPATING) {
          assignments[code] = stage.id;
        }
      });
    });
    (snapshot.setup.toBeDrawn ?? []).forEach((code) => {
      if (assignments[code] === CountryAssignmentGroup.NOT_PARTICIPATING) {
        assignments[code] = CountryAssignmentGroup.TO_BE_DRAWN;
      }
    });

    const simStagesById =
      snapshot.simulation?.stages && Array.isArray(snapshot.simulation.stages)
        ? new Map(
            (snapshot.simulation.stages as any[]).map((st) => [st.id, st]),
          )
        : null;

    const usesRealSetup = snapshot.setup.realSetup === true;
    const realStages = usesRealSetup
      ? useCountriesStore.getState().lineupReal.setup?.stages
      : undefined;
    const simOrders = snapshot.setup.stages.map(
      (s) => (simStagesById?.get(s.id)?.participants ?? []) as string[],
    );

    /**
     * The real show's order for a stage whose show followed it: its own list
     * (this show's qualifiers in the places of the real ones they knocked
     * out) would look like the fan's at the next Start.
     */
    const followedRealOrder = (id: string, index: number) => {
      const real = realStages?.find((stage) => stage.id === id)?.runningOrder;
      const order = simOrders[index];

      return real &&
        order.length > 0 &&
        isDeepEqual(
          order,
          placeInRealOrder(real, order, simOrders.slice(0, index).flat()),
        )
        ? real
        : null;
    };

    const configuredStages: EventStage[] = snapshot.setup.stages.map((s, i) => {
      const simStage: any | undefined = simStagesById?.get(s.id);

      // Prefer simulation participants order when available (e.g. GF with qualifiers),
      // otherwise fall back to setup participants.
      const runningOrder =
        followedRealOrder(s.id, i) ??
        (simStage?.participants && simStage.participants.length > 0
          ? simStage.participants
          : s.participants) ??
        [];

      const stageOverrides = buildStageOverridesFromSnapshot(s.overrides);

      return {
        id: s.id,
        name: s.name,
        order: s.order,
        votingMode: (s.votingMode || DEFAULT_VOTING_MODE) as any,
        ...readCombineBy(s),
        qualifiesTo: s.qualifiesTo,
        countries: [],
        votingCountries: (s.voters || []).map(toVotingCountry),
        ...(s.voterChannels ? { voterChannels: s.voterChannels } : {}),
        isOver: false, // Setup stages are never "over"
        isJuryVoting: (s.votingMode || DEFAULT_VOTING_MODE) !== 'TELEVOTE_ONLY',
        runningOrder,
        ...(typeof s.firstHalfSize === 'number'
          ? { firstHalfSize: s.firstHalfSize }
          : {}),
        ...(stageOverrides ? { overrides: stageOverrides } : {}),
      };
    });

    useCountriesStore.setState({
      configuredEventStages: configuredStages,
      eventAssignments: assignments,
      usesRealSetup,
      isFromScratch: snapshot.setup.fromScratch === true,
    });

    // Allocation draw: a loaded contest never has countries waiting; it keeps
    // the "Drawn" chips and any customised rules it was saved with.
    const savedDraw = snapshot.setup.allocationDraw;
    const stageIds = new Set(configuredStages.map((st) => st.id));
    const drawn: Record<string, DrawnStageInfo> = {};

    Object.entries(savedDraw?.drawn ?? {}).forEach(([id, info]) => {
      if (stageIds.has(id) && info && Array.isArray(info.members)) {
        drawn[id] = {
          code: String(info.code ?? ''),
          order: (info.order as DrawnStageInfo['order']) ?? 'halves',
          members: info.members,
          voters: Array.isArray(info.voters) ? info.voters : [],
          ...(Array.isArray(info.drawOrder)
            ? { drawOrder: info.drawOrder }
            : {}),
        };
      }
    });
    useAllocationDrawStore.getState().hydrate({
      rules: {
        ...createOfficialRules(),
        ...((savedDraw?.rules ?? {}) as Partial<DrawRules>),
      },
      drawn,
    });
  }

  // This path bypasses `startEvent`, so simulation state it does not overwrite
  // has to be cleared explicitly. The scale-countdown cursor is persisted and
  // stage ids repeat across contests (SF1/SF2/GF), so a cursor left over from a
  // previous run would match the incoming stage and make the replay skip the
  // whole countdown, awarding only the 12 points. This also cancels any pending
  // "hide awards" timer. resetJuryScaleReveal is a lazily-installed engine
  // action — await the install (started at the top of the load) so the reset
  // runs before the snapshot state is applied below, not queued after it.
  await scoreboardEnginePromise;
  useScoreboardStore.getState().resetJuryScaleReveal();

  // Apply simulation state if present and enabled
  if (snapshot.simulation && loadOptions.simulation) {
    const decodedPredefinedVotes: Record<string, any> =
      decodeSnapshotVotes(snapshot);

    // Create lookup map for setup stages
    const setupStagesMap = new Map(snapshot.setup.stages.map((s) => [s.id, s]));

    // Rebuild scoreboard eventStages from simulation stages and countriesStateByStage
    const scoreboardStages: EventStage[] = (
      snapshot.simulation!.stages as any[]
    )
      .slice()
      .sort((a, b) => {
        // Get order from simulation stage or setup stage if same
        const orderA =
          a.isSameAsSetup || a.isSameAsSetupWithoutParticipants
            ? setupStagesMap.get(a.id)?.order ?? 0
            : a.order ?? 0;

        const orderB =
          b.isSameAsSetup || b.isSameAsSetupWithoutParticipants
            ? setupStagesMap.get(b.id)?.order ?? 0
            : b.order ?? 0;

        return orderA - orderB;
      })
      .map((s, idx, arr) => {
        const stageCountriesState: CountriesStateItem[] =
          snapshot.simulation!.countriesStateByStage?.[s.id] || [];
        const countriesFromState: Country[] = stageCountriesState.map((cs) => {
          const base = byCode.get(cs.code);
          // For presentation mode, start with no points
          const juryPoints = isPresentationMode ? 0 : cs.juryPoints ?? 0;
          const televotePoints = isPresentationMode
            ? 0
            : cs.televotePoints ?? 0;
          const points = juryPoints + televotePoints;

          return {
            ...(base || { code: cs.code, name: cs.code }),
            qualifiedFromStageIds: isPresentationMode
              ? []
              : cs.qualifiedFromStageIds,
            juryPoints,
            televotePoints,
            points,
            lastReceivedPoints: null,
            isVotingFinished: isPresentationMode
              ? false
              : cs.isVotingFinished ?? false, // Reset voting status for presentation
          } as Country;
        });

        const reorderCountries = (
          participantsOrder: string[] | undefined,
          fallbackOrder: string[] | undefined,
        ) => {
          const byCode = new Map(countriesFromState.map((c) => [c.code, c]));
          const base =
            (participantsOrder && participantsOrder.length > 0
              ? participantsOrder
              : fallbackOrder) || [];

          const baseCodes = base.filter((code) => byCode.has(code));
          const baseSet = new Set(baseCodes);
          const missing = countriesFromState
            .filter((c) => !baseSet.has(c.code))
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((c) => c.code);

          return [...baseCodes, ...missing]
            .map((code) => byCode.get(code))
            .filter((c): c is Country => !!c);
        };

        if (
          (s as any).isSameAsSetup ||
          (s as any).isSameAsSetupWithoutParticipants
        ) {
          // Merge setup stage data with runtime state
          const setupStage = setupStagesMap.get(s.id);

          if (!setupStage) {
            throw new Error(
              `Setup stage not found for simulation stage ${s.id}`,
            );
          }

          const simStage = s as any;
          const participantsOrder = simStage.participants as
            | string[]
            | undefined;

          const countries = reorderCountries(
            participantsOrder,
            setupStage.participants,
          );

          const stageOverrides = buildStageOverridesFromSnapshot(
            setupStage.overrides,
          );

          return {
            id: s.id,
            name: setupStage.name,
            order: setupStage.order ?? 0,
            votingMode: (setupStage.votingMode || DEFAULT_VOTING_MODE) as any,
            ...readCombineBy(setupStage),
            qualifiesTo: setupStage.qualifiesTo,
            votingCountries: (setupStage.voters || []).map(toVotingCountry),
            ...(setupStage.voterChannels
              ? { voterChannels: setupStage.voterChannels }
              : {}),
            isOver: isPresentationMode ? false : (s as any).isOver, // Runtime state
            isJuryVoting: (s as any).isJuryVoting, // Runtime state
            ...readTelevoteStart(s, isPresentationMode),
            isLastStage: idx === arr.length - 1,
            countries,
            runningOrder: participantsOrder ?? setupStage.participants,
            ...(stageOverrides ? { overrides: stageOverrides } : {}),
            ...readWithdrawals(simStage),
          } as EventStage;
        }
        // Use full stage data from simulation
        const simStage = s as any;

        const countries = reorderCountries(
          simStage.participants as string[] | undefined,
          undefined,
        );

        // Overrides live in setup.stages, not simulation.stages
        const setupStageForOverrides = setupStagesMap.get(s.id);
        const stageOverrides = buildStageOverridesFromSnapshot(
          setupStageForOverrides?.overrides,
        );

        return {
          id: s.id,
          name: s.name,
          order: s.order ?? 0,
          votingMode: (s.votingMode || DEFAULT_VOTING_MODE) as any,
          ...readCombineBy(s),
          qualifiesTo: s.qualifiesTo,
          votingCountries: (s.voters || []).map(toVotingCountry),
          ...(s.voterChannels ? { voterChannels: s.voterChannels } : {}),
          isOver: isPresentationMode ? false : s.isOver, // Preserve runtime state
          isJuryVoting:
            s.isJuryVoting !== undefined
              ? s.isJuryVoting
              : (s.votingMode || DEFAULT_VOTING_MODE) !== 'TELEVOTE_ONLY', // Preserve runtime state or fallback to default
          ...readTelevoteStart(s, isPresentationMode),
          isLastStage: idx === arr.length - 1,
          countries,
          runningOrder: simStage.participants ?? countries.map((c) => c.code),
          ...(stageOverrides ? { overrides: stageOverrides } : {}),
          ...readWithdrawals(simStage),
        } as EventStage;
      });

    // A combined stage saved before its halves decided its ballots (no
    // `fromHalves`) keeps only its combined ballots (ADR 0004).
    scoreboardStages.forEach((stage) => {
      const stageVotes = decodedPredefinedVotes[stage.id];

      if (stageVotes) {
        decodedPredefinedVotes[stage.id] = normalizeCombinedVotes(
          stageVotes,
          stage.votingMode,
        );
      }
    });

    const typedTelevote = readSavedTypedTelevote(
      snapshot,
      scoreboardStages,
      decodedPredefinedVotes,
      { isPresentationMode, isResume },
    );
    const countryPoints = Object.fromEntries(
      Object.entries(
        calculateCountryPointsByStage(scoreboardStages, decodedPredefinedVotes),
      ).map(([stageId, points]) => [
        stageId,
        withTypedTelevote(points, typedTelevote[stageId]),
      ]),
    );

    // A contest saved before the ballots broke ties may have another winner
    // of a full tie today (docs/running-order-and-tiebreaking.md): the board
    // ranks it first, so the winner follows. Only a tie the ballots settle
    // changes it; anything else keeps the saved winner.
    const savedWinnerCode = snapshot.simulation!.results.winnerCountryCode;
    const finalStage = scoreboardStages[scoreboardStages.length - 1];
    const finalStageVotes = finalStage
      ? decodedPredefinedVotes[finalStage.id]
      : undefined;
    const savedWinner = savedWinnerCode
      ? finalStage?.countries.find((c) => c.code === savedWinnerCode) ??
        scoreboardStages
          .flatMap((s) => s.countries)
          .find((c) => c.code === savedWinnerCode) ??
        null
      : null;
    const rankedWinner =
      savedWinner && finalStage?.countries.includes(savedWinner)
        ? getWinnerCountry(finalStage.countries, finalStage, finalStageVotes)
        : null;
    const compareBallots = createTiebreakComparator(
      buildStageTiebreak(finalStage?.votingMode, finalStageVotes),
    );
    const loadedWinner =
      rankedWinner &&
      savedWinner &&
      rankedWinner !== savedWinner &&
      rankedWinner.points === savedWinner.points &&
      rankedWinner.televotePoints === savedWinner.televotePoints &&
      (compareBallots?.(rankedWinner, savedWinner) ?? 0) < 0
        ? rankedWinner
        : savedWinner;

    // For presentation mode, set everything to the starting state
    const firstStage = scoreboardStages[0];
    const presentationModeStages = isPresentationMode
      ? scoreboardStages.map((stage, index) => ({
          ...stage,
          isOver: false, // Reset all stages to not over
          isJuryVoting:
            index === 0
              ? stage.votingMode !== StageVotingMode.TELEVOTE_ONLY
              : stage.isJuryVoting,
        }))
      : scoreboardStages;

    let firstVotingCountryIndex = 0;

    if (firstStage && firstStage.votingMode === StageVotingMode.TELEVOTE_ONLY) {
      firstVotingCountryIndex = firstStage.countries.length - 1;
    }

    useScoreboardStore.setState({
      eventStages: presentationModeStages,
      currentStageId: isPresentationMode
        ? firstStage?.id
        : snapshot.simulation!.results.currentStageId,
      viewedStageId: null,
      votingCountryIndex: isPresentationMode
        ? firstVotingCountryIndex
        : snapshot.simulation!.results.votingCountryIndex,
      votingPointsIndex: isPresentationMode
        ? 0
        : snapshot.simulation!.results.votingPointsIndex,
      televotingProgress: isPresentationMode
        ? 0
        : snapshot.simulation!.results.televotingProgress,
      currentRevealTelevotePoints: isPresentationMode
        ? 0
        : isResume
        ? snapshot.simulation!.results.currentRevealTelevotePoints
        : snapshot.simulation!.results.currentRevealTelevotePoints ?? 0,
      predefinedVotes: decodedPredefinedVotes,
      // In presentation mode these loaded votes are replayed as-is across every
      // stage; flag it so stage transitions don't regenerate them (and so the
      // predefinition modal prefills from them when the user has it enabled).
      isReplayingSavedVotes:
        isPresentationMode ||
        (isResume && !!snapshot.simulation!.results.replayingSavedVotes),
      typedTelevote,
      // A contest is never the real show; `startRealShow` sets it after this.
      realShow: null,
      // But its votes may be one's, saved: they keep the marker on a re-save
      // until a new Start (`startRealShow`'s own snapshot carries it too).
      holdsRealShowVotes: snapshot.setup.realShow === true,
      countryPoints: countryPoints, // TODO: we used to clear country points for fresh presentation(`isPresentationMode ? {} : countryPoints`), but it caused a bug when presenting a contest with no-points semis, so we keep the country points for now, but needs to check if it doesn't cause any other bugs later
      winnerCountry: isPresentationMode ? null : loadedWinner,
      showQualificationResults: false,
      ...(isResume
        ? {
            qualificationOrder:
              snapshot.simulation!.results.qualificationOrder ?? {},
            juryScaleReveal:
              snapshot.simulation!.results.juryScaleReveal ?? null,
            viewedStageId: null,
          }
        : {}),
    } as any);
  } else {
    // No simulation state - just clear the scoreboard
    useScoreboardStore.setState({
      eventStages: [],
      currentStageId: null,
      votingCountryIndex: 0,
      votingPointsIndex: 0,
      televotingProgress: 0,
      predefinedVotes: {},
      countryPoints: {},
      winnerCountry: null,
      showQualificationResults: false,
      isReplayingSavedVotes: false,
      typedTelevote: {},
      realShow: null,
      holdsRealShowVotes: false,
    } as any);
  }

  if (isPresentationMode) {
    useCountriesStore.setState({
      eventSetupModalOpen: false,
    });
  }

  // A resumed contest starts its own undo history: Undo never reaches into
  // the contest open before it.
  if (isResume) useScoreboardStore.temporal.getState().clear();
}
