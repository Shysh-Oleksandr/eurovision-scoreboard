import { EventStage, StageVotingMode } from '../../models';
import { createRng } from '../allocationDraw/rng';
import { isJurorCode } from '../jurors';

import { boardBallots } from './boardBallots';
import { hasHalves } from './combinedBallot';
import { MAX_JURY_SIZE, MIN_JURY_SIZE } from './jurySize';
import type { StageVotes, Vote } from './types';
import { getEffectiveVoterChannels, isVoterInChannel } from './voterChannels';

/*
 * Voting data (docs/voting-data.md): eurovision.tv's per-country table, worked
 * out from the saved ballots each time it's shown. The engine draws one jury
 * ranking per country (votesPredefinition.ts explains why); this module adds,
 * for display only:
 *
 *   - the rest of each full ranking (the places below the ballot's top), a
 *     Plackett-Luce draw leaning on the stage's points in that channel;
 *   - each juror's ranking, noisy copies of the jury's full ranking, combined
 *     the EBU's way and repaired until they give back the ballot exactly.
 *
 * Nothing here is saved. Every draw is seeded from the stage, the voter, the
 * channel and the ballot, so the same ballots always give the same tables.
 */

/** Part of every random key: bump it to retune (every table changes). */
export const VOTING_DATA_VERSION = 1;

/**
 * How much a juror agrees with the jury's ranking. A juror sorts the songs by
 * `-agreement × ln(1 + place in the jury's ranking) + Gumbel noise`, so jurors
 * agree near the top and much less below it, as real ones do. Tuned against
 * MIRoVision's real jurors, finals 2016-2022 (scripts/votingDataShape.ts):
 * Spearman between two jurors 0.55 (real 0.54), a juror's first place is the
 * jury's 12 in 47% (real 47%).
 */
export const JUROR_AGREEMENT = 1.5;

/**
 * How much the places below the ballot lean on the stage's points. Tuned on
 * the same real juries: their places 11+ follow the stage's jury points with
 * a Spearman of 0.31; this gives about the same. The televote uses it too
 * (no real televote rankings to tune on).
 */
export const TAIL_LEAN = 0.35;

export {
  clampJurySize,
  defaultJurySize,
  MAX_JURY_SIZE,
  MIN_JURY_SIZE,
} from './jurySize';

/**
 * The EBU's exponential weight per place since 2018. The constant isn't
 * published; this is the commonly quoted fit.
 */
export const placeWeight = (place: number) =>
  12 * Math.exp(-0.0994 * (place - 1));

// ---------------------------------------------------------------------------
// Ranked songs and full rankings
// ---------------------------------------------------------------------------

/**
 * The songs a ballot gives points to, best first: by the points each got on
 * it (several points to one entry are added up), ties to the higher single
 * award, then to the order on the ballot.
 */
export const rankedSongs = (
  ballot: readonly Vote[] | undefined,
  voterCode?: string,
): string[] => {
  const songs = new Map<
    string,
    { total: number; best: number; first: number }
  >();

  (ballot ?? []).forEach(({ countryCode, points }, index) => {
    if (!points || points <= 0 || countryCode === voterCode) return;
    const song = songs.get(countryCode);

    if (song) {
      song.total += points;
      song.best = Math.max(song.best, points);
    } else {
      songs.set(countryCode, { total: points, best: points, first: index });
    }
  });

  return [...songs.entries()]
    .sort(
      ([, a], [, b]) =>
        b.total - a.total || b.best - a.best || a.first - b.first,
    )
    .map(([code]) => code);
};

/** Each song's points on one ballot. */
const ballotPoints = (
  ballot: readonly Vote[] | undefined,
  voterCode: string,
) => {
  const points = new Map<string, number>();

  (ballot ?? []).forEach(({ countryCode, points: value }) => {
    if (!value || value <= 0 || countryCode === voterCode) return;
    points.set(countryCode, (points.get(countryCode) ?? 0) + value);
  });

  return points;
};

/** Each song's points from every ballot of a channel. */
export const channelPoints = (
  ballots: Record<string, Vote[]> | undefined,
): Map<string, number> => {
  const points = new Map<string, number>();

  Object.entries(ballots ?? {}).forEach(([voter, ballot]) => {
    ballotPoints(ballot, voter).forEach((value, code) =>
      points.set(code, (points.get(code) ?? 0) + value),
    );
  });

  return points;
};

const gumbel = (random: () => number) =>
  -Math.log(-Math.log(random() || 1e-12));

const randomKey = (
  stageId: string,
  voterCode: string,
  channel: string,
  part: string,
  ranked: readonly string[],
) =>
  `votingData:v${VOTING_DATA_VERSION}:${stageId}:${voterCode}:${channel}:${part}:${ranked.join(
    ',',
  )}`;

/**
 * The places below the ballot's top: every other candidate, in a seeded
 * Plackett-Luce order where songs with more of the channel's points tend to
 * sit higher.
 */
export const drawTail = ({
  candidates,
  ranked,
  points,
  key,
  lean = TAIL_LEAN,
}: {
  candidates: readonly string[];
  ranked: readonly string[];
  points: ReadonlyMap<string, number>;
  key: string;
  lean?: number;
}): string[] => {
  const random = createRng(key);
  const top = new Set(ranked);

  return candidates
    .filter((code) => !top.has(code))
    .map((code) => ({
      code,
      score: lean * Math.log(1 + (points.get(code) ?? 0)) + gumbel(random),
    }))
    .sort((a, b) => b.score - a.score)
    .map(({ code }) => code);
};

/** Puts a stored order first and appends whatever it misses, in tail order. */
const withStoredRest = (
  stored: readonly string[] | undefined,
  drawn: readonly string[],
) => {
  if (!stored?.length) return [...drawn];
  const allowed = new Set(drawn);
  const kept = stored.filter((code) => allowed.has(code));
  const seen = new Set(kept);

  return [...kept, ...drawn.filter((code) => !seen.has(code))];
};

// ---------------------------------------------------------------------------
// Jurors
// ---------------------------------------------------------------------------

export interface JuryDraw {
  /** Each juror's ranking, best first. */
  jurors: string[][];
  /** The jurors combined, best first. Its top equals the ballot. */
  combined: string[];
  /** Swaps the repair made (for the calibration script). */
  swaps: number;
  /** Redraws with a higher agreement, and whether every juror copied the ranking. */
  fallbacks: number;
  copied: boolean;
}

/** Combines jurors with the EBU weights; ties go to the better place in `order`. */
export const combineJurors = (
  jurors: readonly (readonly string[])[],
  order: readonly string[],
): string[] => {
  const position = new Map(order.map((code, index) => [code, index]));
  const score = new Map(order.map((code) => [code, 0]));

  jurors.forEach((juror) =>
    juror.forEach((code, index) =>
      score.set(code, (score.get(code) ?? 0) + placeWeight(index + 1)),
    ),
  );

  return [...order].sort(
    (a, b) =>
      (score.get(b) ?? 0) - (score.get(a) ?? 0) ||
      (position.get(a) ?? 0) - (position.get(b) ?? 0),
  );
};

const firstMismatch = (
  combined: readonly string[],
  target: readonly string[],
) => target.findIndex((code, index) => combined[index] !== code);

const tryJurors = (
  order: readonly string[],
  target: readonly string[],
  size: number,
  random: () => number,
  agreement: number,
  maxSwaps: number,
): { jurors: string[][]; combined: string[]; swaps: number } | null => {
  const position = new Map(order.map((code, index) => [code, index]));
  const jurors = Array.from({ length: size }, () =>
    order
      .map((code) => ({
        code,
        score:
          -agreement * Math.log(1 + (position.get(code) ?? 0)) + gumbel(random),
      }))
      .sort((a, b) => b.score - a.score)
      .map(({ code }) => code),
  );

  for (let swaps = 0; swaps <= maxSwaps; swaps += 1) {
    const combined = combineJurors(jurors, order);
    const place = firstMismatch(combined, target);

    if (place < 0) return { jurors, combined, swaps };
    if (swaps === maxSwaps) break;

    // Lift the song that belongs at `place` in one juror's ranking, past the
    // nearest song that isn't already settled above it.
    const song = target[place];
    const settled = new Set(target.slice(0, place));
    const nearestUnsettled = (juror: string[]) => {
      for (let index = juror.indexOf(song) - 1; index >= 0; index -= 1) {
        if (!settled.has(juror[index])) return index;
      }

      return -1;
    };
    const choices = jurors.filter((juror) => nearestUnsettled(juror) >= 0);

    // Can't happen (then `song` would already lead the unsettled songs), but
    // never loop on it.
    if (!choices.length) break;

    const juror = choices[Math.floor(random() * choices.length)];
    const from = juror.indexOf(song);
    const to = nearestUnsettled(juror);

    [juror[from], juror[to]] = [juror[to], juror[from]];
  }

  return null;
};

/**
 * Draws `size` jurors whose combined ranking starts with `target` (the jury
 * ballot's ranked songs), in order. `order` is the jury's full ranking: the
 * target, then the tail.
 */
export const drawJurors = ({
  order,
  target,
  size,
  key,
  agreement = JUROR_AGREEMENT,
  maxSwaps,
}: {
  order: readonly string[];
  target: readonly string[];
  size: number;
  key: string;
  agreement?: number;
  /** Default 20 × jurors × songs. */
  maxSwaps?: number;
}): JuryDraw => {
  const random = createRng(key);
  const cap = maxSwaps ?? 20 * size * order.length;
  let lambda = agreement;

  for (let fallbacks = 0; fallbacks <= 3; fallbacks += 1) {
    const draw = tryJurors(order, target, size, random, lambda, cap);

    if (draw) return { ...draw, fallbacks, copied: false };
    lambda *= 2;
  }

  // Every juror copies the jury's ranking: always consistent.
  return {
    jurors: Array.from({ length: size }, () => [...order]),
    combined: [...order],
    swaps: cap,
    fallbacks: 3,
    copied: true,
  };
};

// ---------------------------------------------------------------------------
// One voter's table
// ---------------------------------------------------------------------------

export type VotingDataChannel = 'jury' | 'televote' | 'combined';

/**
 * - `ok`: the channel's rankings are shown;
 * - `noRankings`: the channel has no real per-country ballots (a televote
 *   typed in as totals, Totals mode's best-fit ballots);
 * - `noBallot`: the voter should have a ballot here and has none;
 * - `notVoting`: the voter doesn't vote in this channel.
 */
export type VotingDataChannelState =
  | 'ok'
  | 'noRankings'
  | 'noBallot'
  | 'notVoting';

/**
 * Which columns the stage has:
 * - `split`: jurors, jury, televote (Jury and televote);
 * - `jury` / `televote`: one channel;
 * - `halves`: a combined stage with halves: jurors and the jury half, the
 *   televote half, the combined ballot's points;
 * - `combined`: a combined stage without halves: the ballot alone.
 */
export type VotingDataLayout =
  | 'split'
  | 'jury'
  | 'televote'
  | 'halves'
  | 'combined';

export interface VotingDataCell {
  /** Place in the channel's full ranking; null where it isn't shown (real shows). */
  rank: number | null;
  points: number;
}

export interface VotingDataRow {
  code: string;
  /** Each juror's place for this song (Juror A first), or null without jurors. */
  jurors: number[] | null;
  jury?: VotingDataCell;
  televote?: VotingDataCell;
  combined?: VotingDataCell;
}

export interface VoterVotingData {
  voterCode: string;
  layout: VotingDataLayout;
  /** The state of each channel the layout shows. */
  channels: Partial<Record<VotingDataChannel, VotingDataChannelState>>;
  /** How many juror columns (0 when there are none). */
  jurySize: number;
  /** One per song the voter could vote for, in running order. */
  rows: VotingDataRow[];
}

export interface VoterVotingDataArgs {
  stage: Pick<
    EventStage,
    'id' | 'votingMode' | 'countries' | 'runningOrder' | 'voterChannels'
  > &
    Partial<Pick<EventStage, 'withdrawals'>>;
  votes: Partial<StageVotes> | null | undefined;
  voterCode: string;
  jurySize: number;
  /** A replay of a real show: only ranks that earned points, no jurors. */
  realShow?: boolean;
  /** Each channel's stage points, if already counted (see the cache). */
  pointsOf?: (channel: VotingDataChannel) => ReadonlyMap<string, number>;
  /** Tuning (the calibration script). */
  agreement?: number;
  lean?: number;
}

/** The stage's entries in running order (the running order, then the rest). */
export const stageEntriesInOrder = (
  stage: Pick<EventStage, 'countries' | 'runningOrder'> &
    Partial<Pick<EventStage, 'withdrawals'>>,
): string[] => {
  const out = new Set(
    (stage.withdrawals ?? []).map((withdrawal) => withdrawal.code),
  );
  const entries = stage.countries
    .map((country) => country.code)
    .filter((code) => !out.has(code));
  const present = new Set(entries);
  const ordered = (stage.runningOrder ?? []).filter((code) =>
    present.has(code),
  );
  const seen = new Set(ordered);

  return [...ordered, ...entries.filter((code) => !seen.has(code))];
};

export const layoutFor = (
  votingMode: StageVotingMode,
  votes: Partial<StageVotes> | null | undefined,
): VotingDataLayout => {
  switch (votingMode) {
    case StageVotingMode.JURY_ONLY:
      return 'jury';
    case StageVotingMode.TELEVOTE_ONLY:
      return 'televote';
    case StageVotingMode.COMBINED:
      return hasHalves(votes, votingMode) ? 'halves' : 'combined';
    default:
      return 'split';
  }
};

const LAYOUT_CHANNELS: Record<VotingDataLayout, VotingDataChannel[]> = {
  split: ['jury', 'televote'],
  jury: ['jury'],
  televote: ['televote'],
  halves: ['jury', 'televote', 'combined'],
  combined: ['combined'],
};

/**
 * One voter's voting data on one stage: per song it could vote for, each
 * juror's place, and each channel's rank and points.
 */
export const buildVoterVotingData = ({
  stage,
  votes,
  voterCode,
  jurySize,
  realShow = false,
  pointsOf,
  agreement,
  lean,
}: VoterVotingDataArgs): VoterVotingData => {
  const layout = layoutFor(stage.votingMode, votes);
  const shown = LAYOUT_CHANNELS[layout];
  const candidates = stageEntriesInOrder(stage).filter(
    (code) => code !== voterCode,
  );
  const candidateSet = new Set(candidates);
  const voterChannels = getEffectiveVoterChannels(stage);
  const stagePoints =
    pointsOf ?? ((channel) => channelPoints(votes?.[channel]));

  const stateOf = (channel: VotingDataChannel): VotingDataChannelState => {
    const ballot = votes?.[channel]?.[voterCode];

    if (layout === 'halves') {
      // The halves made the combined ballot, so they are its rankings. A
      // voter with a combined ballot and one half voted with that half alone.
      if (rankedSongs(ballot, voterCode).length) return 'ok';
      if (channel === 'combined') return 'noBallot';

      return rankedSongs(votes?.combined?.[voterCode], voterCode).length
        ? 'notVoting'
        : 'noBallot';
    }

    const hasBallot = rankedSongs(ballot, voterCode).length > 0;

    // A ballot counts even from a voter the defaults leave out (the Rest of
    // the World's ballot on a stage set directly).
    if (!hasBallot && !isVoterInChannel(voterCode, channel, voterChannels)) {
      return 'notVoting';
    }
    if (!boardBallots(stage.countries, votes, channel)) return 'noRankings';

    return hasBallot ? 'ok' : 'noBallot';
  };

  const channels: Partial<Record<VotingDataChannel, VotingDataChannelState>> =
    {};

  shown.forEach((channel) => {
    channels[channel] = stateOf(channel);
  });

  /** A channel's full ranking (or only its ranked songs on a real show). */
  const rankingOf = (channel: VotingDataChannel) => {
    // Only songs still in the stage (a ballot can't rank a withdrawn one).
    const ranked = rankedSongs(votes?.[channel]?.[voterCode], voterCode).filter(
      (code) => candidateSet.has(code),
    );

    if (realShow) return { ranked, full: ranked };

    const drawn = drawTail({
      candidates,
      ranked,
      points: stagePoints(channel),
      key: randomKey(stage.id, voterCode, channel, 'tail', ranked),
      lean,
    });
    const stored =
      layout === 'halves' && channel !== 'combined'
        ? votes?.rankingRest?.[channel]?.[voterCode]
        : undefined;

    return { ranked, full: [...ranked, ...withStoredRest(stored, drawn)] };
  };

  const rankIn = (full: readonly string[], code: string) => {
    const index = full.indexOf(code);

    return index < 0 ? null : index + 1;
  };

  const cells = new Map<VotingDataChannel, (code: string) => VotingDataCell>();
  let jurorPlaces: ((code: string) => number[]) | null = null;
  let shownJurors = 0;

  for (const channel of shown) {
    if (channels[channel] !== 'ok') continue;

    const points = ballotPoints(votes?.[channel]?.[voterCode], voterCode);
    const { ranked, full } = rankingOf(channel);
    let order = full;

    // Country jurors belong to a country's jury (on a combined stage, its
    // jury half). A juror (docs/jurors.md) is one ballot: none inside it.
    if (
      channel === 'jury' &&
      !realShow &&
      jurySize > 0 &&
      !isJurorCode(voterCode)
    ) {
      const size = Math.max(
        MIN_JURY_SIZE,
        Math.min(MAX_JURY_SIZE, Math.round(jurySize)),
      );
      const draw = drawJurors({
        order: full,
        // With halves the whole jury ranking was added to the televote's, so
        // the jurors must give back every place, not only the ballot.
        target: layout === 'halves' ? full : ranked,
        size,
        key: randomKey(stage.id, voterCode, channel, `jurors:${size}`, ranked),
        agreement,
      });
      const places = draw.jurors.map(
        (juror) => new Map(juror.map((code, index) => [code, index + 1])),
      );

      order = draw.combined;
      shownJurors = size;
      jurorPlaces = (code) => places.map((place) => place.get(code) ?? 0);
    }

    cells.set(channel, (code) => ({
      rank: rankIn(order, code),
      points: points.get(code) ?? 0,
    }));
  }

  const rows: VotingDataRow[] = candidates.map((code) => {
    const row: VotingDataRow = {
      code,
      jurors: jurorPlaces ? jurorPlaces(code) : null,
    };

    shown.forEach((channel) => {
      const cell = cells.get(channel);

      if (cell) row[channel] = cell(code);
    });

    return row;
  });

  return { voterCode, layout, channels, jurySize: shownJurors, rows };
};

// ---------------------------------------------------------------------------
// Memoization for the tab
// ---------------------------------------------------------------------------

/**
 * A memo for the tab: each channel's stage points are counted once per
 * ballots object, and a voter's table once per stage, voter, jury size and
 * ballots object.
 */
export const createVotingDataCache = () => {
  const points = new WeakMap<object, Map<string, number>>();
  const tables = new WeakMap<object, Map<string, VoterVotingData>>();
  const EMPTY = {};

  return (args: VoterVotingDataArgs): VoterVotingData => {
    const votes = args.votes ?? EMPTY;
    const key = [
      args.stage.id,
      args.stage.votingMode,
      args.voterCode,
      args.jurySize,
      args.realShow ? 1 : 0,
      stageEntriesInOrder(args.stage).join(','),
    ].join('|');
    let byKey = tables.get(votes);

    if (!byKey) {
      byKey = new Map();
      tables.set(votes, byKey);
    }

    const cached = byKey.get(key);

    if (cached) return cached;

    const pointsOf = (channel: VotingDataChannel) => {
      const ballots = args.votes?.[channel];

      if (!ballots) return new Map<string, number>();
      let counted = points.get(ballots);

      if (!counted) {
        counted = channelPoints(ballots);
        points.set(ballots, counted);
      }

      return counted;
    };
    const table = buildVoterVotingData({ ...args, pointsOf });

    byKey.set(key, table);

    return table;
  };
};
