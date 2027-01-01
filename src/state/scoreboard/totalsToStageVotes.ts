import {
  PointsItem,
  StageVotingMode,
  VoterChannels,
  VotingCountry,
} from '../../models';

import type { ResolvedDiaspora } from './diasporaSettings';
import { RankChannel } from './rankToStageVotes';
import { ManualShareTotalsRow, StageVotes, Vote } from './types';
import { filterVotersByChannel } from './voterChannels';

/*
 * Totals-based voting predefinition (docs/voting-predefinition.md §3.3).
 *
 * The user types the total of some countries; everyone else's follows. We start
 * from complete ballots (the ones already there, or a random draw) and move
 * points inside them until the totals are the typed ones: a voter's 10 and 3
 * change places, or a value goes to a country the voter had left out. Each
 * move keeps every ballot valid, so there's nothing to repair afterwards, and
 * ballots change only as far as the numbers ask for.
 *
 * A channel's points are fixed (each voter gives the points system once), so
 * not every set of totals exists. What can't be reached comes back in
 * `totals`: the caller shows the real number next to the typed one.
 */

/** Which totals field a channel reads its numbers from. */
export type TargetField = 'jury' | 'televote' | 'combined';

export interface TargetChannelSpec {
  channel: RankChannel;
  field: TargetField;
  pointsSystem: PointsItem[];
}

/**
 * The channels typed totals set. A combined stage sets its combined ballots
 * directly, so it has no halves afterwards (ADR 0004).
 */
export const resolveTargetChannels = (
  votingMode: StageVotingMode,
  juryPointsSystem: PointsItem[],
  televotePointsSystem: PointsItem[],
): TargetChannelSpec[] => {
  const jury: TargetChannelSpec = {
    channel: 'jury',
    field: 'jury',
    pointsSystem: juryPointsSystem,
  };
  const televote: TargetChannelSpec = {
    channel: 'televote',
    field: 'televote',
    pointsSystem: televotePointsSystem,
  };

  switch (votingMode) {
    case StageVotingMode.COMBINED:
      return [
        {
          channel: 'combined',
          field: 'combined',
          pointsSystem: juryPointsSystem,
        },
      ];
    case StageVotingMode.JURY_ONLY:
      return [jury];
    case StageVotingMode.TELEVOTE_ONLY:
      return [televote];
    default:
      return [jury, televote];
  }
};

export interface ChannelBudget {
  /** Every point the channel gives out. */
  budget: number;
  /** The most one country can get: every other voter's top value. */
  maxFor: (countryCode: string) => number;
}

export const computeChannelBudget = (
  {
    channel,
    pointsSystem,
  }: Pick<TargetChannelSpec, 'channel' | 'pointsSystem'>,
  votingCountries: VotingCountry[],
  participantsCount: number,
  voterChannels?: VoterChannels,
): ChannelBudget => {
  // Not every voter votes in every channel (the Rest of the World has no jury).
  const voters = new Set(
    filterVotersByChannel(votingCountries, channel, voterChannels).map(
      (voter) => voter.code,
    ),
  );
  const values = pointsSystem
    .map((item) => item.value)
    .sort((a, b) => b - a)
    .slice(0, Math.max(0, participantsCount - 1));
  const top = values[0] ?? 0;

  return {
    budget: voters.size * values.reduce((sum, value) => sum + value, 0),
    maxFor: (code) => (voters.size - (voters.has(code) ? 1 : 0)) * top,
  };
};

/** A small seeded generator (mulberry32): the same seed gives the same votes. */
const seeded = (seed: number) => {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;

    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** `total` shared by `weights` in whole points, no share above its `caps`. */
const shareOut = (
  total: number,
  weights: number[],
  caps: number[],
): number[] => {
  const shares = weights.map(() => 0);
  let open = weights.map((_, i) => i);
  let left = Math.max(0, total);

  // Whoever reaches their cap leaves the rest to the others.
  while (open.length > 0 && left > 0) {
    const sum = open.reduce((acc, i) => acc + weights[i], 0);
    const shareOf = (i: number) =>
      sum > 0 ? (left * weights[i]) / sum : left / open.length;
    const full = open.filter((i) => shareOf(i) >= caps[i]);

    if (full.length === 0) {
      open.forEach((i) => {
        shares[i] = shareOf(i);
      });
      break;
    }
    full.forEach((i) => {
      shares[i] = caps[i];
      left -= caps[i];
    });
    open = open.filter((i) => !full.includes(i));
  }

  const whole = shares.map(Math.floor);
  const missing = Math.round(
    shares.reduce((sum, share) => sum + share, 0) -
      whole.reduce((sum, share) => sum + share, 0),
  );

  shares
    .map((share, i) => ({ i, part: share - whole[i] }))
    .sort((a, b) => b.part - a.part)
    .slice(0, missing)
    .forEach(({ i }) => {
      whole[i] += 1;
    });

  return whole;
};

/** A miss on a typed total counts this many times one on a total that follows. */
const PINNED_WEIGHT = 200;
/** Passes with a random improving move each: the change spreads over the voters. */
const SPREAD_PASSES = 12;
const MAX_PASSES = 160;

interface Slot {
  item: PointsItem;
  /** The recipient's index in `codes`. */
  to: number;
}

export interface FitChannelArgs {
  /** Complete ballots to start from, one for every voter of the channel. */
  ballots: Record<string, Vote[]>;
  pointsSystem: PointsItem[];
  /** The stage's countries. */
  codes: string[];
  /** Typed totals. */
  pinned: Record<string, number>;
  /** How the points left are shared by the others (default: their totals now). */
  weights?: Record<string, number>;
  /** One country may get several of a voter's points. */
  allowMultiple?: boolean;
  /**
   * How much a voter wants a country's points kept (friends above 0, rivals
   * below). Spreading the change goes easy on those; the totals still win.
   */
  closeness?: ((voter: string, code: string) => number) | null;
  seed?: number;
}

/** Moves points inside the ballots until the totals are the typed ones. */
export const fitChannelToTotals = ({
  ballots,
  pointsSystem,
  codes,
  pinned,
  weights,
  allowMultiple = false,
  closeness,
  seed = 1,
}: FitChannelArgs): Record<string, Vote[]> => {
  const random = seeded(seed);
  const indexOf = new Map(codes.map((code, i) => [code, i]));
  const items = new Map(pointsSystem.map((item) => [item.id, item]));
  const voters = Object.entries(ballots).map(([code, votes]) => ({
    code,
    self: indexOf.get(code) ?? -1,
    slots: votes.flatMap((vote): Slot[] => {
      const item = items.get(vote.pointsId);
      const to = indexOf.get(vote.countryCode);

      return item && to !== undefined ? [{ item, to }] : [];
    }),
  }));

  const now = codes.map(() => 0);
  let budget = 0;

  voters.forEach(({ slots }) =>
    slots.forEach(({ item, to }) => {
      now[to] += item.value;
      budget += item.value;
    }),
  );

  // --- What every country should end up with.
  const top = Math.max(0, ...pointsSystem.map((item) => item.value));
  const voterCodes = new Set(voters.map((voter) => voter.code));
  const caps = codes.map(
    (code) =>
      (voters.length - (voterCodes.has(code) ? 1 : 0)) *
      (allowMultiple ? budget : top),
  );
  const isPinned = codes.map((code) => pinned[code] !== undefined);
  const target = codes.map((code, i) =>
    isPinned[i] ? Math.min(caps[i], Math.max(0, Math.round(pinned[code]))) : 0,
  );
  const typedSum = target.reduce((sum, value) => sum + value, 0);
  const free = codes.map((_, i) => i).filter((i) => !isPinned[i]);

  if (free.length > 0) {
    shareOut(
      budget - typedSum,
      free.map((i) => Math.max(0, weights?.[codes[i]] ?? now[i])),
      free.map((i) => caps[i]),
    ).forEach((share, k) => {
      target[free[k]] = share;
    });
  } else if (typedSum !== budget) {
    // Every number is typed and they don't add up: the same mix, to scale.
    shareOut(budget, [...target], caps).forEach((share, i) => {
      target[i] = share;
    });
  }

  const weight = isPinned.map((pin) =>
    pin && free.length > 0 ? PINNED_WEIGHT : 1,
  );
  const error = codes.map((_, i) => now[i] - target[i]);

  const hasFollowers = free.length > 0 && free.length < codes.length;
  const isOff = (i: number) => error[i] !== 0 && (!hasFollowers || isPinned[i]);

  /** What moving `d` points from x to y does to the squared misses. */
  const gain = (x: number, y: number, d: number) =>
    weight[x] * d * (d - 2 * error[x]) + weight[y] * d * (d + 2 * error[y]);

  /**
   * One move in one ballot: a random improving one while spreading, else the
   * best; at the end also ones that only pass a miss on, until two meet.
   */
  const step = (voter: (typeof voters)[number], phase: number): boolean => {
    const { slots, self } = voter;
    /** 1, or less when it takes points from a friend or gives a rival some. */
    const likes = (x: number, y: number) =>
      closeness
        ? Math.min(
            1,
            Math.exp(
              closeness(voter.code, codes[y]) - closeness(voter.code, codes[x]),
            ),
          )
        : 1;
    let best = -1e-9;
    let picked: (() => void) | null = null;
    let seen = 0;
    let liking = 0;
    const consider = (x: number, y: number, d: number, apply: () => void) => {
      const delta = gain(x, y, d);

      if (phase === 0) {
        // Only for a typed total that's still off: the rest settles after.
        if (delta >= -1e-9 || !(isOff(x) || isOff(y))) return;

        const weigh = likes(x, y);

        seen += weigh;
        liking = Math.max(liking, weigh);
        if (random() * seen < weigh) picked = apply;
      } else if (delta * likes(x, y) < best) {
        best = delta * likes(x, y);
        liking = likes(x, y);
        picked = apply;
      } else if (phase === 2 && best === -1e-9 && Math.abs(delta) < 1e-9) {
        seen += 1;
        if (random() * seen < 1) picked = apply;
      }
    };
    const move = (x: number, y: number, d: number) => {
      error[x] -= d;
      error[y] += d;
    };
    const has = new Set(slots.map((slot) => slot.to));

    slots.forEach((a) => {
      if (error[a.to] === 0 && weight[a.to] > 1) return;
      // Changes places with a lower value…
      slots.forEach((b) => {
        const d = a.item.value - b.item.value;

        if (d <= 0 || a.to === b.to) return;
        consider(a.to, b.to, d, () => {
          move(a.to, b.to, d);
          [a.to, b.to] = [b.to, a.to];
        });
      });
      // …or goes to a country this voter had left out.
      for (let y = 0; y < codes.length; y += 1) {
        if (y === self || y === a.to || (!allowMultiple && has.has(y))) {
          continue;
        }
        const d = a.item.value;

        consider(a.to, y, d, () => {
          move(a.to, y, d);
          a.to = y;
        });
      }
    });

    // Only moves this voter dislikes: left to the others while they can.
    if (picked && phase < 2 && liking < 1 && random() >= liking) return false;

    (picked as (() => void) | null)?.();

    return picked !== null;
  };

  const isDone = () => error.every((miss) => miss === 0);

  // Changed voters are spread over the show, not the first ones of the list.
  const order = [...voters];
  const shuffle = () => {
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));

      [order[i], order[j]] = [order[j], order[i]];
    }
  };
  let phase = 0;

  for (let pass = 0; pass < MAX_PASSES && !isDone(); pass += 1) {
    if (phase === 0 && pass >= SPREAD_PASSES) phase = 1;
    shuffle();

    let moved = false;

    for (const voter of order) {
      if (isDone()) break;
      if (step(voter, phase)) moved = true;
    }
    if (!moved) {
      if (phase === 2) break;
      phase += 1;
    }
  }

  return Object.fromEntries(
    voters.map(({ code, slots }) => [
      code,
      slots.map(({ item, to }) => ({
        countryCode: codes[to],
        points: item.value,
        pointsId: item.id,
        showDouzePointsAnimation: !!item.showDouzePoints,
      })),
    ]),
  );
};

export interface FitVotesArgs {
  /** Typed totals per country (only the typed fields). */
  targets: Record<string, ManualShareTotalsRow>;
  /** Complete ballots for every channel of `channels`. */
  base: Partial<StageVotes>;
  channels: TargetChannelSpec[];
  codes: string[];
  /** How the others share the points left, when not as in `base`. */
  weights?: Record<string, ManualShareTotalsRow>;
  /** Several points per entry: the jury only. */
  allowMultipleInJury?: boolean;
  /** Friends and rivals (Settings → Relations); the typed totals still win. */
  diaspora?: ResolvedDiaspora | null;
  seed?: number;
}

/**
 * The channels' ballots with the typed totals. A channel nobody typed a number
 * for keeps its base ballots as they are.
 */
export const fitVotesToTotals = ({
  targets,
  base,
  channels,
  codes,
  weights,
  allowMultipleInJury = false,
  diaspora,
  seed = 1,
}: FitVotesArgs): Partial<Record<RankChannel, Record<string, Vote[]>>> => {
  const column = (
    rows: Record<string, ManualShareTotalsRow> | undefined,
    field: TargetField,
  ) => {
    const out: Record<string, number> = {};

    codes.forEach((code) => {
      const value = rows?.[code]?.[field];

      if (typeof value === 'number' && Number.isFinite(value)) {
        out[code] = value;
      }
    });

    return out;
  };

  return Object.fromEntries(
    channels.map(({ channel, field, pointsSystem }, i) => {
      const ballots = base[channel] ?? {};
      const pinned = column(targets, field);
      const shares = column(weights, field);
      const hasShares = Object.keys(shares).length > 0;

      return [
        channel,
        Object.keys(pinned).length === 0 && !hasShares
          ? ballots
          : fitChannelToTotals({
              ballots,
              pointsSystem,
              codes,
              pinned,
              weights: hasShares ? shares : undefined,
              allowMultiple: allowMultipleInJury && channel === 'jury',
              closeness:
                diaspora &&
                ((voter, code) =>
                  ((diaspora.affinity[voter]?.[code] ?? 0) / 100) *
                  diaspora.affinityK *
                  (channel === 'televote' ? 1 : diaspora.juryScale)),
              seed: seed + i,
            }),
      ];
    }),
  );
};
