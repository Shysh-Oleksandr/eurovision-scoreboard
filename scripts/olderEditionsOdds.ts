import { StageVotingMode, VoterChannels, VotingCountry } from '../src/models';
import { createRng } from '../src/state/allocationDraw/rng';
import {
  DEFAULT_DIASPORA_SETTINGS,
  resolveDiaspora,
} from '../src/state/scoreboard/diaspora';
import type { StageVotes, Vote } from '../src/state/scoreboard/types';
import { predefineStageVotes } from '../src/state/scoreboard/votesPredefinition';

/*
 * How strong each entry of an older edition is (`import-older-editions.ts`):
 * odds that make the app's own engine, with the default settings, end the
 * contest like the real one. The usual formula (`calculateCountriesOdds.ts`)
 * was made for 12 … 1 and up to 40 voters; with ten single points a voter it
 * gives winners twice their real total.
 */

export interface FitInput {
  seed: string;
  /** The real result, by code. */
  points: Record<string, number>;
  voters: string[];
  votingMode: StageVotingMode;
  /** One voter's points, best first. */
  ballot: number[];
  severalToOne: boolean;
  voterChannels: VoterChannels;
}

const DRAWS = 250;
const STEPS = 8;
/** From "nearly level" to far apart. The lowest still has a favourite. */
const SPREADS: [number, number] = [0.12, 1];
/** Softens the bottom: 0 points isn't infinitely worse than 1. */
const EASE = 0.1;
/** Where the middle of the field sits, near the app's 50 for "unknown". */
const MIDDLE = 45;
const MIN_ODDS = 1;
const MAX_ODDS = 99;

const DIASPORA = resolveDiaspora(DEFAULT_DIASPORA_SETTINGS);

const toHalf = (value: number) =>
  Math.min(MAX_ODDS, Math.max(MIN_ODDS, Math.round(value * 2) / 2));

/** The logs of the odds, as odds: the middle on `MIDDLE`, the top within 99. */
const toOdds = (logs: number[]) => {
  const middle = (Math.max(...logs) + Math.min(...logs)) / 2;
  const top = Math.min(
    Math.max(...logs) - middle + Math.log(MIDDLE),
    Math.log(MAX_ODDS),
  );
  const shift = top - Math.max(...logs);

  return logs.map((log) => toHalf(Math.exp(log + shift)));
};

/** One contest drawn by the app's engine: every entry's total. */
export const drawTotals = (
  { points, voters, votingMode, ballot, severalToOne, voterChannels }: FitInput,
  odds: Record<string, number>,
): number[] => {
  const codes = Object.keys(points);
  const system = ballot.map((value, id) => ({
    value,
    id,
    showDouzePoints: false,
  }));
  const asCountry = (code: string) => ({ code, name: code } as VotingCountry);
  const votes: Partial<StageVotes> = predefineStageVotes(
    codes.map(asCountry) as never,
    voters.map(asCountry),
    votingMode,
    Object.fromEntries(
      codes.map((code) => [
        code,
        { juryOdds: odds[code], televoteOdds: odds[code] },
      ]),
    ),
    50,
    50,
    system,
    system,
    severalToOne,
    DIASPORA,
    voterChannels,
  );
  const totals = Object.fromEntries(codes.map((code) => [code, 0]));
  const channel =
    votingMode === StageVotingMode.COMBINED ? votes.combined : votes.jury;

  Object.values(channel ?? {}).forEach((given: Vote[]) =>
    given.forEach((vote) => {
      totals[vote.countryCode] += vote.points;
    }),
  );

  return codes.map((code) => totals[code]);
};

/** Runs `run` with a repeatable `Math.random`, which the engine draws from. */
const seeded = <T>(seed: string, run: () => T): T => {
  const { random } = Math;

  Math.random = createRng(seed);
  try {
    return run();
  } finally {
    Math.random = random;
  }
};

/**
 * Keeps the real result's order and distances, and fits how far apart the
 * odds stand: the drawn contests' winners end, on average, with the real
 * winner's total. (The winner of a draw, not the real winner: whoever is
 * lucky that night wins with more than its own average.)
 */
export const fitOdds = (input: FitInput): Record<string, number> =>
  seeded(input.seed, () => {
    const codes = Object.keys(input.points).sort(
      (a, b) => input.points[b] - input.points[a] || a.localeCompare(b),
    );
    const real = codes.map((code) => input.points[code]);
    const ordered = { ...input, points: {} as Record<string, number> };

    codes.forEach((code, i) => {
      ordered.points[code] = real[i];
    });

    // Everyone gets at least the lowest mark when every song is marked.
    const marksAll =
      !input.severalToOne && input.ballot.length >= codes.length - 1;
    const floor = marksAll
      ? Math.min(...input.ballot) * (input.voters.length - 1)
      : 0;
    const ease = EASE * (real[0] - floor);
    const sizes = real.map((total) =>
      Math.log(Math.max(0, total - floor) + ease),
    );
    const oddsAt = (spread: number) => {
      const odds = toOdds(sizes.map((size) => size * spread));

      return Object.fromEntries(codes.map((code, i) => [code, odds[i]]));
    };
    const winnersTotal = (spread: number) => {
      const odds = oddsAt(spread);
      let sum = 0;

      for (let draw = 0; draw < DRAWS; draw += 1) {
        sum += Math.max(...drawTotals(ordered, odds));
      }

      return sum / DRAWS;
    };
    let [low, high] = SPREADS;

    for (let step = 0; step < STEPS; step += 1) {
      const middle = (low + high) / 2;

      if (winnersTotal(middle) > real[0]) high = middle;
      else low = middle;
    }

    return oddsAt((low + high) / 2);
  });
