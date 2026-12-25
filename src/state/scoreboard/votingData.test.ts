import { describe, expect, it } from 'vitest';

import { Country, StageVotingMode } from '../../models';
import { createRng, shuffle } from '../allocationDraw/rng';

import type { StageVotes, Vote } from './types';
import {
  buildVoterVotingData,
  clampJurySize,
  combineJurors,
  createVotingDataCache,
  defaultJurySize,
  drawJurors,
  rankedSongs,
  stageEntriesInOrder,
  VoterVotingData,
} from './votingData';

const CODES = [
  'NO',
  'LU',
  'EE',
  'IL',
  'LT',
  'ES',
  'UA',
  'GB',
  'AT',
  'IS',
  'LV',
  'NL',
  'FI',
  'IT',
  'PL',
  'DE',
  'GR',
  'AM',
  'CH',
  'MT',
  'PT',
  'DK',
  'SE',
  'FR',
  'AL',
  'HR',
  'BE',
  'CY',
];
const VOTERS_ONLY = ['AZ', 'GE', 'RS', 'SI', 'SM', 'WW'];
const TOP10 = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];

const vote = (countryCode: string, points: number, index = 0): Vote => ({
  countryCode,
  points,
  pointsId: index,
  showDouzePointsAnimation: points === 12,
});

/** A ballot giving `values` to `codes`, in order. */
const ballotOf = (codes: readonly string[], values = TOP10): Vote[] =>
  codes
    .slice(0, values.length)
    .map((code, index) => vote(code, values[index], index));

const country = (code: string): Country =>
  ({
    code,
    name: code,
    flag: '',
    juryPoints: 0,
    televotePoints: 0,
    points: 0,
    lastReceivedPoints: null,
  } as Country);

/** Board points that match the ballots, as after a finished stage. */
const withBoardPoints = (
  entries: readonly string[],
  votes: Partial<StageVotes>,
  mode: StageVotingMode,
): Country[] => {
  const sum = (ballots?: Record<string, Vote[]>) => {
    const out = new Map<string, number>();

    Object.entries(ballots ?? {}).forEach(([voter, list]) =>
      list.forEach(({ countryCode, points }) => {
        if (countryCode !== voter)
          out.set(countryCode, (out.get(countryCode) ?? 0) + points);
      }),
    );

    return out;
  };
  const jury = sum(votes.jury);
  const tele = sum(votes.televote);
  const comb = sum(votes.combined);

  return entries.map((code) => {
    const c = country(code);

    c.juryPoints = jury.get(code) ?? 0;
    c.televotePoints = tele.get(code) ?? 0;
    c.points =
      mode === StageVotingMode.COMBINED
        ? comb.get(code) ?? 0
        : c.juryPoints + c.televotePoints;

    return c;
  });
};

type Stage = Parameters<typeof buildVoterVotingData>[0]['stage'];

/** A finished Jury and televote stage with random ballots from every voter. */
const randomStage = (
  seed: string,
  size: number,
  values: number[] = TOP10,
  repeat = false,
) => {
  const random = createRng(seed);
  const entries = CODES.slice(0, size);
  const voters = [...entries, ...VOTERS_ONLY];
  const draw = (voter: string) => {
    const others = shuffle(
      entries.filter((code) => code !== voter),
      random,
    );

    if (!repeat) return ballotOf(others, values);

    // Several points to one entry: some songs come back.
    return values.map((points, index) =>
      vote(others[random() < 0.3 ? 0 : index % others.length], points, index),
    );
  };
  const votes: Partial<StageVotes> = { jury: {}, televote: {} };

  voters.forEach((voter) => {
    if (voter !== 'WW') votes.jury![voter] = draw(voter);
    votes.televote![voter] = draw(voter);
  });

  const stage: Stage = {
    id: `GF-${seed}`,
    votingMode: StageVotingMode.JURY_AND_TELEVOTE,
    countries: withBoardPoints(
      entries,
      votes,
      StageVotingMode.JURY_AND_TELEVOTE,
    ),
    runningOrder: entries,
  };

  return { stage, votes, entries, voters };
};

const juryOrder = (data: VoterVotingData) =>
  data.rows
    .filter((row) => row.jury?.rank !== null && row.jury?.rank !== undefined)
    .sort((a, b) => a.jury!.rank! - b.jury!.rank!)
    .map((row) => row.code);

const isOrderOf = (places: number[]) =>
  [...places].sort((a, b) => a - b).every((place, i) => place === i + 1);

describe('rankedSongs', () => {
  it('orders a ballot by its points', () => {
    expect(rankedSongs(ballotOf(['A', 'B', 'C'], [12, 10, 8]))).toEqual([
      'A',
      'B',
      'C',
    ]);
  });

  it('adds up several points to one entry, ties to the higher award', () => {
    const ballot = [vote('A', 6), vote('B', 12), vote('A', 6), vote('C', 10)];

    // A: 12 from two 6s, B: one 12 -> B first (higher single award)
    expect(rankedSongs(ballot)).toEqual(['B', 'A', 'C']);
  });

  it('keeps the ballot order for equal awards and skips the voter', () => {
    const ballot = [vote('A', 1), vote('X', 5), vote('B', 1)];

    expect(rankedSongs(ballot, 'X')).toEqual(['A', 'B']);
  });
});

describe('jurors', () => {
  it('combine with the EBU weights, ties to the jury ranking', () => {
    expect(combineJurors([['A', 'B', 'C']], ['C', 'B', 'A'])).toEqual([
      'A',
      'B',
      'C',
    ]);
    expect(
      combineJurors(
        [
          ['A', 'B'],
          ['B', 'A'],
        ],
        ['B', 'A'],
      ),
    ).toEqual(['B', 'A']);
  });

  it('fall back to copying the ranking and stay consistent', () => {
    const order = CODES.slice(0, 20);
    const target = order.slice(0, 10);
    const draw = drawJurors({
      order,
      target,
      size: 7,
      key: 'fallback',
      agreement: 0.0001,
      maxSwaps: 0,
    });

    expect(draw.fallbacks).toBe(3);
    expect(draw.copied).toBe(true);
    expect(combineJurors(draw.jurors, order).slice(0, 10)).toEqual(target);
  });
});

describe('buildVoterVotingData', () => {
  const systems: [string, number[], boolean][] = [
    ['top ten', TOP10, false],
    ['top five', [5, 4, 3, 2, 1], false],
    ['top twelve', [15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0.5], false],
    ['several points to one entry', TOP10, true],
  ];

  it.each(systems)(
    'gives back the jury ballot in order (%s)',
    (_, values, repeat) => {
      for (let run = 0; run < 40; run += 1) {
        const size = 10 + (run % 18);
        const jurySize = 1 + (run % 10);
        const { stage, votes, voters } = randomStage(
          `${values.length}:${repeat}:${run}`,
          size,
          values,
          repeat,
        );
        const voter = voters[run % voters.length];

        if (voter === 'WW') continue;
        const data = buildVoterVotingData({
          stage,
          votes,
          voterCode: voter,
          jurySize,
        });
        const target = rankedSongs(votes.jury![voter], voter);

        expect(data.channels.jury).toBe('ok');
        expect(juryOrder(data).slice(0, target.length)).toEqual(target);
        expect(data.jurySize).toBe(jurySize);
      }
    },
  );

  it('ranks every candidate once, never the voter or a withdrawn entry', () => {
    const { stage, votes, entries } = randomStage('shape', 20);
    const withdrawn = {
      ...stage,
      withdrawals: [
        { code: entries[3], label: 'withdrawn' as const, votes: true },
      ],
    };
    const data = buildVoterVotingData({
      stage: withdrawn,
      votes,
      voterCode: 'NO',
      jurySize: 7,
    });
    const codes = data.rows.map((row) => row.code);

    expect(codes).not.toContain('NO');
    expect(codes).not.toContain(entries[3]);
    expect(codes).toEqual(
      stageEntriesInOrder(withdrawn).filter((c) => c !== 'NO'),
    );
    for (let juror = 0; juror < 7; juror += 1) {
      expect(isOrderOf(data.rows.map((row) => row.jurors![juror]))).toBe(true);
    }
    expect(isOrderOf(data.rows.map((row) => row.jury!.rank!))).toBe(true);
    expect(isOrderOf(data.rows.map((row) => row.televote!.rank!))).toBe(true);
  });

  it('gives a juror its own ballot, never country jurors inside it', () => {
    // A national final's jury of jurors (docs/jurors.md) and a home televote.
    const entries = CODES.slice(0, 10);
    const random = createRng('jurors');
    const votes: Partial<StageVotes> = { jury: {}, televote: {} };

    ['juror-1', 'juror-2', 'juror-3'].forEach((juror) => {
      votes.jury![juror] = ballotOf(shuffle([...entries], random));
    });
    votes.televote!.SE = ballotOf(shuffle([...entries], random));
    const stage: Stage = {
      id: 'F',
      votingMode: StageVotingMode.JURY_AND_TELEVOTE,
      countries: withBoardPoints(
        entries,
        votes,
        StageVotingMode.JURY_AND_TELEVOTE,
      ),
      runningOrder: entries,
      voterChannels: { SE: 'televote' },
    };
    const data = buildVoterVotingData({
      stage,
      votes,
      voterCode: 'juror-2',
      jurySize: 7,
    });

    expect(data.channels.jury).toBe('ok');
    expect(data.channels.televote).toBe('notVoting');
    expect(data.jurySize).toBe(0);
    expect(data.rows.every((row) => row.jurors === null)).toBe(true);
    expect(juryOrder(data).slice(0, 10)).toEqual(
      rankedSongs(votes.jury!['juror-2'], 'juror-2'),
    );
  });

  it('with one juror, Juror A is the jury rank', () => {
    const { stage, votes } = randomStage('one', 24);
    const data = buildVoterVotingData({
      stage,
      votes,
      voterCode: 'IL',
      jurySize: 1,
    });

    data.rows.forEach((row) => expect(row.jurors).toEqual([row.jury!.rank]));
  });

  it('is deterministic, and the jury size only moves the jurors', () => {
    const { stage, votes } = randomStage('determinism', 25);
    const args = { stage, votes, voterCode: 'FI', jurySize: 5 };
    const a = buildVoterVotingData(args);
    const b = buildVoterVotingData(args);
    const seven = buildVoterVotingData({ ...args, jurySize: 7 });
    const target = rankedSongs(votes.jury!.FI, 'FI');

    expect(b).toEqual(a);
    expect(seven.rows.map((row) => row.televote)).toEqual(
      a.rows.map((row) => row.televote),
    );
    expect(juryOrder(seven).slice(0, target.length)).toEqual(target);
    expect(seven.rows[0].jurors).toHaveLength(7);
  });

  it("changes a voter's draws when its ballot changes", () => {
    const { stage, votes } = randomStage('edit', 25);
    const before = buildVoterVotingData({
      stage,
      votes,
      voterCode: 'FI',
      jurySize: 5,
    });
    const ballot = votes.jury!.FI;
    const edited: Partial<StageVotes> = {
      ...votes,
      jury: {
        ...votes.jury,
        // swap the 12 and the 10
        FI: [
          { ...ballot[1], points: 12 },
          { ...ballot[0], points: 10 },
          ...ballot.slice(2),
        ],
      },
    };
    const after = buildVoterVotingData({
      stage: {
        ...stage,
        countries: withBoardPoints(
          stage.countries.map((c) => c.code),
          edited,
          StageVotingMode.JURY_AND_TELEVOTE,
        ),
      },
      votes: edited,
      voterCode: 'FI',
      jurySize: 5,
    });

    expect(after.rows.map((row) => row.jurors)).not.toEqual(
      before.rows.map((row) => row.jurors),
    );
    expect(juryOrder(after).slice(0, 2)).toEqual([
      ballot[1].countryCode,
      ballot[0].countryCode,
    ]);
  });

  it('says when a channel has no rankings, no ballot, or no vote', () => {
    const { stage, votes } = randomStage('states', 20);
    const typedTelevote = {
      ...stage,
      countries: stage.countries.map((c, index) => ({
        ...c,
        televotePoints: c.televotePoints + (index === 0 ? 1 : 0),
      })),
    };

    expect(
      buildVoterVotingData({
        stage: typedTelevote,
        votes,
        voterCode: 'NO',
        jurySize: 5,
      }).channels,
    ).toEqual({ jury: 'ok', televote: 'noRankings' });

    const missing = { ...votes, jury: { ...votes.jury } };

    delete missing.jury!.AZ;
    expect(
      buildVoterVotingData({
        stage: {
          ...stage,
          countries: withBoardPoints(
            stage.countries.map((c) => c.code),
            missing,
            StageVotingMode.JURY_AND_TELEVOTE,
          ),
        },
        votes: missing,
        voterCode: 'AZ',
        jurySize: 5,
      }).channels.jury,
    ).toBe('noBallot');

    const world = buildVoterVotingData({
      stage,
      votes,
      voterCode: 'WW',
      jurySize: 5,
    });

    expect(world.channels).toEqual({ jury: 'notVoting', televote: 'ok' });
    expect(world.jurySize).toBe(0);
    expect(world.rows[0].jurors).toBeNull();
  });

  it('on a real show, only ranks that earned points and no jurors', () => {
    const { stage, votes } = randomStage('real', 25);
    const data = buildVoterVotingData({
      stage,
      votes,
      voterCode: 'NO',
      jurySize: 5,
      realShow: true,
    });

    expect(data.jurySize).toBe(0);
    data.rows.forEach((row) => {
      expect(row.jurors).toBeNull();
      expect(row.jury!.rank !== null).toBe(row.jury!.points > 0);
      expect(row.televote!.rank !== null).toBe(row.televote!.points > 0);
    });
  });

  describe('combined stages', () => {
    const entries = CODES.slice(0, 20);
    const random = createRng('combined');
    const fullOrder = (voter: string) =>
      shuffle(
        entries.filter((code) => code !== voter),
        random,
      );
    const juryFull = fullOrder('SE');
    const teleFull = fullOrder('SE');
    // ranks added: lowest sum first, ties to the televote
    const combinedOrder = juryFull
      .map((code) => ({
        code,
        sum: juryFull.indexOf(code) + teleFull.indexOf(code),
        tele: teleFull.indexOf(code),
      }))
      .sort((a, b) => a.sum - b.sum || a.tele - b.tele)
      .map(({ code }) => code);
    const votes: Partial<StageVotes> = {
      jury: { SE: ballotOf(juryFull) },
      televote: { SE: ballotOf(teleFull) },
      combined: { SE: ballotOf(combinedOrder) },
      fromHalves: true,
      rankingRest: {
        jury: { SE: juryFull.slice(10) },
        televote: { SE: teleFull.slice(10) },
      },
    };
    const stage: Stage = {
      id: 'GF-combined',
      votingMode: StageVotingMode.COMBINED,
      countries: withBoardPoints(entries, votes, StageVotingMode.COMBINED),
      runningOrder: entries,
    };

    it('with halves, shows the ranks that were added', () => {
      const data = buildVoterVotingData({
        stage,
        votes,
        voterCode: 'SE',
        jurySize: 5,
      });
      const rankOf = (channel: 'jury' | 'televote', code: string) =>
        data.rows.find((row) => row.code === code)![channel]!.rank;

      expect(data.layout).toBe('halves');
      // The repair found real jurors, not five copies of the ranking.
      expect(
        new Set(data.rows.map((row) => row.jurors!.join(','))).size,
      ).toBeGreaterThan(1);
      expect(data.rows.some((row) => new Set(row.jurors).size > 1)).toBe(true);
      expect(data.channels).toEqual({
        jury: 'ok',
        televote: 'ok',
        combined: 'ok',
      });
      expect(data.jurySize).toBe(5);
      juryFull.forEach((code, index) =>
        expect(rankOf('jury', code)).toBe(index + 1),
      );
      teleFull.forEach((code, index) =>
        expect(rankOf('televote', code)).toBe(index + 1),
      );
    });

    it('without halves, shows the ballot alone', () => {
      const direct = { combined: votes.combined };
      const data = buildVoterVotingData({
        stage: {
          ...stage,
          countries: withBoardPoints(entries, direct, StageVotingMode.COMBINED),
        },
        votes: direct,
        voterCode: 'SE',
        jurySize: 5,
      });

      expect(data.layout).toBe('combined');
      expect(data.channels).toEqual({ combined: 'ok' });
      expect(data.rows[0].jury).toBeUndefined();
      expect(data.rows[0].jurors).toBeNull();
    });
  });

  it('works out a voter fast enough for the tab', () => {
    const { stage, votes, voters } = randomStage('speed', 26);
    const start = performance.now();
    let count = 0;

    voters.forEach((voter) => {
      buildVoterVotingData({ stage, votes, voterCode: voter, jurySize: 10 });
      count += 1;
    });

    // The budget is 5 ms per voter on a phone; CI machines vary.
    expect((performance.now() - start) / count).toBeLessThan(25);
  });

  it('memoizes by voter, jury size and ballots', () => {
    const { stage, votes } = randomStage('cache', 20);
    const cached = createVotingDataCache();
    const args = { stage, votes, voterCode: 'NO', jurySize: 5 };

    expect(cached(args)).toBe(cached(args));
    expect(cached({ ...args, jurySize: 6 })).not.toBe(cached(args));
    expect(cached(args)).toEqual(buildVoterVotingData(args));
  });
});

describe('jury size', () => {
  it('defaults to 7 for Eurovision from 2026, else 5', () => {
    expect(defaultJurySize('esc', '2025')).toBe(5);
    expect(defaultJurySize('esc', '2026')).toBe(7);
    expect(defaultJurySize('esc', 2031)).toBe(7);
    expect(defaultJurySize('jesc', '2026')).toBe(5);
    expect(defaultJurySize('asia', '2026')).toBe(5);
    expect(defaultJurySize(undefined, '2027')).toBe(7);
  });

  it('keeps only whole numbers from 1 to 10', () => {
    expect(clampJurySize(3)).toBe(3);
    expect(clampJurySize(10)).toBe(10);
    expect(clampJurySize(0)).toBeUndefined();
    expect(clampJurySize(11)).toBeUndefined();
    expect(clampJurySize(3.5)).toBeUndefined();
    expect(clampJurySize('7')).toBeUndefined();
    expect(clampJurySize(undefined)).toBeUndefined();
  });
});
