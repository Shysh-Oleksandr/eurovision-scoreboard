/**
 * Predefined votes as they're saved in localStorage (`scoreboard-storage`'s
 * `predefinedVotesV2`): each vote a tuple instead of an object. A contest of
 * 130–209 voters with a points system that ranks everyone saved 5–12 MB of
 * `{"countryCode":…,"points":…,"pointsId":…,"showDouzePointsAnimation":…}`,
 * over the browser's quota (about 5 MB on iPhones), so the show wasn't saved
 * at all and a reload lost it (ticket 05). Tuples are about six times smaller.
 * The store's own shape doesn't change: votes are encoded on the way out and
 * decoded on the way in.
 *
 * Saved under a new key so a bundle from before this change (a rolled-back
 * live update, an old tab) never reads tuples as votes: it finds no
 * `predefinedVotes` and starts without them, and the new code still reads its
 * `predefinedVotes` if that's all there is.
 */

import type { StageVotes, Vote } from './types';

/** `[countryCode, points, pointsId]`, with a 4th `1` for a douze. */
export type CompactVote =
  | [string, number, number]
  | [string, number, number, 1];

type Channel = 'jury' | 'televote' | 'combined';

const CHANNELS: Channel[] = ['jury', 'televote', 'combined'];

export type CompactStageVotes = Omit<Partial<StageVotes>, Channel> &
  Partial<Record<Channel, Record<string, CompactVote[]>>>;

export type PredefinedVotes = Record<string, Partial<StageVotes>>;

const encodeVote = (vote: Vote): CompactVote =>
  vote.showDouzePointsAnimation
    ? [vote.countryCode, vote.points, vote.pointsId, 1]
    : [vote.countryCode, vote.points, vote.pointsId];

const decodeVote = (stored: unknown): Vote | null => {
  if (Array.isArray(stored)) {
    const [countryCode, points, pointsId, douze] = stored;

    if (
      typeof countryCode !== 'string' ||
      typeof points !== 'number' ||
      typeof pointsId !== 'number'
    ) {
      return null;
    }

    return {
      countryCode,
      points,
      pointsId,
      showDouzePointsAnimation: douze === 1,
    };
  }

  // A vote saved before this format, as it was.
  if (
    stored &&
    typeof stored === 'object' &&
    typeof (stored as Vote).countryCode === 'string'
  ) {
    return stored as Vote;
  }

  return null;
};

const mapChannel = <From, To>(
  channel: Record<string, From[]> | undefined,
  map: (votes: From[]) => To[],
): Record<string, To[]> | undefined => {
  if (!channel || typeof channel !== 'object') return undefined;

  const out: Record<string, To[]> = {};

  for (const [voter, votes] of Object.entries(channel)) {
    if (Array.isArray(votes)) out[voter] = map(votes);
  }

  return out;
};

/**
 * Encoded at every save, without a cache: a cache keyed by the stage object
 * would miss a vote changed in place. It's cheap next to the JSON.stringify
 * that follows, which the tuples make several times smaller.
 */
const encodeStage = (stage: Partial<StageVotes>): CompactStageVotes => {
  const out: CompactStageVotes = { ...stage } as CompactStageVotes;

  for (const channel of CHANNELS) {
    const votes = mapChannel(stage[channel], (list) => list.map(encodeVote));

    if (votes) out[channel] = votes;
  }

  return out;
};

export function encodePredefinedVotes(
  votes: PredefinedVotes,
): Record<string, CompactStageVotes> {
  const out: Record<string, CompactStageVotes> = {};

  for (const [stageId, stage] of Object.entries(votes ?? {})) {
    if (stage && typeof stage === 'object') out[stageId] = encodeStage(stage);
  }

  return out;
}

/** Reads either format; a vote that can't be read is dropped. */
export function decodePredefinedVotes(stored: unknown): PredefinedVotes {
  if (!stored || typeof stored !== 'object') return {};

  const out: PredefinedVotes = {};

  for (const [stageId, stage] of Object.entries(
    stored as Record<string, CompactStageVotes>,
  )) {
    if (!stage || typeof stage !== 'object') continue;

    const decoded = { ...stage } as Partial<StageVotes>;

    for (const channel of CHANNELS) {
      const votes = mapChannel<unknown, Vote>(
        stage[channel] as Record<string, unknown[]> | undefined,
        (list) =>
          list.map(decodeVote).filter((vote): vote is Vote => vote !== null),
      );

      if (votes) decoded[channel] = votes;
    }
    out[stageId] = decoded;
  }

  return out;
}

/**
 * The persisted state with `predefinedVotesV2` turned back into the store's
 * `predefinedVotes` (`scoreboardStore`'s `merge`). State saved before the new
 * key keeps its `predefinedVotes` as it was.
 */
export function restorePredefinedVotes<T>(persisted: T): T {
  if (!persisted || typeof persisted !== 'object') return persisted;

  const { predefinedVotesV2, ...rest } = persisted as Record<string, unknown>;

  if (predefinedVotesV2 === undefined) return persisted;

  return {
    ...rest,
    predefinedVotes: decodePredefinedVotes(predefinedVotesV2),
  } as T;
}
