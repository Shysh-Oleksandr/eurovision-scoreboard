import { readFileSync } from 'fs';
import path from 'path';

import { describe, expect, it } from 'vitest';

import {
  canShowContendersByHand,
  getContenders,
  isContendersMoment,
} from './rules';

import { Country, EventStage, StageVotingMode } from '@/models';

const entry = (
  code: string,
  points: number,
  isVotingFinished = false,
  televotePoints = 0,
): Country => ({
  code,
  name: code,
  points,
  juryPoints: points - televotePoints,
  televotePoints,
  lastReceivedPoints: null,
  isVotingFinished,
});

const final = (countries: Country[], more: Partial<EventStage> = {}) =>
  ({
    id: 'GF',
    name: 'Final',
    order: 0,
    votingMode: StageVotingMode.JURY_AND_TELEVOTE,
    isLastStage: true,
    countries,
    runningOrder: countries.map(({ code }) => code),
    isOver: false,
    isJuryVoting: false,
    ...more,
  } as EventStage);

const ANY = () => Infinity;
const codes = (stage: EventStage, max: (code: string) => number = ANY) =>
  getContenders(stage, undefined, max).map(({ code }) => code);

describe('who can still win', () => {
  it('the leader, and everyone who waits', () => {
    const stage = final([
      entry('A', 300, true, 200),
      entry('B', 250, true, 150),
      entry('C', 200),
      entry('D', 90),
    ]);

    expect(getContenders(stage, undefined, ANY)).toEqual([
      { code: 'A', points: 300, place: 1, isDone: true, toLead: 0 },
      { code: 'C', points: 200, place: 3, isDone: false, toLead: 101 },
      // On 300 it would have more from the televote than A: a tie is enough.
      { code: 'D', points: 90, place: 4, isDone: false, toLead: 210 },
    ]);
  });

  it('a leader who still waits: nobody who is done', () => {
    const stage = final([
      entry('A', 300, true, 200),
      entry('B', 320),
      entry('C', 200),
    ]);

    expect(codes(stage)).toEqual(['B', 'C']);
  });

  it('not who can’t get enough points any more', () => {
    const stage = final([
      entry('A', 300, true, 200),
      entry('B', 200),
      entry('C', 199),
    ]);

    expect(codes(stage, () => 101)).toEqual(['A', 'B']);
  });

  it('needs a point less when the televote wins the tie', () => {
    // Level on 300, C would have 100 from the televote and A has 50.
    const stage = final([entry('A', 300, true, 50), entry('C', 200)]);

    expect(getContenders(stage, undefined, ANY)[1].toLead).toBe(100);
  });
});

describe('the moment', () => {
  const contendersOf = (stage: EventStage) =>
    getContenders(stage, undefined, ANY);
  /** `waiting` of ten wait, the others are done and below or above them. */
  const at = (waiting: number, more?: Partial<EventStage>, total = 10) =>
    final(
      Array.from({ length: total }, (_, i) =>
        i < waiting ? entry(`W${i}`, 100 + i) : entry(`D${i}`, 200 + i, true),
      ),
      more,
    );
  const moments = (more?: Partial<EventStage>, total = 10) =>
    Array.from({ length: total }, (_, i) => total - 1 - i).filter((waiting) =>
      isContendersMoment(
        at(waiting + 1, more, total),
        at(waiting, more, total),
        contendersOf,
      ),
    );

  it('comes once: with the leader, three wait', () => {
    expect(moments()).toEqual([3]);
  });

  it('only in a final’s televote', () => {
    expect(moments({ isJuryVoting: true })).toEqual([]);
    expect(moments({ votingMode: StageVotingMode.COMBINED })).toEqual([]);
    expect(
      moments({
        qualifiesTo: [{ targetStageId: 'GF', amount: 5 }],
      } as Partial<EventStage>),
    ).toEqual([]);
    expect(moments({ votingMode: StageVotingMode.TELEVOTE_ONLY })).toEqual([3]);
  });

  it('not in a small final', () => {
    expect(moments(undefined, 7)).toEqual([]);
    expect(moments(undefined, 8)).toEqual([3]);
  });

  it('by hand: near the end of any final, until it’s won', () => {
    const offered = (stage: EventStage, viewedStageId: string | null = null) =>
      canShowContendersByHand(stage, { viewedStageId }, contendersOf);

    expect(offered(at(10, undefined, 12))).toBe(false);
    expect(offered(at(9, undefined, 12))).toBe(true);
    expect(offered(at(2, undefined, 5))).toBe(true);
    expect(offered(at(1))).toBe(false);
    expect(offered(at(4), 'SF1')).toBe(false);
    expect(offered(at(4, { isJuryVoting: true }))).toBe(false);
    // Nobody who waits can reach the leader.
    expect(
      canShowContendersByHand(at(4), { viewedStageId: null }, (stage) =>
        getContenders(stage, undefined, () => 0),
      ),
    ).toBe(false);
  });

  it('not on an undo, nor when many are done at once', () => {
    expect(isContendersMoment(at(2), at(3), contendersOf)).toBe(false);
    expect(isContendersMoment(at(9), at(3), contendersOf)).toBe(false);
  });
});

/** Every real final with a jury and a televote reveal, in both orders. */
describe('the real finals since 2016', () => {
  const YEARS = [2016, 2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025, 2026];

  it.each(
    YEARS.flatMap((year) => [
      [year, 'jury'] as const,
      [year, 'televote'] as const,
    ]),
  )('%s, lowest %s points first: a few, with the winner', (year, order) => {
    const file = path.join(
      __dirname,
      `../../public/data/history/esc-${year}.json`,
    );
    const { rounds } = JSON.parse(readFileSync(file, 'utf8'));
    const round = rounds.find((r: { stage: string }) => r.stage === 'GF');
    const entries: { code: string; running: number; place: number }[] = [
      ...round.entries,
    ].sort((a, b) => a.running - b.running);
    const sumOf = (channel: 'jury' | 'televote') => {
      const sums: Record<string, number> = {};

      Object.values<Record<string, number>>(round.ballots[channel]).forEach(
        (ballot) =>
          Object.entries(ballot).forEach(([code, points]) => {
            sums[code] = (sums[code] ?? 0) + points;
          }),
      );

      return (code: string) => sums[code] ?? 0;
    };
    const jury = sumOf('jury');
    const televote = sumOf('televote');
    const max = () => 12 * (Object.keys(round.ballots.televote).length - 1);
    const contendersOf = (stage: EventStage) =>
      getContenders(stage, undefined, max);
    let stage = final(entries.map(({ code }) => entry(code, jury(code))));
    const found: string[][] = [];
    const by = order === 'jury' ? jury : televote;

    [...entries]
      .sort((a, b) => by(a.code) - by(b.code))
      .forEach(({ code }) => {
        const next = {
          ...stage,
          countries: stage.countries.map((country) =>
            country.code === code
              ? entry(code, jury(code) + televote(code), true, televote(code))
              : country,
          ),
        };

        if (isContendersMoment(stage, next, contendersOf)) {
          found.push(contendersOf(next).map((contender) => contender.code));
        }
        stage = next;
      });

    expect(found).toHaveLength(1);
    // Switzerland is so far ahead by then that 444 points don't reach it.
    expect(found[0]).toHaveLength(
      year === 2024 && order === 'televote' ? 3 : 4,
    );
    expect(found[0]).toContain(entries.find(({ place }) => place === 1)!.code);
  });
});
