import { beforeAll, describe, expect, it, vi } from 'vitest';

import {
  Country,
  EventStage,
  QualifierTarget,
  StageVotingMode,
  VotingCountry,
} from '../../models';
import { useGeneralStore } from '../generalStore';
import { useScoreboardStore } from '../scoreboardStore';

import { ensureScoreboardEngine } from './engineLoader';
import { simulateStages } from './simulate';

/*
 * Golden tests: the board, given its votes one voter at a time (the store's
 * own actions, as the At random buttons give them), and the engine, given the
 * same votes at once, end every stage with the same totals, the same
 * qualifiers and lineups, and the same winner.
 */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', async (importOriginal) => {
  const actual = await importOriginal<object>();
  const noop = vi.fn();

  return Object.fromEntries(Object.keys(actual).map((key) => [key, noop]));
});

const { JURY_AND_TELEVOTE, TELEVOTE_ONLY, JURY_ONLY, COMBINED } =
  StageVotingMode;

const entry = (code: string): Country => ({
  code,
  name: code,
  juryPoints: 0,
  televotePoints: 0,
  points: 0,
  lastReceivedPoints: null,
});

const voters = (codes: string[]): VotingCountry[] =>
  codes.map((code) => ({ code, name: code, flag: '' } as VotingCountry));

const codes = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);

const stage = (
  id: string,
  order: number,
  votingMode: StageVotingMode,
  entries: string[],
  voterCodes: string[],
  qualifiesTo?: QualifierTarget[],
): EventStage => ({
  id,
  name: id,
  order,
  votingMode,
  countries: entries.map(entry),
  votingCountries: voters(voterCodes),
  runningOrder: entries,
  isOver: false,
  isJuryVoting: votingMode !== TELEVOTE_ONLY,
  qualifiesTo,
});

/** Runs the show on the board, stage by stage, as the At random buttons do. */
const runOnTheBoard = async (stages: EventStage[]) => {
  const store = useScoreboardStore.getState();

  store.setEventStages(stages);
  await store.startEvent();

  for (let guard = 0; guard < 20; guard += 1) {
    let current = useScoreboardStore.getState().getCurrentStage()!;

    if (current.isJuryVoting) {
      useScoreboardStore.getState().finishJuryVotingRandomly();
      current = useScoreboardStore.getState().getCurrentStage()!;
    }
    if (!current.isOver) {
      useScoreboardStore.getState().finishTelevoteVotingRandomly();
    }

    const state = useScoreboardStore.getState();
    const next = state.getNextStage();

    if (!next) break;
    state.prepareForNextStage();
    await state.continueToNextPhase();
  }

  const { eventStages, predefinedVotes, winnerCountry } =
    useScoreboardStore.getState();

  return { eventStages, predefinedVotes, winnerCountry };
};

/** What the two runs must agree on, stage by stage. */
const outcome = (stages: EventStage[]) =>
  Object.fromEntries(
    stages.map((s) => [
      s.id,
      {
        isOver: s.isOver,
        lineup: s.countries.map((c) => c.code).sort(),
        runningOrder: s.runningOrder,
        points: Object.fromEntries(
          s.countries.map((c) => [
            c.code,
            [c.juryPoints, c.televotePoints, c.points],
          ]),
        ),
        qualified: s.countries
          .filter((c) => c.qualifiedFromStageIds?.includes(s.id))
          .map((c) => c.code)
          .sort(),
      },
    ]),
  );

const expectSameShow = async (stages: EventStage[], runs = 12) => {
  for (let run = 0; run < runs; run += 1) {
    const board = await runOnTheBoard(stages);
    const engine = simulateStages(stages, board.predefinedVotes, {
      fromStageId: stages[0].id,
      votesFor: () => {
        throw new Error('every stage has the board’s votes');
      },
    });

    expect(outcome(engine.stages)).toEqual(outcome(board.eventStages));
    expect(engine.winner?.code).toBe(board.winnerCountry?.code);
  }
};

describe('the engine and the board reach the same show', () => {
  beforeAll(async () => {
    useGeneralStore.setState((s) => ({
      settings: { ...s.settings, enablePredefinedVotes: false },
    }));
    await ensureScoreboardEngine();
  });

  it('two semi-finals and a final with pre-qualifiers', async () => {
    const sf1 = codes('A', 15);
    const sf2 = codes('B', 15);
    const big = codes('Q', 5);
    const everyone = [...sf1, ...sf2, ...big];

    await expectSameShow([
      stage(
        'SF1',
        0,
        JURY_AND_TELEVOTE,
        sf1,
        [...sf1, 'Q1', 'Q2', 'WW'],
        [{ targetStageId: 'GF', amount: 10 }],
      ),
      stage(
        'SF2',
        1,
        JURY_AND_TELEVOTE,
        sf2,
        [...sf2, 'Q3', 'Q4', 'Q5'],
        [{ targetStageId: 'GF', amount: 10 }],
      ),
      stage('GF', 2, JURY_AND_TELEVOTE, big, [...everyone, 'WW']),
    ]);
  });

  it('five heats, a second chance and a final, by places', async () => {
    const heats = [0, 1, 2, 3, 4].map((h) => codes(`H${h}x`, 6));
    const everyone = heats.flat();

    await expectSameShow([
      ...heats.map((entries, h) =>
        stage(`H${h}`, h, TELEVOTE_ONLY, entries, entries, [
          { targetStageId: 'GF', amount: 0, minRank: 1, maxRank: 2 },
          { targetStageId: 'SC', amount: 0, minRank: 3, maxRank: 4 },
        ]),
      ),
      stage('SC', 5, JURY_ONLY, [], everyone, [
        { targetStageId: 'GF', amount: 4 },
      ]),
      stage('GF', 6, JURY_AND_TELEVOTE, [], everyone),
    ]);
  });

  it('a combined semi-final and a jury-only final', async () => {
    const semi = codes('C', 12);

    await expectSameShow([
      stage('SF1', 0, COMBINED, semi, semi, [
        { targetStageId: 'GF', amount: 6 },
      ]),
      stage('GF', 1, JURY_ONLY, codes('P', 2), semi),
    ]);
  });

  it('a grand final alone', async () => {
    const final = codes('F', 26);

    await expectSameShow([
      stage('GF', 0, JURY_AND_TELEVOTE, final, [...final, 'WW']),
    ]);
  });
});
