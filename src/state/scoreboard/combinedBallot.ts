import {
  CombineBy,
  EventStage,
  PointsItem,
  StageVotingMode,
  VoterChannels,
} from '../../models';

import { StageVotes, Vote } from './types';
import { isVoterInChannel } from './voterChannels';

/*
 * Combined voting (docs/combined-voting.md, ADR 0004).
 *
 * On a combined stage each country gives one ballot, made from its two
 * halves: its jury result and its televote result. The halves decide the
 * ballot: `combined` is always worked out from `jury` / `televote` here,
 * never drawn on its own. Each half keeps, next to its 12–1 ballot, the order
 * of the candidates it gave no points to (`rankingRest`), because ranks added
 * counts every place.
 *
 * A stage's votes are in one of two states: from halves (`fromHalves: true`)
 * or made directly (Totals, Rank, presets, a Combined spreadsheet section, a
 * hand pick on the board, "Set by hand", real-show replays), which have no
 * halves at all.
 */

export type { CombineBy };

/** How a stage without `combineBy` combines: ranks added, as before the setting. */
export const DEFAULT_COMBINE_BY: CombineBy = 'ranks';

/** How a stage joins its halves. */
export const stageCombineBy = (
  stage: Pick<EventStage, 'combineBy'> | null | undefined,
): CombineBy => stage?.combineBy ?? DEFAULT_COMBINE_BY;

export type HalfChannel = 'jury' | 'televote';

export const HALF_CHANNELS: readonly HalfChannel[] = ['jury', 'televote'];

/** One half of a voter: its ballot and the candidates it gave no points to, best first. */
export type Half = {
  ballot: readonly Vote[];
  rest?: readonly string[];
};

const byPointsDesc = (a: Vote, b: Vote) =>
  b.points - a.points || a.pointsId - b.pointsId;

export const sortedPointsDesc = (
  pointsSystem: readonly PointsItem[],
): PointsItem[] => [...pointsSystem].sort((a, b) => b.value - a.value);

const toVote = (countryCode: string, item: PointsItem): Vote => ({
  countryCode,
  points: item.value,
  pointsId: item.id,
  showDouzePointsAnimation: !!item.showDouzePoints,
});

/** The points system given down a ranking: the top value to the first, and so on. */
export const awardRanking = (
  ranking: readonly string[],
  pointsSystem: readonly PointsItem[],
): Vote[] =>
  sortedPointsDesc(pointsSystem)
    .slice(0, ranking.length)
    .map((item, index) => toVote(ranking[index], item));

/**
 * A half's full ranking of `candidates`: its ballot by points, then its rest,
 * then any candidate neither mentions (in `candidates` order). Codes that
 * aren't candidates are left out.
 */
export const fullRanking = (
  half: Half,
  candidates: readonly string[],
): string[] => {
  const allowed = new Set(candidates);
  const seen = new Set<string>();
  const ranking: string[] = [];
  const push = (code: string) => {
    if (!allowed.has(code) || seen.has(code)) return;
    seen.add(code);
    ranking.push(code);
  };

  [...half.ballot].sort(byPointsDesc).forEach((vote) => push(vote.countryCode));
  half.rest?.forEach(push);
  candidates.forEach(push);

  return ranking;
};

const positions = (ranking: readonly string[]): Map<string, number> =>
  new Map(ranking.map((code, index) => [code, index]));

const pointsByCode = (ballot: readonly Vote[]): Map<string, number> => {
  const points = new Map<string, number>();

  ballot.forEach((vote) =>
    points.set(
      vote.countryCode,
      (points.get(vote.countryCode) ?? 0) + vote.points,
    ),
  );

  return points;
};

type CombineArgs = {
  combineBy: CombineBy;
  jury?: Half;
  televote?: Half;
  /** The stage's entries minus the voter. */
  candidates: readonly string[];
};

/**
 * Every candidate in the order the two halves put them, best first.
 *
 * - Ranks added: jury rank + televote rank, lowest first.
 * - Points added: jury points + televote points, highest first.
 *
 * Ties go to the better televote rank, then the better jury rank. A voter
 * with one half only is ranked by that half.
 */
export const combinedRanking = ({
  combineBy,
  jury,
  televote,
  candidates,
}: CombineArgs): string[] => {
  if (!jury && !televote) return [];
  if (!jury || !televote) return fullRanking((jury ?? televote)!, candidates);

  const juryRanking = fullRanking(jury, candidates);
  const televoteRanking = fullRanking(televote, candidates);
  const juryPos = positions(juryRanking);
  const televotePos = positions(televoteRanking);
  const tiebreak = (a: string, b: string) =>
    televotePos.get(a)! - televotePos.get(b)! ||
    juryPos.get(a)! - juryPos.get(b)!;

  if (combineBy === 'points') {
    const juryPoints = pointsByCode(jury.ballot);
    const televotePoints = pointsByCode(televote.ballot);
    const sum = (code: string) =>
      (juryPoints.get(code) ?? 0) + (televotePoints.get(code) ?? 0);

    return [...juryRanking].sort((a, b) => sum(b) - sum(a) || tiebreak(a, b));
  }

  const sum = (code: string) => juryPos.get(code)! + televotePos.get(code)!;

  return [...juryRanking].sort((a, b) => sum(a) - sum(b) || tiebreak(a, b));
};

/** A voter's combined ballot: the points system given down `combinedRanking`. */
export const combineBallot = (
  args: CombineArgs & { pointsSystem: readonly PointsItem[] },
): Vote[] => awardRanking(combinedRanking(args), args.pointsSystem);

/**
 * A half's rest after its ballot became `ballot`: the old full ranking
 * without the songs the ballot now gives points to, so a song pushed out of
 * the top keeps its old place. `undefined` when the half had no rest (it is
 * drawn later).
 */
export const restAfterEdit = (
  previous: Half | undefined,
  ballot: readonly Vote[],
  candidates: readonly string[],
): string[] | undefined => {
  if (!previous?.rest) return undefined;

  const given = new Set(ballot.map((vote) => vote.countryCode));

  return fullRanking(previous, candidates).filter((code) => !given.has(code));
};

/** Whether `voterCode` gives a combined ballot with this half. */
export const isVoterInHalf = (
  voterCode: string,
  half: HalfChannel,
  voterChannels?: VoterChannels,
): boolean =>
  isVoterInChannel(voterCode, 'combined', voterChannels) &&
  isVoterInChannel(voterCode, half, voterChannels);

/** The halves `voterCode` votes with on a combined stage (none if it doesn't vote). */
export const halvesOf = (
  voterCode: string,
  voterChannels?: VoterChannels,
): HalfChannel[] =>
  HALF_CHANNELS.filter((half) => isVoterInHalf(voterCode, half, voterChannels));

/** A combined stage whose `combined` ballots come from its halves. */
export const hasHalves = (
  votes: Partial<StageVotes> | null | undefined,
  votingMode: StageVotingMode | undefined,
): boolean =>
  votingMode === StageVotingMode.COMBINED && votes?.fromHalves === true;

/**
 * Combined ballots made directly: some `combined` ballot, no halves. An empty
 * stage is not direct: it starts from halves.
 */
export const isDirectCombined = (
  votes: Partial<StageVotes> | null | undefined,
): boolean =>
  votes?.fromHalves !== true &&
  Object.values(votes?.combined ?? {}).some((ballot) => ballot.length > 0);

/** The votes without halves (kept: `combined` and anything else). */
export const withoutHalves = (
  votes: Partial<StageVotes> | null | undefined,
): Partial<StageVotes> => {
  const next = { ...(votes ?? {}) };

  delete next.jury;
  delete next.televote;
  delete next.rankingRest;
  delete next.fromHalves;

  return next;
};

/**
 * What the app keeps of a stage's votes: on a combined stage whose halves
 * aren't marked as real (saved before ADR 0004), the halves are dropped.
 */
export const normalizeCombinedVotes = (
  votes: Partial<StageVotes> | null | undefined,
  votingMode: StageVotingMode | undefined,
): Partial<StageVotes> | null | undefined => {
  if (!votes || votingMode !== StageVotingMode.COMBINED) return votes;
  if (votes.fromHalves === true) return votes;
  if (!votes.jury && !votes.televote && !votes.rankingRest) return votes;

  return withoutHalves(votes);
};

/** Each points id of the system exactly once. */
export const isCompleteBallot = (
  ballot: readonly Vote[] | undefined,
  pointsSystem: readonly PointsItem[],
): boolean => {
  if (!ballot) return false;

  const ids = ballot.map((vote) => vote.pointsId);

  return (
    ids.length === pointsSystem.length &&
    new Set(ids).size === ids.length &&
    pointsSystem.every((item) => ids.includes(item.id))
  );
};

/** Draws the order of the candidates a half gave no points to, best first. */
export type RestDrawer = (
  voterCode: string,
  half: HalfChannel,
  unpointed: string[],
) => string[];

export type DeriveCombinedArgs = {
  votes: Partial<StageVotes> | null | undefined;
  stageCodes: readonly string[];
  votingCountries: readonly { code: string }[];
  voterChannels?: VoterChannels;
  combineBy?: CombineBy;
  /** The combined ballot's points (the stage's main system). */
  pointsSystem: readonly PointsItem[];
  /** Each half's points, to tell a complete half. */
  halfPointsSystem: (half: HalfChannel) => readonly PointsItem[];
  /** Draws a missing rest; without it, the rest follows the stage order. */
  drawRest?: RestDrawer;
  /** Only these voters (default: every voter). */
  voterCodes?: readonly string[];
};

/**
 * Works out every combined ballot from the halves, and marks the votes as
 * coming from halves. A voter with a half missing or incomplete gets no
 * combined ballot yet. A half's missing rest is drawn (and kept); a rest that
 * no longer matches its ballot is brought in line.
 */
export const deriveCombined = ({
  votes,
  stageCodes,
  votingCountries,
  voterChannels,
  combineBy = DEFAULT_COMBINE_BY,
  pointsSystem,
  halfPointsSystem,
  drawRest,
  voterCodes,
}: DeriveCombinedArgs): Partial<StageVotes> => {
  const only = voterCodes ? new Set(voterCodes) : null;
  const combined: Record<string, Vote[]> = { ...(votes?.combined ?? {}) };
  const rankingRest: NonNullable<StageVotes['rankingRest']> = {
    jury: { ...(votes?.rankingRest?.jury ?? {}) },
    televote: { ...(votes?.rankingRest?.televote ?? {}) },
  };

  votingCountries.forEach(({ code }) => {
    if (only && !only.has(code)) return;

    const halves = halvesOf(code, voterChannels);

    if (halves.length === 0) {
      delete combined[code];

      return;
    }

    const candidates = stageCodes.filter((entry) => entry !== code);
    const complete = halves.every((half) =>
      isCompleteBallot(votes?.[half]?.[code], halfPointsSystem(half)),
    );

    if (!complete) {
      delete combined[code];

      return;
    }

    const given: Partial<Record<HalfChannel, Half>> = {};

    halves.forEach((half) => {
      const ballot = votes?.[half]?.[code] ?? [];
      const inBallot = new Set(ballot.map((vote) => vote.countryCode));
      const stored = rankingRest[half]?.[code];
      const rest = stored
        ? fullRanking({ ballot: [], rest: stored }, candidates).filter(
            (entry) => !inBallot.has(entry),
          )
        : (() => {
            const unpointed = candidates.filter(
              (entry) => !inBallot.has(entry),
            );

            return drawRest ? drawRest(code, half, unpointed) : unpointed;
          })();

      rankingRest[half]![code] = rest;
      given[half] = { ballot, rest };
    });

    combined[code] = combineBallot({
      combineBy,
      jury: given.jury,
      televote: given.televote,
      candidates,
      pointsSystem,
    });
  });

  return {
    ...(votes ?? {}),
    combined,
    rankingRest,
    fromHalves: true,
  };
};
