'use client';
import React, { createContext, useContext, useMemo } from 'react';

import {
  resolveSnapshotCountries,
  resolveSnapshotNextStages,
  resolveSnapshotParticipants,
  snapshotSongLookup,
  snapshotStages,
} from '../data/contestRows';
import { useEditionSongsQuery } from '../data/editionSongs';
import {
  SAMPLE_COUNTRIES,
  SAMPLE_RUNNING_ORDER,
  SAMPLE_STAGE,
  SAMPLE_VOTERS,
  SAMPLE_VOTES,
} from '../data/sampleRows';
import { DataBinding, ElementDataBinding, ManualRow } from '../model/design';

import { useContestByIdQuery, useContestSnapshotQuery } from '@/api/contests';
import { useCountryDisplay, useCountrySorter } from '@/components/board/hooks';
import { resolveContestType } from '@/data/contestTypes';
import type { EntrySong } from '@/data/countries/entrySongs';
import { useEntrySongs } from '@/hooks/useEntrySongs';
import {
  Country,
  EventStage,
  StageVotingType,
  StatsTableType,
  VotingCountry,
} from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import {
  getNextStages,
  labelsOfNextStages,
  NextStage,
} from '@/state/scoreboard/nextStageLabels';
import type { StageVotes } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';

/**
 * Everything a stats element needs; computed by the stats modals from their
 * own state and handed through (not serialisable, like `provided` rows).
 */
export interface StatsSource {
  rankedCountries: (Country & { rank: number })[];
  /** The stage's result order (the board's, ties included). */
  compareTotal?: (a: Country, b: Country) => number;
  selectedStage: EventStage | undefined;
  selectedStageId: string | null;
  selectedVoteType: StageVotingType | 'Total';
  getCellPoints: (
    participantCode: string,
    voterCode: string,
  ) => string | number;
  getCellClassName: (points: number) => string;
  getPoints: (
    country: Country,
    type?: 'jury' | 'televote' | 'combined',
  ) => number;
  aggregateTotalsOnly?: boolean;
  table?: StatsTableType;
  /** Table columns; absent = ask the countries store for the stage's voters. */
  votingCountries?: VotingCountry[];
  /** The stage's ballots, for the pictures that read them (12 points, Votes). */
  votes?: Partial<StageVotes> | null;
  /** The stages around it: where a country that only votes here competes. */
  stages?: readonly EventStage[];
}

export interface ContestAccessProblem {
  contestName: string;
  /** 403 → `private`, 404 → `missing`, anything else → `error`. */
  reason: 'private' | 'missing' | 'error';
}

/** A country taking part in the contest (participants elements). */
export interface ParticipantCountry {
  code: string;
  name: string;
  flag?: string;
}

export interface ResolvedDesignData {
  /** Ranked rows for scoreboard elements. */
  countries: Country[];
  /**
   * Every country in the contest, whatever its stage: the Event Setup
   * line-up for `live`, the saved contest's stages, the manual or provided
   * rows. Unsorted.
   */
  participants?: ParticipantCountry[];
  /** The stage the rows come from is over (affects NQ display). */
  isVotingOver: boolean;
  /** Name of the stage the rows come from ("Grand Final"); '' when unknown. */
  stageName: string;
  /** Country codes in the stage's running order, when the source has one. */
  runningOrder?: string[];
  status: 'ready' | 'loading' | 'error';
  /** Stats handed in by a share modal; wins over `statsStage`. */
  stats?: StatsSource;
  /**
   * A live stage + its predefined votes, for stats elements to compute
   * their own tables (statsAccessors). Only the live source has it.
   */
  statsStage?: {
    stage: EventStage;
    votes?: Partial<StageVotes>;
    /** Voters per channel when the stage isn't in the stores (sample). */
    voters?: Record<'jury' | 'televote', VotingCountry[]>;
  };
  /** Stages of the bound contest (Data panel stage select). */
  contestStages?: ReturnType<typeof snapshotStages>;
  /**
   * The bound contest could not be opened; rows fell back to the live
   * scoreboard (handoff §9, "quiet fallback with a note").
   */
  inaccessible?: ContestAccessProblem;
  /** No contest is running: the live rows are the sample ones (sampleRows). */
  isSample?: boolean;
  /**
   * The artist and song the source shows for an entry
   * (docs/entry-songs.md): the open contest's for live and provided rows,
   * the saved contest's for `contest`; for manual rows what they carry.
   */
  songOf?: (code: string) => EntrySong | undefined;
  /**
   * Where each entry of a finished stage went ("QF1", "NQ"), by code; none
   * for a final, a stage still voting, and manual or provided rows.
   */
  nextStageLabels?: Record<string, string> | null;
  /** The same with the stages' own names, for headings. */
  nextStages?: Record<string, NextStage> | null;
}

const nextStagesOf = (next: Record<string, NextStage> | null) => ({
  nextStages: next,
  nextStageLabels: next && labelsOfNextStages(next),
});

const DesignDataContext = createContext<ResolvedDesignData>({
  countries: [],
  isVotingOver: false,
  stageName: '',
  status: 'ready',
});

export const useDesignData = (): ResolvedDesignData =>
  useContext(DesignDataContext);

/** The songs rows carry; undefined when none does. */
const songsOfRows = (
  rows: ManualRow[],
): ResolvedDesignData['songOf'] | undefined => {
  const songs = new Map(
    rows.flatMap(({ code, artist, song }) =>
      artist || song
        ? [
            [
              code,
              { ...(artist ? { artist } : {}), ...(song ? { song } : {}) },
            ] as const,
          ]
        : [],
    ),
  );

  return songs.size ? (code) => songs.get(code) : undefined;
};

const manualToCountries = (rows: ManualRow[]): Country[] =>
  rows.map((row) => ({
    name: row.name,
    code: row.code,
    flag: row.flag,
    juryPoints: row.juryPoints ?? 0,
    televotePoints: row.televotePoints ?? 0,
    points: row.points,
    lastReceivedPoints: null,
    isVotingFinished: true,
  }));

interface ProviderProps {
  binding: DataBinding;
  /** Rows for `provided` bindings (running order, podium…). */
  providedCountries?: Country[];
  /**
   * Their artists and songs, when they aren't the open contest's (a
   * season's entries, seasons spec §7); else the live ones.
   */
  providedSongs?: Record<string, EntrySong>;
  stats?: StatsSource;
  children: React.ReactNode;
}

const EMPTY: Country[] = [];

/**
 * Resolves a design's data binding. `live` reads the scoreboard store exactly
 * like the board does (same display filter and tiebreak sorter), so a results
 * image always matches what is on screen; a `stageId` on the binding picks
 * another stage of the running event. `contest` loads the saved contest's
 * snapshot (React Query) and ranks the chosen stage; when the contest can't
 * be opened the rows fall back to live and `inaccessible` says why. With
 * no contest running, live rows are the sample Grand Final (`isSample`) so
 * scoreboards and stats tables never preview empty.
 */
export const DesignDataProvider: React.FC<ProviderProps> = ({
  binding,
  providedCountries,
  providedSongs,
  stats,
  children,
}) => {
  const liveStageId = binding.source === 'live' ? binding.stageId : undefined;
  const liveStage = useScoreboardStore((s) => {
    const wanted = liveStageId
      ? s.eventStages.find((st) => st.id === liveStageId)
      : undefined;

    return (
      wanted ||
      s.eventStages.find((st) => st.id === s.viewedStageId) ||
      s.getCurrentStage()
    );
  });
  const liveVotes = useScoreboardStore((s) =>
    liveStage ? s.predefinedVotes[liveStage.id] : undefined,
  );
  const eventStages = useScoreboardStore((s) => s.eventStages);
  const liveNextStages = useMemo(
    () => getNextStages(eventStages, liveStage?.id, liveVotes),
    [eventStages, liveStage?.id, liveVotes],
  );
  const viewedCountries = useCountryDisplay();
  // A stage picked explicitly reads that stage's rows; otherwise the viewed
  // stage with the board's "all participants" merge.
  const pickedCountries =
    liveStageId && liveStage?.id === liveStageId
      ? liveStage.countries
      : viewedCountries;
  const sortedLive = useCountrySorter(
    pickedCountries ?? EMPTY,
    liveStageId && liveStage?.id === liveStageId ? liveStage : undefined,
  );

  // The contest's line-up (Event Setup), countries waiting for the draw
  // included: the "participating countries" of the live contest.
  const eventAssignments = useCountriesStore((s) => s.eventAssignments);
  const customCountries = useCountriesStore((s) => s.customCountries);
  const entryOverrides = useCountriesStore((s) => s.entryOverrides);
  const liveParticipants = useMemo<ParticipantCountry[]>(
    () =>
      useCountriesStore
        .getState()
        .getContestParticipants()
        .map(({ code, name, flag }) => ({
          code,
          name,
          ...(flag ? { flag } : {}),
        })),
    // The store's inputs to getContestParticipants.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [eventAssignments, customCountries, entryOverrides],
  );

  const contestId = binding.source === 'contest' ? binding.contestId : '';
  const snapshotQuery = useContestSnapshotQuery(contestId, !!contestId);
  const snapshot = snapshotQuery.data;

  // Songs: the open contest's, or the saved contest's own on top of its
  // base edition's while it is that edition's year.
  const liveSongOf = useEntrySongs();
  const contestYear = useContestByIdQuery(contestId, !!contestId).data?.year;
  const baseYear = snapshot?.setup.baseYear
    ? String(snapshot.setup.baseYear)
    : undefined;
  const editionSongs = useEditionSongsQuery(
    baseYear,
    snapshot ? resolveContestType(snapshot.setup) : 'esc',
    !!snapshot && contestYear !== undefined && String(contestYear) === baseYear,
  ).data;
  const contestSongOf = useMemo(
    () =>
      snapshot
        ? snapshotSongLookup(
            snapshot,
            contestYear !== undefined ? String(contestYear) : undefined,
            editionSongs,
          )
        : undefined,
    [snapshot, contestYear, editionSongs],
  );
  const snapshotError = snapshotQuery.error as {
    response?: { status?: number };
  } | null;

  const value = useMemo<ResolvedDesignData>(() => {
    const live: ResolvedDesignData = !liveStage
      ? {
          countries: SAMPLE_COUNTRIES,
          isVotingOver: true,
          stageName: SAMPLE_STAGE.name,
          runningOrder: SAMPLE_RUNNING_ORDER,
          status: 'ready',
          stats,
          statsStage: {
            stage: SAMPLE_STAGE,
            votes: SAMPLE_VOTES,
            voters: SAMPLE_VOTERS,
          },
          isSample: true,
          // None is over: who goes through is the sample's too.
          ...nextStagesOf(null),
          participants: liveParticipants,
          songOf: liveSongOf,
        }
      : {
          countries: sortedLive,
          participants: liveParticipants,
          isVotingOver: !!liveStage?.isOver,
          stageName: liveStage?.name ?? '',
          runningOrder: liveStage?.runningOrder?.length
            ? liveStage.runningOrder
            : liveStage?.countries.map((c) => c.code),
          status: 'ready',
          stats,
          statsStage: liveStage
            ? { stage: liveStage, votes: liveVotes }
            : undefined,
          songOf: liveSongOf,
          ...nextStagesOf(liveNextStages),
        };

    switch (binding.source) {
      case 'provided':
        return {
          countries: providedCountries ?? EMPTY,
          participants: providedCountries ?? EMPTY,
          isVotingOver: false,
          stageName: liveStage?.name ?? '',
          status: 'ready',
          stats,
          songOf: providedSongs
            ? (code: string) => providedSongs[code]
            : liveSongOf,
        };
      case 'manual':
        return {
          countries: [...manualToCountries(binding.rows)].sort(
            (a, b) => b.points - a.points,
          ),
          participants: binding.rows.map(({ code, name, flag }) => ({
            code,
            name,
            ...(flag ? { flag } : {}),
          })),
          isVotingOver: true,
          stageName: '',
          status: 'ready',
          stats,
          songOf: songsOfRows(binding.rows),
        };
      case 'contest': {
        const contestName = binding.contestName ?? '';

        if (snapshot) {
          const { countries, stage } = resolveSnapshotCountries(
            snapshot,
            binding.stageId,
          );

          const setupStage = snapshot.setup.stages.find(
            (s) => s.id === stage?.id,
          );

          return {
            countries,
            participants: resolveSnapshotParticipants(snapshot),
            isVotingOver: stage?.isOver ?? true,
            stageName: stage?.name ?? '',
            runningOrder: setupStage?.participants,
            status: 'ready',
            stats,
            contestStages: snapshotStages(snapshot),
            songOf: contestSongOf,
            ...nextStagesOf(
              stage ? resolveSnapshotNextStages(snapshot, stage.id) : null,
            ),
          };
        }
        if (snapshotQuery.isError) {
          const code = snapshotError?.response?.status;

          return {
            ...live,
            status: 'error',
            inaccessible: {
              contestName,
              reason:
                code === 403 || code === 401
                  ? 'private'
                  : code === 404
                  ? 'missing'
                  : 'error',
            },
          };
        }

        return {
          ...live,
          countries: EMPTY,
          participants: EMPTY,
          status: 'loading',
          stats,
          isSample: false,
        };
      }
      case 'live':
      default:
        return live;
    }
  }, [
    binding,
    providedCountries,
    providedSongs,
    stats,
    sortedLive,
    liveStage,
    liveVotes,
    liveNextStages,
    snapshot,
    snapshotQuery.isError,
    snapshotError,
    liveParticipants,
    liveSongOf,
    contestSongOf,
  ]);

  return (
    <DesignDataContext.Provider value={value}>
      {children}
    </DesignDataContext.Provider>
  );
};

/**
 * Scopes an element to its own data source (`ScoreboardElement.data`):
 * a nested provider resolves it exactly like a design binding. Without one
 * the element reads the design's data. Used by the renderer and by the
 * inspector, so row counts and stage pickers describe the element's rows.
 */
export const ElementDataScope: React.FC<{
  binding?: ElementDataBinding;
  children: React.ReactNode;
}> = ({ binding, children }) =>
  binding ? (
    <DesignDataProvider binding={binding}>{children}</DesignDataProvider>
  ) : (
    <>{children}</>
  );
