import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { runQuickResult } from './runQuickResult';

import { Country, EventStage, StageVotingMode, VotingCountry } from '@/models';
import { useGeneralStore } from '@/state/generalStore';
import {
  useQuickResultStore,
  watchQuickResult,
} from '@/state/quickResultStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', async (importOriginal) => {
  const actual = await importOriginal<object>();
  const noop = vi.fn();

  return Object.fromEntries(Object.keys(actual).map((key) => [key, noop]));
});

const entry = (code: string): Country => ({
  code,
  name: code,
  juryPoints: 0,
  televotePoints: 0,
  points: 0,
  lastReceivedPoints: null,
});

const codes = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);

const stage = (
  id: string,
  order: number,
  entries: string[],
  voters: string[],
  qualifiesTo?: EventStage['qualifiesTo'],
): EventStage => ({
  id,
  name: id,
  order,
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  countries: entries.map(entry),
  votingCountries: voters.map(
    (code) => ({ code, name: code, flag: '' } as VotingCountry),
  ),
  runningOrder: entries,
  isOver: false,
  isJuryVoting: true,
  qualifiesTo,
});

// Enough entries for every voter's ten marks.
const semi = codes('S', 15);
const semi2 = codes('T', 15);
const show = () => [
  stage('SF1', 0, semi, semi, [{ targetStageId: 'GF', amount: 5 }]),
  stage('SF2', 1, semi2, semi2, [{ targetStageId: 'GF', amount: 5 }]),
  stage('GF', 2, ['Q1', 'Q2'], [...semi, ...semi2, 'Q1', 'Q2']),
];

const board = () => useScoreboardStore.getState();
const history = () => useScoreboardStore.temporal.getState();
const totals = (s: EventStage | undefined) =>
  s?.countries.map((c) => [c.code, c.points]);

describe('Quick result', () => {
  beforeAll(async () => {
    useGeneralStore.setState((s) => ({
      settings: { ...s.settings, enablePredefinedVotes: false },
    }));
    await ensureScoreboardEngine();
  });

  beforeEach(async () => {
    board().setEventStages(show());
    await board().startEvent();
    history().clear();
  });

  it('ends the stage on the board, keeping the votes already given', async () => {
    board().givePredefinedJuryPoint();
    const firstAward = board()
      .getCurrentStage()!
      .countries.find((c) => c.points > 0)!;

    await runQuickResult('stage');

    const sf1 = board().getCurrentStage()!;

    expect(sf1.id).toBe('SF1');
    expect(sf1.isOver).toBe(true);
    expect(
      sf1.countries.find((c) => c.code === firstAward.code)!.points,
    ).toBeGreaterThanOrEqual(firstAward.points);
    expect(board().showQualificationResults).toBe(true);
  });

  it('runs every stage left to the winner', async () => {
    await runQuickResult('contest');

    const { currentStageId, winnerCountry, eventStages } = board();
    const gf = eventStages.find((s) => s.id === 'GF')!;

    expect(currentStageId).toBe('GF');
    expect(gf.isOver).toBe(true);
    // The pre-qualifiers and each semi's five qualifiers.
    expect(gf.countries).toHaveLength(12);
    expect(winnerCountry?.points).toBe(
      Math.max(...gf.countries.map((c) => c.points)),
    );
  });

  it('is one step for Undo, back to where the board was', async () => {
    board().givePredefinedJuryPoint();
    const steps = history().pastStates.length;
    const sf1Before = totals(board().getCurrentStage());

    await runQuickResult('contest');

    expect(history().pastStates).toHaveLength(steps + 1);
    history().undo();
    expect(board().currentStageId).toBe('SF1');
    expect(totals(board().getCurrentStage())).toEqual(sf1Before);
    expect(useQuickResultStore.getState().watchable).toBeNull();
  });

  it('is one step for Undo for a stage too, and no more', async () => {
    const steps = history().pastStates.length;

    await runQuickResult('stage');

    expect(history().pastStates).toHaveLength(steps + 1);
    history().undo();
    expect(board().getCurrentStage()!.isOver).toBe(false);
    expect(history().pastStates).toHaveLength(steps);
  });

  it('watches the same votes, so the show ends the same way', async () => {
    await runQuickResult('contest');
    const winner = board().winnerCountry?.code;
    const finalTotals = totals(board().eventStages.find((s) => s.id === 'GF'));

    watchQuickResult();

    expect(board().currentStageId).toBe('SF1');
    expect(board().getCurrentStage()!.isOver).toBe(false);
    // The stages after it start over unprepared: their qualifiers come again.
    expect(
      board().eventStages.find((s) => s.id === 'SF2')!.isPreparedForNextStage,
    ).toBeFalsy();
    expect(useGeneralStore.getState().presentationSettings.isPresenting).toBe(
      true,
    );

    // Played out on the board with the votes it kept.
    useGeneralStore.getState().setPresentationSettings({ isPresenting: false });
    await runQuickResult('contest');

    expect(board().winnerCountry?.code).toBe(winner);
    expect(totals(board().eventStages.find((s) => s.id === 'GF'))).toEqual(
      finalTotals,
    );
  });
});
