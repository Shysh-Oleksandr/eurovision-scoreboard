import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { runQuickResult } from '@/components/simulation/quickResult/runQuickResult';
import { Country, EventStage, StageVotingMode, VotingCountry } from '@/models';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';
import {
  getWithdrawableStagesOnBoard,
  withdrawEntryOnBoard,
} from '@/state/withdrawEntryOnBoard';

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

const semi = codes('S', 15);
const semi2 = codes('T', 15);
const show = () => [
  stage('SF1', 0, semi, semi, [{ targetStageId: 'GF', amount: 5 }]),
  stage('SF2', 1, semi2, semi2, [{ targetStageId: 'GF', amount: 5 }]),
  stage('GF', 2, ['Q1', 'Q2'], [...semi, ...semi2, 'Q1', 'Q2']),
];

const board = () => useScoreboardStore.getState();
const history = () => useScoreboardStore.temporal.getState();
const stageById = (id: string) => board().eventStages.find((s) => s.id === id)!;
const codesOf = (s: EventStage) => s.countries.map((c) => c.code);

describe('Withdraw or disqualify on the board', () => {
  beforeAll(async () => {
    useGeneralStore.setState((s) => ({
      settings: {
        ...s.settings,
        enablePredefinedVotes: false,
        isPickQualifiersMode: false,
        autoStartPresentation: false,
      },
    }));
    await ensureScoreboardEngine();
  });

  beforeEach(async () => {
    board().setEventStages(show());
    await board().startEvent();
    history().clear();
  });

  it('offers the stages that haven’t started, the final with its pre-qualifiers', () => {
    const stages = getWithdrawableStagesOnBoard(board());

    expect(stages.map((s) => s.id)).toEqual(['SF2', 'GF']);
    expect(codesOf(stages[1])).toEqual(['Q1', 'Q2']);
  });

  it('takes out a qualifier before Continue, the next in line in its place, as one undo step', async () => {
    await runQuickResult('stage');
    history().clear();

    const preview = getWithdrawableStagesOnBoard(board()).find(
      (s) => s.id === 'GF',
    )!;
    const qualifier = preview.countries.find((c) => c.code.startsWith('S'))!;
    const before = board().eventStages;

    const result = withdrawEntryOnBoard({
      stageId: 'GF',
      code: qualifier.code,
      label: 'disqualified',
      replace: true,
      votes: true,
    });

    expect(result?.replacement?.code).toMatch(/^S/);

    const gf = stageById('GF');

    expect(codesOf(gf)).toHaveLength(7);
    expect(codesOf(gf)).not.toContain(qualifier.code);
    expect(codesOf(gf)).toContain(result!.replacement!.code);
    expect(gf.withdrawals?.[0]).toMatchObject({
      code: qualifier.code,
      label: 'disqualified',
      fromStageId: 'SF1',
    });
    expect(history().pastStates).toHaveLength(1);

    expect(result!.undo()).toBe(true);
    expect(board().eventStages).toBe(before);
  });

  it('keeps the place filled through the rest of the show', async () => {
    await runQuickResult('stage');

    const qualifier = getWithdrawableStagesOnBoard(board())
      .find((s) => s.id === 'GF')!
      .countries.find((c) => c.code.startsWith('S'))!;
    const result = withdrawEntryOnBoard({
      stageId: 'GF',
      code: qualifier.code,
      label: 'withdrawn',
      replace: true,
      votes: false,
    });

    await board().continueToNextPhase();
    await runQuickResult('stage');
    await board().continueToNextPhase();

    const gf = board().getCurrentStage()!;

    expect(gf.id).toBe('GF');
    expect(codesOf(gf)).toHaveLength(12);
    expect(codesOf(gf)).not.toContain(qualifier.code);
    expect(codesOf(gf)).toContain(result!.replacement!.code);
    // Its voters were settled before: it no longer votes.
    expect(gf.votingCountries?.map((v) => v.code)).not.toContain(
      qualifier.code,
    );
  });

  it('isn’t offered in a replay', () => {
    useScoreboardStore.setState({ isReplayingSavedVotes: true });

    expect(getWithdrawableStagesOnBoard(board())).toEqual([]);
    expect(
      withdrawEntryOnBoard({
        stageId: 'GF',
        code: 'Q1',
        label: 'withdrawn',
        replace: false,
        votes: true,
      }),
    ).toBeNull();

    useScoreboardStore.setState({ isReplayingSavedVotes: false });
  });
});
