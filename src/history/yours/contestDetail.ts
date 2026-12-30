import {
  getCanonicalCountry,
  sanitizeEntryOverrides,
} from '@/data/countries/entryOverrides';
import {
  effectiveEntrySong,
  EntrySong,
  EntrySongs,
  sanitizeContestSongs,
} from '@/data/countries/entrySongs';
import { decodeSnapshotVotes } from '@/helpers/contestSnapshot';
import type { BaseCountry, Country } from '@/models';
import { cleanJurors, voterLookup } from '@/state/jurors';
import { boardBallots, BoardChannel } from '@/state/scoreboard/boardBallots';
import type { ContestSnapshot } from '@/types/contestSnapshot';
import type { MyContestResult } from '@/types/myResults';

/**
 * One of the fan's contests as its page shows it (docs/history.md §13). The
 * results come from the stored stats at once; the snapshot, loaded when the
 * page opens, adds what they don't hold: who sang what, the contest's own
 * names and flags, the running order, each ballot. Pure.
 */

const DEFAULT_VOTING_MODE = 'JURY_AND_TELEVOTE';

export type YoursResult = {
  code: string;
  /** Board order. */
  place: number;
  points: number;
  /** Only when the stage counted the two apart. */
  jury?: number;
  televote?: number;
};

/** What one voter gave: `[entry, points]`, an entry more than once if the contest lets it. */
export type YoursBallot = [code: string, points: number][];

export type YoursStage = {
  id: string;
  /** Unset for the final. */
  name?: string;
  isFinal: boolean;
  results: YoursResult[];
  /** Jury and televote columns. */
  isSplit: boolean;
};

export type YoursStageVotes = {
  /** The votes with ballots behind them, in the switch's order. */
  channels: BoardChannel[];
  ballots: Partial<Record<BoardChannel, Record<string, YoursBallot>>>;
  /** The points shown in the douze colours. */
  douze: number;
  /** Entries in the order they sang. */
  runningOrder: string[];
};

/** The final's id here: contests name theirs differently. */
export const FINAL = 'final';

/** The contest's stages from the stored results: the final, then the rest in show order. */
export const stagesOf = (contest: MyContestResult): YoursStage[] => {
  const isSplit =
    (contest.gfVotingMode ?? DEFAULT_VOTING_MODE) === DEFAULT_VOTING_MODE &&
    contest.gfResults.some((r) => r.jury !== undefined);
  const semis = (contest.semiResults ?? []).map(
    ({ stageId, name, results }): YoursStage => ({
      id: stageId,
      name,
      isFinal: false,
      results: results.map((r, i) => ({ ...r, place: i + 1 })),
      isSplit: false,
    }),
  );

  return [
    ...(contest.gfResults.length
      ? [
          {
            id: FINAL,
            isFinal: true,
            isSplit,
            results: contest.gfResults.map(
              ({ code, points, jury, televote }, i) => ({
                code,
                points,
                place: i + 1,
                ...(isSplit ? { jury, televote } : {}),
              }),
            ),
          },
        ]
      : []),
    ...semis,
  ];
};

export type YoursDetail = {
  /** Per stage id (`FINAL` for the final). */
  votes: Map<string, YoursStageVotes>;
  /** A stage's results with the channels the snapshot adds. */
  stages: YoursStage[];
  /** An entry under this contest's own name and flag. */
  entryOf: (code: string) => BaseCountry | undefined;
  /** A voter: an entry, any country, or a juror. */
  voterOf: (code: string) => { code: string; name: string; flag?: string };
  songOf: (code: string) => EntrySong | undefined;
};

type SimStage = {
  id: string;
  votingMode?: string;
};

const modeOf = (snapshot: ContestSnapshot, stageId: string) => {
  const own = (snapshot.simulation?.stages as SimStage[] | undefined)?.find(
    (s) => s.id === stageId,
  )?.votingMode;

  return (
    own ??
    snapshot.setup.stages.find((s) => s.id === stageId)?.votingMode ??
    DEFAULT_VOTING_MODE
  );
};

const CHANNELS: Record<string, BoardChannel[]> = {
  JURY_AND_TELEVOTE: ['jury', 'televote'],
  JURY_ONLY: ['jury'],
  TELEVOTE_ONLY: ['televote'],
  COMBINED: ['combined'],
};

export const buildDetail = (
  contest: MyContestResult,
  snapshot: ContestSnapshot,
  /** The songs of the edition it was built from. */
  editionSongs: EntrySongs,
): YoursDetail => {
  const overrides = sanitizeEntryOverrides(snapshot.setup.entryOverrides);
  const custom = new Map(
    (snapshot.customEntriesUsed ?? []).map((entry) => [entry.code, entry]),
  );
  const entryOf = (code: string): BaseCountry | undefined => {
    const own = custom.get(code);

    if (own) {
      return { code, name: own.name, ...(own.flag ? { flag: own.flag } : {}) };
    }
    const canonical = getCanonicalCountry(code);
    const override = overrides[code];

    if (!canonical) return undefined;

    return {
      code,
      name: override?.name ?? canonical.name,
      ...(override?.flag ? { flag: override.flag } : {}),
    };
  };
  const jurors = voterLookup([], cleanJurors(snapshot.setup.jurors));
  const contestSongs = sanitizeContestSongs(snapshot.setup.entrySongs);
  const lineup = {
    year: String(snapshot.setup.baseYear ?? ''),
    songs: editionSongs,
  };
  const states = snapshot.simulation?.countriesStateByStage ?? {};
  const decoded = decodeSnapshotVotes(snapshot);
  const stored = stagesOf(contest);
  const semiIds = new Set((contest.semiResults ?? []).map((s) => s.stageId));
  const finalists = new Set(contest.gfResults.map((r) => r.code));
  // The final is the stage left over that has exactly the finalists.
  const finalId = Object.keys(states).find(
    (id) =>
      !semiIds.has(id) &&
      states[id].length === finalists.size &&
      states[id].every((item) => finalists.has(item.code)),
  );
  const votes = new Map<string, YoursStageVotes>();

  const stages = stored.map((stage): YoursStage => {
    const id = stage.isFinal ? finalId : stage.id;
    const state = id === undefined ? undefined : states[id];

    if (id === undefined || !state) return stage;

    const mode = modeOf(snapshot, id);
    const board = state.map((item) => {
      const juryPoints = item.juryPoints ?? 0;
      const televotePoints = item.televotePoints ?? 0;

      return {
        code: item.code,
        name: item.code,
        juryPoints,
        televotePoints,
        points: juryPoints + televotePoints,
        lastReceivedPoints: null,
      } as Country;
    });
    const ballots: YoursStageVotes['ballots'] = {};
    const marks: number[] = [];

    // Only ballots that add up to the board: a televote typed in by hand
    // has none behind it.
    (CHANNELS[mode] ?? CHANNELS.JURY_AND_TELEVOTE).forEach((channel) => {
      const given = boardBallots(board, decoded[id], channel);

      if (!given) return;
      ballots[channel] = Object.fromEntries(
        Object.entries(given).map(([voter, list]) => [
          voter,
          (list ?? []).flatMap((vote): YoursBallot => {
            if (vote.points <= 0 || vote.countryCode === voter) return [];
            if (vote.showDouzePointsAnimation) marks.push(vote.points);

            return [[vote.countryCode, vote.points]];
          }),
        ]),
      );
    });
    votes.set(stage.id, {
      channels: (['combined', 'jury', 'televote'] as const).filter(
        (channel) => ballots[channel],
      ),
      ballots,
      douze: marks.reduce((max, points) => Math.max(max, points), 0) || 12,
      runningOrder: state.map((item) => item.code),
    });

    if (stage.isFinal || mode !== DEFAULT_VOTING_MODE) return stage;
    const byCode = new Map(board.map((c) => [c.code, c]));

    return {
      ...stage,
      isSplit: true,
      results: stage.results.map((r) => ({
        ...r,
        jury: byCode.get(r.code)?.juryPoints,
        televote: byCode.get(r.code)?.televotePoints,
      })),
    };
  });

  return {
    votes,
    stages,
    entryOf,
    voterOf: (code) =>
      entryOf(code) ?? { code, name: code, ...jurors.get(code) },
    songOf: (code) =>
      effectiveEntrySong(
        lineup,
        contestSongs,
        contest.year === undefined ? undefined : String(contest.year),
        code,
      ),
  };
};

/** Who gave an entry which points, most first. */
export const pointsReceived = (
  ballots: Record<string, YoursBallot>,
  code: string,
  nameOf: (voter: string) => string,
): { points: number; voters: string[] }[] => {
  const groups = new Map<number, string[]>();

  Object.entries(ballots).forEach(([voter, ballot]) =>
    ballot.forEach(([entry, points]) => {
      if (entry === code)
        groups.set(points, [...(groups.get(points) ?? []), voter]);
    }),
  );

  return [...groups.entries()]
    .sort(([a], [b]) => b - a)
    .map(([points, voters]) => ({
      points,
      voters: voters.sort((a, b) => nameOf(a).localeCompare(nameOf(b))),
    }));
};
