/**
 * Next year's "Changes in who takes part" (docs/event-setup-hub-and-design-
 * tokens.md §8): a few countries withdraw, return or debut, the way a real
 * season goes. Eurovision since 2005 has had about two withdrawals and two
 * returns a year (none in some years, five in 2026) and a debut every few
 * years. Pure and seeded, so the dialog's lines are exactly what Start
 * applies; `planNextYear` places them.
 *
 * - Withdrawals come from next year's performers, more likely the worse a
 *   country did this year. Never the winner or the new host, nor the Big
 *   Five at Eurovision (the user can still add those by hand).
 * - Returns come from the series' history (`participationHistory.generated
 *   .json`), more likely the more recently a country took part. Never at
 *   random: Russia and Belarus (excluded by the EBU) and countries that no
 *   longer exist.
 * - Debuts come from a short list per series of countries that never took
 *   part.
 * - The user's custom entries join only by hand ("joins": no history to say
 *   whether it's a return or a debut).
 *
 * No reasons are made up: the lines say only what the data says ("returns
 * after 7 years").
 */
import participationHistoryJson from './participationHistory.generated.json';

import type { ContestType } from '@/data/contestTypes';
import { CountryAssignmentGroup, EventStage } from '@/models';
import { createRng } from '@/state/allocationDraw/rng';
import { ESC_BIG_FIVE } from '@/state/nextYear/planNextYear';
import { createStageComparator } from '@/state/scoreboard/helpers';
import type { StageVotes } from '@/state/scoreboard/types';
import { isCustomEntryCode } from '@/theme/hosting';

/** `joins`: a custom entry taking part (added by hand only; it has no history). */
export type ParticipationKind = 'withdraws' | 'returns' | 'debuts' | 'joins';

export interface ParticipationChange {
  code: string;
  kind: ParticipationKind;
  /** Added by the user, not drawn: a new draw keeps it. */
  manual?: boolean;
}

/** The editions each country took part in, per series, oldest first. */
export type ParticipationHistory = Readonly<
  Record<ContestType, Readonly<Record<string, readonly number[]>>>
>;

export const PARTICIPATION_HISTORY =
  participationHistoryJson as unknown as ParticipationHistory;

const ESC_BIG_FIVE_SET: ReadonlySet<string> = new Set(ESC_BIG_FIVE);

/** Never drawn to return: excluded by the EBU, or no longer a country. */
const NEVER_RETURN_AT_RANDOM: ReadonlySet<string> = new Set([
  'RU',
  'BY',
  'YU',
  'CS',
]);

/** Countries that never took part and plausibly might, per series. */
const DEBUT_POOL: Readonly<Record<ContestType, readonly string[]>> = {
  esc: ['LI', 'XK', 'KZ', 'FO'],
  // Junior: Eurovision countries that never sent a child (filtered below).
  jesc: [],
  asia: ['JP', 'ID', 'SG', 'LK', 'IN', 'KZ', 'UZ', 'KG', 'MM', 'BN', 'TL'],
};

/** How many of each, by chance (index = count), from the Eurovision years. */
const COUNT_ODDS: Readonly<
  Record<Exclude<ParticipationKind, 'joins'>, readonly number[]>
> = {
  withdraws: [0.2, 0.25, 0.25, 0.15, 0.1, 0.05],
  returns: [0.25, 0.3, 0.25, 0.12, 0.05, 0.03],
  debuts: [0.75, 0.2, 0.05],
};

/** At most this share of the performers withdraws, or joins, in one year. */
const MAX_SHARE = 0.12;

/** A semi keeps at least this many entries (when no draw refills them). */
const MIN_STAGE_ENTRIES = 3;

const { NOT_PARTICIPATING, NOT_QUALIFIED, TO_BE_DRAWN } =
  CountryAssignmentGroup;

export const isPerforming = (group: string | undefined): boolean =>
  !!group && group !== NOT_PARTICIPATING && group !== NOT_QUALIFIED;

const takesNoPart = (group: string | undefined): boolean =>
  !group || group === NOT_PARTICIPATING;

/**
 * How likely each entry of the finished contest is to withdraw: from 0.5
 * (the winner's end of the final) to 3 (last in a semi-final). Entries that
 * didn't compete get 1.
 */
export const resultWeights = (
  stages: readonly EventStage[],
  predefinedVotes: Record<string, Partial<StageVotes>>,
): Record<string, number> => {
  const weights: Record<string, number> = {};
  const final = stages[stages.length - 1];
  const finalists = new Set(final?.countries.map((c) => c.code) ?? []);
  const ranked = (stage: EventStage) =>
    [...stage.countries].sort(
      createStageComparator(stage, predefinedVotes[stage.id]),
    );
  const share = (index: number, count: number) =>
    count > 1 ? index / (count - 1) : 0;

  stages.slice(0, -1).forEach((stage) => {
    const list = ranked(stage);

    list.forEach((country, index) => {
      if (finalists.has(country.code)) return;
      weights[country.code] = Math.max(
        weights[country.code] ?? 0,
        2 + share(index, list.length),
      );
    });
  });

  if (final) {
    const list = ranked(final);

    list.forEach((country, index) => {
      weights[country.code] = 0.5 + 1.5 * share(index, list.length);
    });
  }

  return weights;
};

export interface ParticipationInput {
  contestType: ContestType;
  /** Next year's line-up before any change (`planNextYear`'s). */
  assignments: Readonly<Record<string, string>>;
  /** Every country this contest can show (standard and custom). */
  knownCodes: readonly string[];
  /** Never drawn to withdraw: the winner and the new host. */
  protectedCodes: readonly string[];
  /** The year being started, for "returns after". */
  nextYear: number | null;
  /** `resultWeights` of the finished contest. */
  weights: Readonly<Record<string, number>>;
  /** The final's stage id (it has no minimum). */
  finalStageId: string | null;
}

export type ParticipationOptions = Record<ParticipationKind, string[]>;

const historyOf = (contestType: ContestType) =>
  PARTICIPATION_HISTORY[contestType] ?? {};

/** The last edition `code` took part in before `beforeYear`, if any. */
export const lastEdition = (
  contestType: ContestType,
  code: string,
  beforeYear: number | null,
): number | null => {
  const years = historyOf(contestType)[code] ?? [];
  const earlier =
    beforeYear === null ? years : years.filter((year) => year < beforeYear);

  return earlier.length > 0 ? earlier[earlier.length - 1] : null;
};

/**
 * "Returns after N years" is only true while the contest is close to the
 * real editions: in a long chain of made-up years the history doesn't know
 * the made-up withdrawals.
 */
export const yearsAway = (
  contestType: ContestType,
  code: string,
  nextYear: number | null,
): number | null => {
  if (nextYear === null) return null;

  const all = Object.values(historyOf(contestType)).flat();
  const lastReal = all.length > 0 ? Math.max(...all) : null;
  const last = lastEdition(contestType, code, nextYear);

  if (lastReal === null || last === null || nextYear - 1 > lastReal) {
    return null;
  }

  const away = nextYear - last - 1;

  return away > 0 ? away : null;
};

/** What each kind can pick from: by hand (`random` false) or by chance. */
export const participationOptions = (
  input: ParticipationInput,
  { random = false }: { random?: boolean } = {},
): ParticipationOptions => {
  const { contestType, assignments, knownCodes, protectedCodes } = input;
  const known = new Set(knownCodes);
  const history = historyOf(contestType);
  const protectedSet = new Set(protectedCodes);
  const byName = (codes: string[]) => [...codes].sort();

  const withdraws = Object.keys(assignments).filter(
    (code) =>
      isPerforming(assignments[code]) &&
      !protectedSet.has(code) &&
      !(random && contestType === 'esc' && ESC_BIG_FIVE_SET.has(code)),
  );

  const returns = Object.keys(history).filter(
    (code) =>
      known.has(code) &&
      takesNoPart(assignments[code]) &&
      !(random && NEVER_RETURN_AT_RANDOM.has(code)),
  );

  const debutPool =
    contestType === 'jesc'
      ? Object.keys(historyOf('esc')).filter(
          (code) => !NEVER_RETURN_AT_RANDOM.has(code),
        )
      : DEBUT_POOL[contestType] ?? [];
  // By hand: any standard country that never took part (custom entries
  // join through the setup).
  const debuts = (random ? debutPool : knownCodes).filter(
    (code) =>
      known.has(code) &&
      /^[A-Z]{2}$/.test(code) &&
      code !== 'WW' &&
      !history[code] &&
      takesNoPart(assignments[code]),
  );

  // The user's custom entries not taking part, by hand only.
  const joins = random
    ? []
    : knownCodes.filter(
        (code) => isCustomEntryCode(code) && takesNoPart(assignments[code]),
      );

  return {
    withdraws: byName(withdraws),
    returns: byName(returns),
    debuts: byName(debuts),
    joins,
  };
};

/** A count by its odds (index = count). */
const drawCount = (odds: readonly number[], random: () => number): number => {
  let roll = random();

  for (let count = 0; count < odds.length; count += 1) {
    roll -= odds[count];
    if (roll < 0) return count;
  }

  return 0;
};

/** Picks `count` codes without repeats, each as likely as its weight. */
const pickWeighted = (
  codes: readonly string[],
  weightOf: (code: string) => number,
  count: number,
  random: () => number,
  allow: (code: string) => boolean = () => true,
): string[] => {
  const pool = [...codes];
  const picked: string[] = [];

  while (picked.length < count && pool.length > 0) {
    const allowed = pool.filter(allow);

    if (allowed.length === 0) break;

    const total = allowed.reduce((sum, code) => sum + weightOf(code), 0);
    let roll = random() * total;
    let choice = allowed[allowed.length - 1];

    for (const code of allowed) {
      roll -= weightOf(code);
      if (roll < 0) {
        choice = code;
        break;
      }
    }

    picked.push(choice);
    pool.splice(pool.indexOf(choice), 1);
  }

  return picked;
};

/** The changes a season brings, by chance (seeded). */
export const drawParticipationChanges = (
  input: ParticipationInput,
  seed: string,
): ParticipationChange[] => {
  const random = createRng(`${seed}:participation`);
  const options = participationOptions(input, { random: true });
  const performers = Object.keys(input.assignments).filter((code) =>
    isPerforming(input.assignments[code]),
  );
  const cap = Math.max(1, Math.round(performers.length * MAX_SHARE));

  // A semi the draw doesn't refill keeps enough entries.
  const stageCounts = new Map<string, number>();

  performers.forEach((code) => {
    const group = input.assignments[code];

    stageCounts.set(group, (stageCounts.get(group) ?? 0) + 1);
  });
  const canLeave = (code: string) => {
    const group = input.assignments[code];

    if (group === input.finalStageId || group === TO_BE_DRAWN) return true;

    return (stageCounts.get(group) ?? 0) > MIN_STAGE_ENTRIES;
  };

  const withdrawCount = Math.min(drawCount(COUNT_ODDS.withdraws, random), cap);
  const withdraws: string[] = [];

  for (const code of pickWeighted(
    options.withdraws,
    (c) => input.weights[c] ?? 1,
    withdrawCount,
    random,
    canLeave,
  )) {
    withdraws.push(code);
    const group = input.assignments[code];

    stageCounts.set(group, (stageCounts.get(group) ?? 0) - 1);
  }

  const reference =
    input.nextYear ??
    Math.max(0, ...Object.values(historyOf(input.contestType)).flat()) + 1;
  const returns = pickWeighted(
    options.returns,
    (code) => {
      const last = lastEdition(input.contestType, code, reference);

      return last === null ? 0.01 : 1 / Math.max(1, reference - last);
    },
    Math.min(drawCount(COUNT_ODDS.returns, random), cap),
    random,
  );
  const debuts = pickWeighted(
    options.debuts,
    () => 1,
    Math.min(drawCount(COUNT_ODDS.debuts, random), cap),
    random,
  );

  return [
    ...withdraws.map((code) => ({ code, kind: 'withdraws' as const })),
    ...returns.map((code) => ({ code, kind: 'returns' as const })),
    ...debuts.map((code) => ({ code, kind: 'debuts' as const })),
  ];
};
