import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { act, cleanup, renderHook } from '@testing-library/react';

import {
  cancelLowerPointsList,
  closeLowerPointsList,
  giveWholeVoteListFirst,
  isLowerPointsListOpen,
  useLowerPointsListStore,
} from './store';

import { setBoardScreen as setLowerPointsScreen } from '@/boardScreens/store';
import { usePresentationLoop } from '@/components/presentationPanel/usePresentationLoop';
import { useRandomActions } from '@/components/simulation/columnLayout/useRandomActions';
import { useVoterInfo } from '@/components/simulation/columnLayout/useVoterInfo';
import { useSimulationActions } from '@/components/simulation/hooks/useSimulationActions';
import { Country, EventStage, StageVotingMode, VotingCountry } from '@/models';
import { playHaptic } from '@/native/haptics';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { playThemeSoundPointsAwardedIfNonDouze } from '@/theme/playThemeSound';

/*
 * The list's sequence (docs/lower-points-list.md §3) on the real store: what
 * is given when, and that nothing is given twice or lost.
 */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', async (importOriginal) => {
  const actual = await importOriginal<object>();

  return Object.fromEntries(Object.keys(actual).map((key) => [key, vi.fn()]));
});
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/hooks/useConfirmation', () => ({
  useConfirmation: () => ({ confirm: vi.fn() }),
}));

const ENTRIES = Array.from({ length: 14 }, (_, i) => `E${i}`);

const final = (votingMode = StageVotingMode.JURY_AND_TELEVOTE): EventStage => ({
  id: 'GF',
  name: 'Final',
  order: 0,
  votingMode,
  isLastStage: true,
  countries: ENTRIES.map(
    (code): Country => ({
      code,
      name: code,
      juryPoints: 0,
      televotePoints: 0,
      points: 0,
      lastReceivedPoints: null,
    }),
  ),
  votingCountries: ['V1', 'V2', 'V3'].map(
    (code) => ({ code, name: code, flag: '' } as VotingCountry),
  ),
  runningOrder: ENTRIES,
  isOver: false,
  isJuryVoting: true,
});

const board = () => useScoreboardStore.getState();
const cursor = () => [board().votingCountryIndex, board().votingPointsIndex];
const given = () =>
  board()
    .getCurrentStage()!
    .countries.reduce((sum, c) => sum + c.points, 0);
const totals = () =>
  Object.fromEntries(
    board()
      .getCurrentStage()!
      .countries.map((c) => [c.code, c.juryPoints]),
  );
/** The jury totals the drawn ballots add up to. */
const expectedTotals = (channel: 'jury' | 'combined' = 'jury') => {
  const sums = Object.fromEntries(ENTRIES.map((code) => [code, 0]));

  Object.values(board().predefinedVotes.GF[channel] ?? {})
    .flat()
    .forEach((vote) => {
      sums[vote.countryCode] += vote.points;
    });

  return sums;
};
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

const start = async (votingMode?: StageVotingMode) => {
  board().setEventStages([final(votingMode)]);
  await board().startEvent();
  useScoreboardStore.temporal.getState().clear();
  vi.useFakeTimers();
  vi.clearAllMocks();
};

beforeAll(async () => {
  await ensureScoreboardEngine();
});

beforeEach(() => {
  setLowerPointsScreen(true);
  useGeneralStore.getState().setSettings({
    enablePredefinedVotes: false,
    isPickQualifiersMode: false,
    juryPointsReveal: 'list',
    // The list alone; with the intro before it: voteIntro/store.test.ts.
    // The first step of a final otherwise.
    flagParade: 'off',
    voteIntro: 'off',
    // A new leader holds a presentation up: votePopups/store.test.ts.
    votePopups: 'off',
  });
  useGeneralStore.getState().setPresentationSettings({
    isPresenting: false,
    presentationSpeedSeconds: 5,
  });
});

afterEach(() => {
  cleanup();
  cancelLowerPointsList();
  vi.useRealTimers();
});

describe('Random’s whole vote, list first', () => {
  it('shows the list, lands the points, then gives the 12 by itself', async () => {
    await start();
    giveWholeVoteListFirst();

    expect(isLowerPointsListOpen()).toBe(true);
    expect(given()).toBe(0);

    pass(5000);
    expect(isLowerPointsListOpen()).toBe(true);
    pass(300);
    expect(isLowerPointsListOpen()).toBe(false);
    expect(cursor()).toEqual([0, 9]);
    expect(given()).toBe(46);

    pass(2900);
    expect(given()).toBe(46);
    pass(300);
    expect(cursor()).toEqual([1, 0]);
    expect(given()).toBe(58);

    // One press, one vote.
    pass(60_000);
    expect(given()).toBe(58);
  });

  it('plays the points’ sound and haptic once, as the list opens', async () => {
    await start();
    giveWholeVoteListFirst();

    expect(playThemeSoundPointsAwardedIfNonDouze).toHaveBeenCalledOnce();
    expect(playHaptic).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'pointsFlurry' }),
    );

    closeLowerPointsList();
    expect(playThemeSoundPointsAwardedIfNonDouze).toHaveBeenCalledOnce();
    expect(playHaptic).toHaveBeenCalledOnce();
  });

  it.each([
    [StageVotingMode.JURY_AND_TELEVOTE, 'jury'],
    [StageVotingMode.COMBINED, 'combined'],
    [StageVotingMode.JURY_ONLY, 'jury'],
  ] as const)(
    'gives the drawn votes, all of them (%s)',
    async (mode, channel) => {
      await start(mode);
      const expected = expectedTotals(channel);

      for (let voter = 0; voter < 3; voter += 1) {
        giveWholeVoteListFirst();
        pass(9000);
      }

      expect(totals()).toEqual(expected);
      expect(board().getCurrentStage()!.isJuryVoting).toBe(false);
    },
  );

  it('lands the rest of a started vote on the board', async () => {
    await start();
    board().givePredefinedJuryPoint();
    giveWholeVoteListFirst();

    expect(isLowerPointsListOpen()).toBe(false);
    expect(cursor()).toEqual([0, 9]);
    pass(3000);
    expect(cursor()).toEqual([1, 0]);
  });

  it('gives the points grouped where there’s no list (classic layout)', async () => {
    await start();
    setLowerPointsScreen(false);
    giveWholeVoteListFirst();

    expect(cursor()).toEqual([0, 9]);
    pass(60_000);
    expect(cursor()).toEqual([0, 9]);
  });
});

describe('the Jury points setting and the whole vote button', () => {
  const pressWholeVote = () => {
    const { result } = renderHook(() => useRandomActions(useVoterInfo()));

    act(() => result.current.find((action) => action.id === 'voter')!.run());
  };

  it.each([
    ['individual', false, [1, 0]],
    ['grouped', false, [0, 9]],
    ['list', true, [0, 0]],
  ] as const)('%s', async (juryPointsReveal, opensList, after) => {
    await start();
    useGeneralStore.getState().setSettings({ juryPointsReveal });
    pressWholeVote();

    expect(isLowerPointsListOpen()).toBe(opensList);
    expect(cursor()).toEqual(after);
  });
});

describe('the vote changes under the list', () => {
  it('undo only takes the list away', async () => {
    await start();
    const { result } = renderHook(() => useSimulationActions());

    act(() => giveWholeVoteListFirst());
    expect(result.current.canUndo).toBe(true);
    act(() => result.current.undo());

    expect(isLowerPointsListOpen()).toBe(false);
    pass(60_000);
    expect(given()).toBe(0);
  });

  it('undo after the points landed calls off the 12', async () => {
    await start();
    const { result } = renderHook(() => useSimulationActions());

    act(() => giveWholeVoteListFirst());
    act(() => closeLowerPointsList());
    act(() => result.current.undo());

    expect(given()).toBe(0);
    pass(60_000);
    expect(given()).toBe(0);
  });

  it('a country tapped gets the 12, and no other does', async () => {
    await start();
    giveWholeVoteListFirst();
    closeLowerPointsList();
    pass(500);

    const free = board()
      .getCurrentStage()!
      .countries.find((c) => c.lastReceivedPoints === null)!;

    board().giveJuryPoints(free.code);
    pass(60_000);

    expect(cursor()).toEqual([1, 0]);
    expect(given()).toBe(58);
  });

  it('All juries closes it and gives everything', async () => {
    await start();
    const expected = expectedTotals();

    giveWholeVoteListFirst();
    board().finishJuryVotingRandomly();

    expect(isLowerPointsListOpen()).toBe(false);
    pass(60_000);
    expect(totals()).toEqual(expected);
  });

  it('leaving takes it away', async () => {
    await start();
    giveWholeVoteListFirst();
    board().leaveEvent();

    expect(isLowerPointsListOpen()).toBe(false);
  });
});

describe('presentations', () => {
  const present = (isPresenting: boolean) =>
    act(() =>
      useGeneralStore.getState().setPresentationSettings({ isPresenting }),
    );

  it.each([5, 7.5])(
    'runs the whole jury vote by itself (speed %s)',
    async (speed) => {
      await start();
      const expected = expectedTotals();
      let lists = 0;
      const stop = useLowerPointsListStore.subscribe((now, before) => {
        if (now.list && !before.list) lists += 1;
      });

      useGeneralStore
        .getState()
        .setPresentationSettings({ presentationSpeedSeconds: speed });
      renderHook(() => usePresentationLoop());
      present(true);

      for (
        let s = 0;
        s < 120 && board().getCurrentStage()!.isJuryVoting;
        s += 1
      ) {
        pass(500);
      }

      stop();
      expect(lists).toBe(3);
      expect(totals()).toEqual(expected);
    },
  );

  it('keeps the list up while paused and goes on from it', async () => {
    await start();
    renderHook(() => usePresentationLoop());
    present(true);
    pass(2000);
    expect(isLowerPointsListOpen()).toBe(true);

    present(false);
    pass(60_000);
    expect(isLowerPointsListOpen()).toBe(true);
    expect(given()).toBe(0);

    present(true);
    pass(6000);
    expect(isLowerPointsListOpen()).toBe(false);
    expect(given()).toBe(46);
    pass(2600);
    expect(given()).toBe(58);
  });

  it('takes over a list and a 12 that Random started', async () => {
    await start();
    renderHook(() => usePresentationLoop());
    giveWholeVoteListFirst();
    present(true);
    pass(5400);
    expect(given()).toBe(46);
    pass(2600);
    expect(given()).toBe(58);
    present(false);
    pass(60_000);
    expect(given()).toBe(58);
  });

  it('gives point by point when asked to', async () => {
    await start();
    useGeneralStore.getState().setSettings({ juryPointsReveal: 'individual' });
    renderHook(() => usePresentationLoop());
    present(true);
    pass(1100);

    expect(isLowerPointsListOpen()).toBe(false);
    expect(cursor()).toEqual([0, 1]);
  });
});
