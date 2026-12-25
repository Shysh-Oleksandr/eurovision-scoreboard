import {
  BaseCountry,
  Country,
  StageVotingMode,
  VoterChannels,
  VotingCountry,
} from '../../models';
import { CountryOdds } from '../countriesStore';
import { PointsItem } from '../generalStore';

import {
  awardRanking,
  combineBallot,
  CombineBy,
  combinedRanking,
  DEFAULT_COMBINE_BY,
  deriveCombined,
  Half,
  HALF_CHANNELS,
  HalfChannel,
  halvesOf,
  isCompleteBallot,
  isDirectCombined,
  isVoterInHalf,
  RestDrawer,
} from './combinedBallot';
import { ResolvedDiaspora } from './diaspora';
import { StageVotes, Vote } from './types';
import { isVoterInChannel } from './voterChannels';

/*
 * Random-vote ("predefinition") engine.
 *
 * MODEL — a Plackett-Luce (Gumbel-max) ranking sampler, calibrated against 22
 * years of real Eurovision finals (see scripts/analyzeHistoricalShape.ts and
 * scripts/plSampler.ts). Each candidate i has a latent quality:
 *
 *     theta_i = beta * ln(odds_i)  +  luckMag * N_i
 *
 *   - beta (from `pointsSpread`)  -> how strongly odds separate candidates; sets
 *     the GAPS between winners and losers. weight_i = odds_i^beta.
 *   - N_i ~ Normal(0,1), drawn ONCE per contest and shared across every voter
 *     (from `randomnessLevel`) -> which songs over/under-perform THIS run. Keeps
 *     a country's "luck" consistent across all voters (as the old engine did),
 *     while making the outcome track the odds less as randomness rises.
 *
 * A voter's ranking = sort candidates by  theta_i + Gumbel(0,1)  descending
 * (theta + Gumbel argsort <=> a Plackett-Luce draw from weights e^theta). The
 * top entries receive the points system's values (12,10,8...).
 *
 * Jury and televote are each a SINGLE draw (within-country juror averaging
 * over-sharpens — it makes juries agree too much and manufactures nul-points
 * that real juries never hand out). They differ IN KIND via a steeper televote
 * beta, reproducing televote's spikier, more concentrated boards.
 */

const clamp01 = (value: number, max = 100): number =>
  Math.max(0, Math.min(value, max)) / max;

type EngineParams = {
  betaJury: number;
  betaTele: number;
  luckMag: number;
};

// Knob mapping, tuned so that at the defaults (randomness=50, spread=50) the
// simulated jury/televote Gini, zero-counts and decay curve match the historical
// envelope. See scripts/tunePlackettLuce.ts for the sweep this came from.
const deriveEngineParams = (
  randomnessLevel: number,
  pointsSpread: number,
): EngineParams => {
  const s = clamp01(pointsSpread);
  const r = clamp01(randomnessLevel);

  return {
    betaJury: 0.8 + s * 3.0, // 0.8 (flat) .. 2.3 (default) .. 3.8 (blowout)
    betaTele: 1.0 + s * 3.2, // 1.0 .. 2.6 (default) .. 4.2 (steeper than jury)
    // Convex so low/mid randomness stays odds-faithful while 100 turns genuinely
    // chaotic. Anchors (see scripts/tuneRandomness.ts): r=0 -> 0 (favourite wins
    // ~100%); r=0.5 -> 0.58 (favourite ~80%, a modest bump); r=1 -> 2.5
    // (favourite ~22% — beatable but still the best single bet).
    luckMag: 2.6 * r ** 2.0,
  };
};

// Gumbel(0,1) sample: -ln(-ln U). Adding it to a score and taking the argmax is
// exactly one draw from softmax(score) (the Gumbel-max trick).
const sampleGumbel = (): number => -Math.log(-Math.log(Math.random() || 1e-12));

// Standard normal via Box-Muller, for the shared per-contest luck shock.
const sampleNormal = (): number => {
  const u1 = Math.random() || 1e-12;
  const u2 = Math.random();

  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
};

type ThetaByCode = Record<string, number>;

// Build the quality vector for one channel: beta * ln(odds) + a per-contest luck
// shock. Called once per channel, so each candidate's shock is fixed for the
// whole contest and shared by every voter.
const buildTheta = (
  stageCountries: (Country | BaseCountry)[],
  countryOdds: CountryOdds,
  oddsType: 'juryOdds' | 'televoteOdds',
  beta: number,
  luckMag: number,
): ThetaByCode => {
  const theta: ThetaByCode = {};

  for (const country of stageCountries) {
    const odds = countryOdds[country.code]?.[oddsType] ?? 50;

    theta[country.code] =
      beta * Math.log(Math.max(1, odds)) + luckMag * sampleNormal();
  }

  return theta;
};

const sortedPointsDesc = (pointsSystem: PointsItem[]): PointsItem[] =>
  [...pointsSystem].sort((a, b) => b.value - a.value);

const toVote = (countryCode: string, pointsItem: PointsItem): Vote => ({
  countryCode,
  points: pointsItem.value,
  pointsId: pointsItem.id,
  showDouzePointsAnimation: pointsItem.showDouzePoints,
});

// Per-candidate additive offset (diaspora affinity, in theta units) for one voter.
type Offset = (code: string) => number;

// Build a voter's diaspora offset for a channel, or undefined when the voter has
// no affinities (so the hot path adds nothing). `scale` is 1 for televote and
// juryScale for jury.
const makeAffinityOffset = (
  diaspora: ResolvedDiaspora | null | undefined,
  voterCode: string,
  scale: number,
): Offset | undefined => {
  const row = diaspora?.affinity[voterCode];

  if (!row) return undefined;
  const k = diaspora!.affinityK * scale;

  return (code) => ((row[code] ?? 0) / 100) * k;
};

// One voter's full ranking (best first) via Gumbel-max over the candidate thetas.
const rankByTheta = (
  candidateCodes: string[],
  theta: ThetaByCode,
  offset?: Offset,
): string[] =>
  candidateCodes
    .map((code) => ({
      code,
      key: theta[code] + (offset ? offset(code) : 0) + sampleGumbel(),
    }))
    .sort((a, b) => b.key - a.key)
    .map((entry) => entry.code);

const candidatesFor = (
  votingCountry: BaseCountry,
  stageCountries: (Country | BaseCountry)[],
): string[] =>
  stageCountries
    .filter((c) => c.code !== votingCountry.code)
    .map((c) => c.code);

const generateVotesForSource = (
  votingCountry: BaseCountry,
  stageCountries: (Country | BaseCountry)[],
  theta: ThetaByCode,
  pointsSystem: PointsItem[],
  allowMultiplePointsToSameEntry: boolean,
  offset?: Offset,
): Vote[] => {
  const candidates = candidatesFor(votingCountry, stageCountries);

  if (candidates.length === 0) {
    return [];
  }

  const sortedPoints = sortedPointsDesc(pointsSystem);

  if (allowMultiplePointsToSameEntry) {
    // Sample WITH replacement: each point slot is an independent Plackett-Luce
    // draw (argmax of theta + Gumbel), so the same country can win several.
    return sortedPoints.map((pointsItem) => {
      let [bestCode] = candidates;
      let bestKey = -Infinity;

      for (const code of candidates) {
        const key = theta[code] + (offset ? offset(code) : 0) + sampleGumbel();

        if (key > bestKey) {
          bestKey = key;
          bestCode = code;
        }
      }

      return toVote(bestCode, pointsItem);
    });
  }

  const ranking = rankByTheta(candidates, theta, offset);
  const numPointsToAward = Math.min(sortedPoints.length, ranking.length);

  return sortedPoints
    .slice(0, numPointsToAward)
    .map((pointsItem, index) => toVote(ranking[index], pointsItem));
};

/**
 * The usable part of a hand-made ballot: slots of this points system, each
 * once, to other stage countries, one slot per recipient unless several per
 * entry are allowed. Whatever else a ballot holds can't be saved anyway.
 */
const sanitizeBallot = (
  ballot: readonly Vote[],
  voterCode: string,
  stageCodes: ReadonlySet<string>,
  pointsSystem: readonly PointsItem[],
  allowMultiplePointsToSameEntry: boolean,
): Vote[] => {
  const ids = new Set(pointsSystem.map((item) => item.id));
  const usedIds = new Set<number>();
  const recipients = new Set<string>();

  return ballot.filter((vote) => {
    if (
      !ids.has(vote.pointsId) ||
      usedIds.has(vote.pointsId) ||
      vote.countryCode === voterCode ||
      !stageCodes.has(vote.countryCode) ||
      (!allowMultiplePointsToSameEntry && recipients.has(vote.countryCode))
    ) {
      return false;
    }

    usedIds.add(vote.pointsId);
    recipients.add(vote.countryCode);

    return true;
  });
};

/**
 * Gives a ballot's missing slots at random, keeping what it already has: the
 * same Plackett-Luce draw as `generateVotesForSource`, over the countries the
 * voter hasn't given points to yet (any non-self country with several per
 * entry), top missing value first.
 */
const completeBallot = (
  kept: Vote[],
  votingCountry: BaseCountry,
  stageCountries: (Country | BaseCountry)[],
  theta: ThetaByCode,
  pointsSystem: PointsItem[],
  allowMultiplePointsToSameEntry: boolean,
  offset?: Offset,
): Vote[] => {
  const usedIds = new Set(kept.map((vote) => vote.pointsId));
  const missing = sortedPointsDesc(pointsSystem).filter(
    (item) => !usedIds.has(item.id),
  );

  if (missing.length === 0) return kept;

  const candidates = candidatesFor(votingCountry, stageCountries);

  if (allowMultiplePointsToSameEntry) {
    if (candidates.length === 0) return kept;

    return [
      ...kept,
      ...missing.map((item) => {
        let [bestCode] = candidates;
        let bestKey = -Infinity;

        for (const code of candidates) {
          const key =
            theta[code] + (offset ? offset(code) : 0) + sampleGumbel();

          if (key > bestKey) {
            bestKey = key;
            bestCode = code;
          }
        }

        return toVote(bestCode, item);
      }),
    ];
  }

  const taken = new Set(kept.map((vote) => vote.countryCode));
  const ranking = rankByTheta(
    candidates.filter((code) => !taken.has(code)),
    theta,
    offset,
  );

  return [
    ...kept,
    ...missing
      .slice(0, ranking.length)
      .map((item, index) => toVote(ranking[index], item)),
  ];
};

export type CompleteStageVotesArgs = {
  votes: Partial<StageVotes> | null | undefined;
  /**
   * The channels to complete; channels the voting mode doesn't use are
   * skipped. On a combined stage, `combined` means both halves (or, when its
   * ballots were made directly, the combined ballots themselves).
   */
  channels: readonly ('jury' | 'televote' | 'combined')[];
  /** Only these voters (default: every voter of each channel). */
  voterCodes?: readonly string[];
  stageCountries: (Country | BaseCountry)[];
  votingCountries: VotingCountry[];
  votingMode: StageVotingMode;
  countryOdds: CountryOdds;
  randomnessLevel: number;
  pointsSpread: number;
  juryPointsSystem: PointsItem[];
  televotePointsSystem: PointsItem[];
  allowMultiplePointsToSameEntry?: boolean;
  diaspora?: ResolvedDiaspora | null;
  voterChannels?: VoterChannels;
  /** Combined stages: how the halves are joined. */
  combineBy?: CombineBy;
};

type RestDrawerArgs = {
  stageCountries: (Country | BaseCountry)[];
  countryOdds: CountryOdds;
  randomnessLevel: number;
  pointsSpread: number;
  diaspora?: ResolvedDiaspora | null;
};

/**
 * Draws the order of the songs a combined stage's half gave no points to, as
 * the engine would rank them (one luck shock per half, shared by the voters).
 */
export const createRestDrawer = ({
  stageCountries,
  countryOdds,
  randomnessLevel,
  pointsSpread,
  diaspora,
}: RestDrawerArgs): RestDrawer => {
  const { betaJury, betaTele, luckMag } = deriveEngineParams(
    randomnessLevel,
    pointsSpread,
  );
  const betaTeleEffective = betaTele + (diaspora?.betaTeleBoost ?? 0);
  const juryScale = diaspora?.juryScale ?? 0;
  const theta: Partial<Record<HalfChannel, ThetaByCode>> = {};

  return (voterCode, half, unpointed) => {
    theta[half] ??= buildTheta(
      stageCountries,
      countryOdds,
      half === 'jury' ? 'juryOdds' : 'televoteOdds',
      half === 'jury' ? betaJury : betaTeleEffective,
      luckMag,
    );

    return rankByTheta(
      unpointed,
      theta[half]!,
      makeAffinityOffset(diaspora, voterCode, half === 'jury' ? juryScale : 1),
    );
  };
};

/**
 * Fill the rest on a combined stage. From halves: the halves' missing points
 * come from the engine, then every combined ballot is worked out again. Made
 * directly: the combined ballots' missing points follow a fresh pair of
 * halves, and no halves are kept.
 */
const completeCombinedStageVotes = ({
  votes,
  channels,
  voterCodes,
  stageCountries,
  votingCountries,
  countryOdds,
  randomnessLevel,
  pointsSpread,
  juryPointsSystem,
  televotePointsSystem,
  diaspora,
  voterChannels,
  combineBy = DEFAULT_COMBINE_BY,
}: CompleteStageVotesArgs): Partial<StageVotes> => {
  const { betaJury, betaTele, luckMag } = deriveEngineParams(
    randomnessLevel,
    pointsSpread,
  );
  const betaTeleEffective = betaTele + (diaspora?.betaTeleBoost ?? 0);
  const juryScale = diaspora?.juryScale ?? 0;
  const stageCodes = stageCountries.map((country) => country.code);
  const stageCodeSet = new Set(stageCodes);
  const onlyVoters = voterCodes ? new Set(voterCodes) : null;
  const halfPointsSystem = (half: HalfChannel) =>
    half === 'jury' ? juryPointsSystem : televotePointsSystem;
  const thetaFor = (half: HalfChannel) =>
    buildTheta(
      stageCountries,
      countryOdds,
      half === 'jury' ? 'juryOdds' : 'televoteOdds',
      half === 'jury' ? betaJury : betaTeleEffective,
      luckMag,
    );
  const offsetFor = (voterCode: string, half: HalfChannel) =>
    makeAffinityOffset(diaspora, voterCode, half === 'jury' ? juryScale : 1);

  if (isDirectCombined(votes)) {
    if (!channels.includes('combined')) return { ...(votes ?? {}) };

    const theta = { jury: thetaFor('jury'), televote: thetaFor('televote') };
    const combined: Record<string, Vote[]> = { ...(votes?.combined ?? {}) };

    votingCountries.forEach((votingCountry) => {
      const { code } = votingCountry;

      if (onlyVoters && !onlyVoters.has(code)) return;
      if (!isVoterInChannel(code, 'combined', voterChannels)) return;
      if (isCompleteBallot(combined[code], juryPointsSystem)) return;

      const kept = sanitizeBallot(
        combined[code] ?? [],
        code,
        stageCodeSet,
        juryPointsSystem,
        false,
      );
      const candidates = candidatesFor(votingCountry, stageCountries);
      const given: Partial<Record<HalfChannel, Half>> = {};

      halvesOf(code, voterChannels).forEach((half) => {
        const ranking = rankByTheta(
          candidates,
          theta[half],
          offsetFor(code, half),
        );

        given[half] = {
          ballot: awardRanking(ranking, halfPointsSystem(half)),
          rest: [],
        };
        given[half]!.rest = ranking.slice(given[half]!.ballot.length);
      });

      const taken = new Set(kept.map((vote) => vote.countryCode));
      const usedIds = new Set(kept.map((vote) => vote.pointsId));
      const free = combinedRanking({
        combineBy,
        jury: given.jury,
        televote: given.televote,
        candidates,
      }).filter((entry) => !taken.has(entry));
      const missing = sortedPointsDesc(juryPointsSystem).filter(
        (item) => !usedIds.has(item.id),
      );

      combined[code] = [
        ...kept,
        ...missing
          .slice(0, free.length)
          .map((item, index) => toVote(free[index], item)),
      ];
    });

    return { ...(votes ?? {}), combined };
  }

  const halvesToFill = HALF_CHANNELS.filter(
    (half) => channels.includes(half) || channels.includes('combined'),
  );
  const next: Partial<StageVotes> = { ...(votes ?? {}) };

  halvesToFill.forEach((half) => {
    const pointsSystem = halfPointsSystem(half);
    // One luck shock per half and call, shared by every voter filled.
    const theta = thetaFor(half);
    const byVoter: Record<string, Vote[]> = { ...(next[half] ?? {}) };

    votingCountries.forEach((votingCountry) => {
      const { code } = votingCountry;

      if (onlyVoters && !onlyVoters.has(code)) return;
      if (!isVoterInHalf(code, half, voterChannels)) return;
      if (isCompleteBallot(byVoter[code], pointsSystem)) return;

      byVoter[code] = completeBallot(
        sanitizeBallot(
          byVoter[code] ?? [],
          code,
          stageCodeSet,
          pointsSystem,
          false,
        ),
        votingCountry,
        stageCountries,
        theta,
        pointsSystem,
        false,
        offsetFor(code, half),
      );
    });

    next[half] = byVoter;
  });

  return deriveCombined({
    votes: next,
    stageCodes,
    votingCountries,
    voterChannels,
    combineBy,
    pointsSystem: juryPointsSystem,
    halfPointsSystem,
    drawRest: createRestDrawer({
      stageCountries,
      countryOdds,
      randomnessLevel,
      pointsSpread,
      diaspora,
    }),
    voterCodes,
  });
};

/**
 * "Fill the rest": every incomplete ballot in `channels` gets its missing
 * slots from the random engine, while every point already given stays where
 * it is. Complete ballots are untouched; anything a ballot holds that can't
 * be saved (a slot twice, a self-vote) is dropped first. Other channels are
 * returned as they were. On a combined stage the combined ballots are then
 * worked out from the halves (`completeCombinedStageVotes`).
 */
export const completeStageVotes = (
  args: CompleteStageVotesArgs,
): Partial<StageVotes> => {
  if (args.votingMode === StageVotingMode.COMBINED) {
    return completeCombinedStageVotes(args);
  }

  const {
    votes,
    channels,
    voterCodes,
    stageCountries,
    votingCountries,
    votingMode,
    countryOdds,
    randomnessLevel,
    pointsSpread,
    juryPointsSystem,
    televotePointsSystem,
    allowMultiplePointsToSameEntry = false,
    diaspora,
    voterChannels,
  } = args;
  const { betaJury, betaTele, luckMag } = deriveEngineParams(
    randomnessLevel,
    pointsSpread,
  );
  const betaTeleEffective = betaTele + (diaspora?.betaTeleBoost ?? 0);
  const juryScale = diaspora?.juryScale ?? 0;
  const stageCodes = new Set(stageCountries.map((country) => country.code));
  const onlyVoters = voterCodes ? new Set(voterCodes) : null;

  const usesJury =
    votingMode === StageVotingMode.JURY_AND_TELEVOTE ||
    votingMode === StageVotingMode.JURY_ONLY;
  const usesTelevote =
    votingMode === StageVotingMode.JURY_AND_TELEVOTE ||
    votingMode === StageVotingMode.TELEVOTE_ONLY;

  const next: Partial<StageVotes> = { ...(votes ?? {}) };

  channels.forEach((channel) => {
    if (channel === 'combined') return;
    if (channel === 'jury' ? !usesJury : !usesTelevote) return;

    const pointsSystem =
      channel === 'jury' ? juryPointsSystem : televotePointsSystem;
    // One luck shock per channel and call, shared by every voter filled.
    const theta = buildTheta(
      stageCountries,
      countryOdds,
      channel === 'jury' ? 'juryOdds' : 'televoteOdds',
      channel === 'jury' ? betaJury : betaTeleEffective,
      luckMag,
    );
    const byVoter: Record<string, Vote[]> = { ...(next[channel] ?? {}) };

    votingCountries.forEach((votingCountry) => {
      if (onlyVoters && !onlyVoters.has(votingCountry.code)) return;
      if (!isVoterInChannel(votingCountry.code, channel, voterChannels)) {
        return;
      }

      const ballot = byVoter[votingCountry.code] ?? [];

      if (isCompleteBallot(ballot, pointsSystem)) return;

      byVoter[votingCountry.code] = completeBallot(
        sanitizeBallot(
          ballot,
          votingCountry.code,
          stageCodes,
          pointsSystem,
          allowMultiplePointsToSameEntry,
        ),
        votingCountry,
        stageCountries,
        theta,
        pointsSystem,
        allowMultiplePointsToSameEntry,
        makeAffinityOffset(
          diaspora,
          votingCountry.code,
          channel === 'jury' ? juryScale : 1,
        ),
      );
    });

    next[channel] = byVoter;
  });

  return next;
};

/**
 * A combined stage's votes, from halves (ADR 0004): each voter's jury and
 * televote rankings are drawn once; the top of each is its half's ballot, the
 * rest is kept, and the combined ballot is worked out from the two. Several
 * points to one entry don't apply on combined stages.
 */
const drawCombinedStageVotes = (
  stageCountries: (Country | BaseCountry)[],
  votingCountries: VotingCountry[],
  theta: Record<HalfChannel, ThetaByCode>,
  pointsSystems: Record<HalfChannel, PointsItem[]>,
  combineBy: CombineBy,
  diaspora: ResolvedDiaspora | null | undefined,
  voterChannels: VoterChannels | undefined,
): Partial<StageVotes> => {
  const juryScale = diaspora?.juryScale ?? 0;
  const votes = {
    jury: {} as Record<string, Vote[]>,
    televote: {} as Record<string, Vote[]>,
    combined: {} as Record<string, Vote[]>,
    rankingRest: {
      jury: {} as Record<string, string[]>,
      televote: {} as Record<string, string[]>,
    },
    fromHalves: true as const,
  };

  for (const votingCountry of votingCountries) {
    const { code } = votingCountry;
    const halves = halvesOf(code, voterChannels);
    const candidates = candidatesFor(votingCountry, stageCountries);

    if (halves.length === 0 || candidates.length === 0) continue;

    const given: Partial<Record<HalfChannel, Half>> = {};

    for (const half of halves) {
      const ranking = rankByTheta(
        candidates,
        theta[half],
        makeAffinityOffset(diaspora, code, half === 'jury' ? juryScale : 1),
      );
      const ballot = awardRanking(ranking, pointsSystems[half]);
      const rest = ranking.slice(ballot.length);

      votes[half][code] = ballot;
      votes.rankingRest[half][code] = rest;
      given[half] = { ballot, rest };
    }

    votes.combined[code] = combineBallot({
      combineBy,
      jury: given.jury,
      televote: given.televote,
      candidates,
      pointsSystem: pointsSystems.jury,
    });
  }

  return votes;
};

export const predefineStageVotes = (
  stageCountries: (Country | BaseCountry)[],
  votingCountries: VotingCountry[],
  votingMode: StageVotingMode,
  countryOdds: CountryOdds,
  randomnessLevel: number,
  pointsSpread: number,
  juryPointsSystem: PointsItem[],
  televotePointsSystem: PointsItem[],
  allowMultiplePointsToSameEntry = false,
  diaspora?: ResolvedDiaspora | null,
  voterChannels?: VoterChannels,
  combineBy: CombineBy = DEFAULT_COMBINE_BY,
): Partial<StageVotes> => {
  const { betaJury, betaTele, luckMag } = deriveEngineParams(
    randomnessLevel,
    pointsSpread,
  );

  // Diaspora affinity flattens the televote board; bump its beta to hold the
  // aggregate shape (see scripts/calibrateDiaspora.ts). juryScale keeps the
  // effect subtle on juries, as the real data implies.
  const betaTeleEffective = betaTele + (diaspora?.betaTeleBoost ?? 0);
  const juryScale = diaspora?.juryScale ?? 0;

  const shouldGenerateJury =
    votingMode === StageVotingMode.JURY_AND_TELEVOTE ||
    votingMode === StageVotingMode.JURY_ONLY ||
    votingMode === StageVotingMode.COMBINED;

  const shouldGenerateTelevote =
    votingMode === StageVotingMode.JURY_AND_TELEVOTE ||
    votingMode === StageVotingMode.COMBINED ||
    votingMode === StageVotingMode.TELEVOTE_ONLY;

  // Build each channel's quality vector ONCE (luck shock baked in) and reuse it
  // for every voter, so a country's luck is consistent across the contest.
  const thetaJury = shouldGenerateJury
    ? buildTheta(stageCountries, countryOdds, 'juryOdds', betaJury, luckMag)
    : {};
  const thetaTele = shouldGenerateTelevote
    ? buildTheta(
        stageCountries,
        countryOdds,
        'televoteOdds',
        betaTeleEffective,
        luckMag,
      )
    : {};

  if (votingMode === StageVotingMode.COMBINED) {
    return drawCombinedStageVotes(
      stageCountries,
      votingCountries,
      { jury: thetaJury, televote: thetaTele },
      { jury: juryPointsSystem, televote: televotePointsSystem },
      combineBy,
      diaspora,
      voterChannels,
    );
  }

  const stageVotes: Partial<StageVotes> = {};

  if (shouldGenerateJury) {
    stageVotes.jury = {};
    for (const votingCountry of votingCountries) {
      if (!isVoterInChannel(votingCountry.code, 'jury', voterChannels)) {
        continue;
      }

      stageVotes.jury[votingCountry.code] = generateVotesForSource(
        votingCountry,
        stageCountries,
        thetaJury,
        juryPointsSystem,
        allowMultiplePointsToSameEntry,
        makeAffinityOffset(diaspora, votingCountry.code, juryScale),
      );
    }
  }

  if (shouldGenerateTelevote) {
    stageVotes.televote = {};
    for (const votingCountry of votingCountries) {
      if (!isVoterInChannel(votingCountry.code, 'televote', voterChannels)) {
        continue;
      }

      stageVotes.televote[votingCountry.code] = generateVotesForSource(
        votingCountry,
        stageCountries,
        thetaTele,
        televotePointsSystem,
        allowMultiplePointsToSameEntry,
        makeAffinityOffset(diaspora, votingCountry.code, 1),
      );
    }
  }

  return stageVotes;
};
