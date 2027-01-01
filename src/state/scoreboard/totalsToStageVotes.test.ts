import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { PointsItem, StageVotingMode, VotingCountry } from '../../models';

import { DEFAULT_DIASPORA_SETTINGS, resolveDiaspora } from './diaspora';
import {
  computeChannelBudget,
  fitChannelToTotals,
  fitVotesToTotals,
  resolveTargetChannels,
} from './totalsToStageVotes';
import { Vote } from './types';

const pointsSystem: PointsItem[] = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1].map(
  (value, id) => ({ value, id, showDouzePoints: value === 12 }),
);

type Ballots = Record<string, Vote[]>;

const toVotes = (ranking: string[]): Vote[] =>
  pointsSystem.map((item, i) => ({
    countryCode: ranking[i],
    points: item.value,
    pointsId: item.id,
    showDouzePointsAnimation: item.showDouzePoints,
  }));

/** Every voter ranks the countries in the list's order, itself left out. */
const plainBallots = (codes: string[], voters: string[]): Ballots =>
  Object.fromEntries(
    voters.map((voter, v) => {
      const others = codes.filter((code) => code !== voter);

      return [
        voter,
        toVotes(others.map((_, i) => others[(i + v) % others.length])),
      ];
    }),
  );

const totalsOf = (ballots: Ballots, codes: string[]) => {
  const out: Record<string, number> = Object.fromEntries(
    codes.map((code) => [code, 0]),
  );

  Object.values(ballots).forEach((ballot) =>
    ballot.forEach((vote) => {
      out[vote.countryCode] += vote.points;
    }),
  );

  return out;
};

const expectValid = (ballots: Ballots, voters: string[]) => {
  expect(Object.keys(ballots).sort()).toEqual([...voters].sort());
  Object.entries(ballots).forEach(([voter, ballot]) => {
    expect(ballot.map((vote) => vote.pointsId).sort((a, b) => a - b)).toEqual(
      pointsSystem.map((item) => item.id),
    );
    expect(new Set(ballot.map((vote) => vote.countryCode)).size).toBe(10);
    expect(ballot.some((vote) => vote.countryCode === voter)).toBe(false);
  });
};

type HistoryRound = {
  stage: string;
  entries: { code: string }[];
  ballots: Record<string, Record<string, Record<string, number>>>;
};

const realFinal = (year: number): HistoryRound =>
  JSON.parse(
    readFileSync(
      join(process.cwd(), `public/data/history/esc-${year}.json`),
      'utf8',
    ),
  ).rounds.find((round: HistoryRound) => round.stage === 'GF');

describe('fitChannelToTotals', () => {
  const codes = Array.from({ length: 26 }, (_, i) => `C${i}`);
  const voters = [...codes, ...Array.from({ length: 12 }, (_, i) => `V${i}`)];
  const base = plainBallots(codes, voters);

  it('reaches typed totals exactly and lets the rest follow', () => {
    const fitted = fitChannelToTotals({
      ballots: base,
      pointsSystem,
      codes,
      pinned: { C3: 301, C7: 187, C9: 0 },
    });
    const totals = totalsOf(fitted, codes);

    expectValid(fitted, voters);
    expect(totals.C3).toBe(301);
    expect(totals.C7).toBe(187);
    expect(totals.C9).toBe(0);

    // Nobody else pays for all of it.
    const before = totalsOf(base, codes);

    codes
      .filter((code) => !['C3', 'C7', 'C9'].includes(code))
      .forEach((code) => {
        expect(totals[code]).toBeGreaterThan(before[code] * 0.5);
        expect(totals[code]).toBeLessThanOrEqual(before[code] + 2);
      });
  });

  it.each([2016, 2019, 2021, 2022, 2023, 2024, 2025])(
    "gives %i's real totals back when all of them are typed",
    (year) => {
      const round = realFinal(year);
      const entries = round.entries.map((entry) => entry.code);

      ['jury', 'televote'].forEach((channel) => {
        const ballots = round.ballots[channel];
        const pinned: Record<string, number> = Object.fromEntries(
          entries.map((code) => [code, 0]),
        );

        Object.values(ballots).forEach((ballot) =>
          Object.entries(ballot).forEach(([code, points]) => {
            pinned[code] += points;
          }),
        );

        const fitted = fitChannelToTotals({
          ballots: plainBallots(entries, Object.keys(ballots)),
          pointsSystem,
          codes: entries,
          pinned,
        });

        expectValid(fitted, Object.keys(ballots));
        expect(totalsOf(fitted, entries)).toEqual(pinned);
      });
    },
  );

  it('gives them back with friends and rivals too', () => {
    const { affinity } = resolveDiaspora(DEFAULT_DIASPORA_SETTINGS)!;
    const closeness = (voter: string, code: string) =>
      ((affinity[voter]?.[code] ?? 0) / 100) * 3;

    [2016, 2021, 2024, 2025].forEach((year) => {
      const round = realFinal(year);
      const entries = round.entries.map((entry) => entry.code);
      const ballots = round.ballots.televote;
      const pinned: Record<string, number> = Object.fromEntries(
        entries.map((code) => [code, 0]),
      );

      Object.values(ballots).forEach((ballot) =>
        Object.entries(ballot).forEach(([code, points]) => {
          pinned[code] += points;
        }),
      );

      const fitted = fitChannelToTotals({
        ballots: plainBallots(entries, Object.keys(ballots)),
        pointsSystem,
        codes: entries,
        pinned,
        closeness,
      });

      expectValid(fitted, Object.keys(ballots));
      expect(totalsOf(fitted, entries)).toEqual(pinned);
    });
  });

  it('takes points from others before it takes them from a friend', () => {
    const closeness = (voter: string, code: string) =>
      voter === voters[0] && code === 'C3' ? 3 : 0;
    const given = (votes: Vote[]) =>
      votes.find((vote) => vote.countryCode === 'C3')?.points ?? 0;
    const sumOver = (like?: typeof closeness) => {
      let sum = 0;

      for (let seed = 1; seed <= 20; seed += 1) {
        const fitted = fitChannelToTotals({
          ballots: base,
          pointsSystem,
          codes,
          pinned: { C3: Math.round(totalsOf(base, codes).C3 / 2) },
          closeness: like,
          seed,
        });

        sum += given(fitted[voters[0]]);
      }

      return sum;
    };

    expect(given(base[voters[0]])).toBeGreaterThan(0);
    expect(sumOver(closeness)).toBeGreaterThan(sumOver());
  });

  it('changes only as many ballots as a small number needs', () => {
    const before = totalsOf(base, codes);
    const fitted = fitChannelToTotals({
      ballots: base,
      pointsSystem,
      codes,
      pinned: { C3: before.C3 + 5 },
    });
    const changed = voters.filter((voter) =>
      fitted[voter].some(
        (vote) =>
          base[voter].find((old) => old.pointsId === vote.pointsId)!
            .countryCode !== vote.countryCode,
      ),
    );

    expect(totalsOf(fitted, codes).C3).toBe(before.C3 + 5);
    expect(changed.length).toBeLessThan(voters.length / 2);
  });

  it('spreads a big number over the show, not over its first voters', () => {
    const fitted = fitChannelToTotals({
      ballots: base,
      pointsSystem,
      codes,
      pinned: { C3: 220 },
    });
    const give = (list: string[]) =>
      list.reduce(
        (sum, voter) =>
          sum +
          (fitted[voter].find((vote) => vote.countryCode === 'C3')?.points ??
            0),
        0,
      );

    expect(give(voters.slice(0, 19))).toBeGreaterThan(60);
    expect(give(voters.slice(19))).toBeGreaterThan(60);
  });

  it('stops at the most a country can get', () => {
    const fitted = fitChannelToTotals({
      ballots: base,
      pointsSystem,
      codes,
      pinned: { C3: 9999 },
    });

    expectValid(fitted, voters);
    // 38 voters, itself one of them.
    expect(totalsOf(fitted, codes).C3).toBe(37 * 12);
  });

  it('scales numbers that do not add up when every one is typed', () => {
    const before = totalsOf(base, codes);
    const pinned = Object.fromEntries(
      codes.map((code) => [code, before[code] * 2]),
    );
    const totals = totalsOf(
      fitChannelToTotals({ ballots: base, pointsSystem, codes, pinned }),
      codes,
    );

    codes.forEach((code) =>
      expect(Math.abs(totals[code] - before[code])).toBeLessThanOrEqual(1),
    );
  });

  it('gives the same ballots for the same seed', () => {
    const args = { ballots: base, pointsSystem, codes, pinned: { C1: 250 } };

    expect(fitChannelToTotals({ ...args, seed: 7 })).toEqual(
      fitChannelToTotals({ ...args, seed: 7 }),
    );
  });

  it('keeps several points to one entry where the stage allows them', () => {
    const fitted = fitChannelToTotals({
      ballots: { V1: toVotes(codes) },
      pointsSystem,
      codes,
      pinned: { C5: 30 },
      allowMultiple: true,
    });

    expect(totalsOf(fitted, codes).C5).toBe(30);
    expect(fitted.V1).toHaveLength(10);
  });
});

describe('fitVotesToTotals', () => {
  const codes = Array.from({ length: 14 }, (_, i) => `C${i}`);
  const base = {
    jury: plainBallots(codes, codes),
    televote: plainBallots(codes, codes),
  };
  const channels = resolveTargetChannels(
    StageVotingMode.JURY_AND_TELEVOTE,
    pointsSystem,
    pointsSystem,
  );

  it('leaves a channel without a typed number alone', () => {
    const votes = fitVotesToTotals({
      targets: { C2: { jury: 100 } },
      base,
      channels,
      codes,
    });

    expect(totalsOf(votes.jury!, codes).C2).toBe(100);
    expect(votes.televote).toBe(base.televote);
  });

  it('sets a combined stage by its combined ballots', () => {
    expect(
      resolveTargetChannels(
        StageVotingMode.COMBINED,
        pointsSystem,
        pointsSystem,
      ).map(({ channel }) => channel),
    ).toEqual(['combined']);
  });

  it('shares the points left by given weights', () => {
    const rest = Object.fromEntries(
      codes.map((code, i) => [code, { jury: i < 7 ? 90 : 20 }]),
    );
    const totals = totalsOf(
      fitVotesToTotals({ targets: {}, base, channels, codes, weights: rest })
        .jury!,
      codes,
    );

    expect(totals.C0).toBeGreaterThan(totals.C13 * 2);
  });
});

describe('computeChannelBudget', () => {
  const voters = ['A', 'B', 'WW'].map(
    (code) => ({ code, name: code, flag: '' } as VotingCountry),
  );

  it('counts the voters of the channel, and nobody votes for itself', () => {
    const [jury, televote] = resolveTargetChannels(
      StageVotingMode.JURY_AND_TELEVOTE,
      pointsSystem,
      pointsSystem,
    ).map((spec) => computeChannelBudget(spec, voters, 26));

    expect(jury.budget).toBe(2 * 58);
    expect(televote.budget).toBe(3 * 58);
    expect(jury.maxFor('A')).toBe(12);
    expect(jury.maxFor('C')).toBe(24);
  });
});
