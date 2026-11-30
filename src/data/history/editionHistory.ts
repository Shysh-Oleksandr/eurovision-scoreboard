import type { PointsItem, StageId, StageVotingMode } from '@/models';
import type { StageVotes, Vote } from '@/state/scoreboard/types';

/**
 * The real results of an official Eurovision edition
 * (`public/data/history/esc-<year>.json`, written by `yarn import:history`
 * from the EurovisionAPI dataset; docs/edition-history.md).
 */

/** Bump after `yarn import:history` changes the files. */
export const HISTORY_DATA_VERSION = '2026-11-30';

export const buildEditionHistoryUrl = (year: number | string) =>
  `/data/history/esc-${year}.json?v=${HISTORY_DATA_VERSION}`;

/** The Eurovision editions with a file: 2004–2026, without the cancelled 2020. */
export const HISTORY_YEARS: readonly number[] = Array.from(
  { length: 23 },
  (_, i) => 2004 + i,
).filter((year) => year !== 2020);

export const hasEditionHistory = (year: number | string) =>
  HISTORY_YEARS.includes(Number(year));

const loaded = new Map<number, Promise<EditionHistory>>();

/** An edition's file, fetched once per session. Rejects when it can't load. */
export const fetchEditionHistory = (year: number): Promise<EditionHistory> => {
  const cached = loaded.get(year);

  if (cached) return cached;

  const request = fetch(buildEditionHistoryUrl(year), {
    cache: 'force-cache',
  }).then((response) => {
    if (!response.ok) {
      throw new Error(`No real results for ${year} (${response.status})`);
    }

    return response.json() as Promise<EditionHistory>;
  });

  // A failure isn't kept: the next try fetches again.
  request.catch(() => loaded.delete(year));
  loaded.set(year, request);

  return request;
};

/** The StageVotes channels a round's ballots come in. */
export type HistoryChannel = 'jury' | 'televote' | 'combined';

/** One country's ballot: entry code → points, 12 first. */
export type HistoryBallot = Record<string, number>;

export type HistoryEntry = {
  code: string;
  /** The slot it sang in, from 1. Can skip a number (a disqualified entry). */
  running: number;
  /** The real place. Before 2008 tied entries share one. */
  place: number;
  /** All its points in the round. */
  points: number;
  /** Rounds with the jury and televote apart (2016 on, most of them). */
  jury?: number;
  televote?: number;
  /** Semi-finals only: it reached the final (or was disqualified before). */
  qualified?: boolean;
};

export type HistoryRound = {
  stage: StageId;
  /** The show's date, `YYYY-MM-DD`. */
  date: string;
  /** How it was decided, in the app's terms. */
  votingMode: StageVotingMode;
  /** Codes of entries disqualified after this round. */
  disqualified: string[];
  /** In running order. */
  entries: HistoryEntry[];
  /** The voting mode's channels: voter code → ballot. */
  ballots: Partial<Record<HistoryChannel, Record<string, HistoryBallot>>>;
};

export type EditionHistory = {
  series: 'esc';
  year: number;
  /** In show order: SF1, SF2, GF. */
  rounds: HistoryRound[];
};

/** The round's entries in running order, as a stage's `runningOrder`. */
export const historyRunningOrder = (round: HistoryRound) =>
  round.entries.map((entry) => entry.code);

/**
 * The round's ballots as the app's `StageVotes` (`predefinedVotes[stage.id]`)
 * in a points system. Each score takes the system's item of that value, so
 * the system needs every score the ballots use (12, 10, 8 … 1 for every
 * edition since 1975).
 */
export const historyStageVotes = (
  round: HistoryRound,
  pointsSystem: PointsItem[],
): Partial<StageVotes> => {
  const itemByValue = new Map(pointsSystem.map((item) => [item.value, item]));
  const votes: Partial<StageVotes> = {};

  (Object.keys(round.ballots) as HistoryChannel[]).forEach((channel) => {
    const byVoter: Record<string, Vote[]> = {};

    Object.entries(round.ballots[channel] ?? {}).forEach(([voter, ballot]) => {
      byVoter[voter] = Object.entries(ballot).map(([countryCode, points]) => {
        const item = itemByValue.get(points);

        if (!item) {
          throw new Error(
            `The points system has no ${points} (${voter}'s ${channel} ballot)`,
          );
        }

        return {
          countryCode,
          points,
          pointsId: item.id,
          showDouzePointsAnimation: item.showDouzePoints,
        };
      });
    });

    votes[channel] = byVoter;
  });

  return votes;
};
