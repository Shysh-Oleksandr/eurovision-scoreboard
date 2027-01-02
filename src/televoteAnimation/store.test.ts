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
  getTelevoteAnimationLeftMs,
  hideTelevoteAnimation,
  selectIsTelevotePlaying,
  useHoldsNextCountry,
  useTelevoteAnimationStore,
} from './store';

import { setBoardScreen } from '@/boardScreens/store';
import { usePresentationLoop } from '@/components/presentationPanel/usePresentationLoop';
import { useShownVoter } from '@/components/simulation/columnLayout/useShownVoter';
import { useVoterInfo } from '@/components/simulation/columnLayout/useVoterInfo';
import { Country, EventStage, StageVotingMode, VotingCountry } from '@/models';
import {
  closeQualifiersScreen,
  useQualifiersScreenStore,
} from '@/qualifiersScreen/store';
import { endResults, useResultsStore } from '@/resultsSoFar/store';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { playThemeSound } from '@/theme/playThemeSound';

/*
 * When televote points play the theme's animation, what takes it away and
 * what waits for it (docs/televote-animation.md), on the real store. The
 * theme is ESC 2016's: a row that moves plays for 5.4 s, one that stays 2.2 s.
 */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', async (importOriginal) => {
  const actual = await importOriginal<object>();

  return Object.fromEntries(Object.keys(actual).map((key) => [key, vi.fn()]));
});
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const MOVES_MS = 5400;
const STAYS_MS = 2200;
const ENTRIES = Array.from({ length: 14 }, (_, i) => `E${i}`);

const board = () => useScoreboardStore.getState();
const awards = () => useTelevoteAnimationStore.getState().awards;
const isPlaying = () =>
  selectIsTelevotePlaying(useTelevoteAnimationStore.getState());
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const give = (code: string, points: number) =>
  act(() => board().giveTelevotePoints(code, points));
const settings = (
  values: Parameters<
    ReturnType<typeof useGeneralStore.getState>['setSettings']
  >[0],
) => useGeneralStore.getState().setSettings(values);
const present = (isPresenting: boolean) =>
  act(() =>
    useGeneralStore.getState().setPresentationSettings({ isPresenting }),
  );

const start = async ({
  isLastStage = true,
  count = ENTRIES.length,
}: { isLastStage?: boolean; count?: number } = {}) => {
  const entries = ENTRIES.slice(0, count);
  const stageOf = (id: string, overrides: Partial<EventStage>): EventStage => ({
    id,
    name: id,
    order: 0,
    votingMode: StageVotingMode.TELEVOTE_ONLY,
    isLastStage: true,
    countries: entries.map(
      (code): Country => ({
        code: id === 'S' ? code : `${id}${code}`,
        name: code,
        juryPoints: 0,
        televotePoints: 0,
        points: 0,
        lastReceivedPoints: null,
      }),
    ),
    votingCountries: Array.from(
      { length: 8 },
      (_, i) => ({ code: `V${i}`, name: `V${i}`, flag: '' } as VotingCountry),
    ),
    runningOrder: entries,
    isOver: false,
    isJuryVoting: false,
    ...overrides,
  });

  board().setEventStages(
    isLastStage
      ? [stageOf('S', {})]
      : [
          stageOf('S', {
            isLastStage: false,
            qualifiesTo: [{ targetStageId: 'GF', amount: 2 }],
          }),
          stageOf('GF', { order: 1 }),
        ],
  );
  await board().startEvent();
  useScoreboardStore.temporal.getState().clear();
  vi.useFakeTimers();
};

beforeAll(async () => {
  await ensureScoreboardEngine();
});

beforeEach(() => {
  vi.mocked(playThemeSound).mockClear();
  setBoardScreen(true);
  useGeneralStore.setState({ themeYear: '2016', customTheme: null });
  settings({
    enablePredefinedVotes: false,
    isPickQualifiersMode: false,
    revealTelevoteLowestToHighest: false,
    animateTelevotePoints: true,
    showContenders: false,
    enableFinalReveal: false,
    showQualificationModal: true,
    flagParade: 'off',
  });
  useGeneralStore.getState().setPresentationSettings({
    isPresenting: false,
    presentationSpeedSeconds: 5,
    pauseAfterAnimatedPoints: true,
  });
});

afterEach(() => {
  present(false);
  cleanup();
  endResults();
  closeQualifiersScreen();
  setBoardScreen(false);
  act(() => board().leaveEvent());
  vi.useRealTimers();
});

describe('when it plays', () => {
  it('for points given to one country, until the row is in place', async () => {
    await start();
    give('E3', 57);
    expect(awards()).toEqual({
      E3: { points: 57, moves: true, playMs: MOVES_MS, isUp: true },
    });
    expect(getTelevoteAnimationLeftMs()).toBe(MOVES_MS);

    pass(MOVES_MS - 1);
    expect(isPlaying()).toBe(true);
    pass(1);
    expect(isPlaying()).toBe(false);
    expect(awards()).toEqual({});
    expect(getTelevoteAnimationLeftMs()).toBe(0);
  });

  it('knows a row that keeps its place', async () => {
    await start();
    give('E0', 57);
    expect(awards().E0).toMatchObject({ moves: false, playMs: STAYS_MS });
  });

  it('from the lowest points up too', async () => {
    settings({ revealTelevoteLowestToHighest: true });
    await start();
    act(() => board().giveManualTelevotePointsInRevealMode('E5'));
    // The lowest total can be 0, which plays nothing.
    expect(Object.keys(awards())).toEqual(
      board().getCurrentStage()!.countries[5].televotePoints > 0 ? ['E5'] : [],
    );
  });

  it('not for 0 points, nor with the setting off', async () => {
    await start();
    give('E3', 0);
    expect(isPlaying()).toBe(false);
    settings({ animateTelevotePoints: false });
    give('E4', 12);
    expect(isPlaying()).toBe(false);
  });

  it('not for all countries at once', async () => {
    await start();
    act(() => board().finishTelevoteVotingRandomly());
    expect(board().getCurrentStage()!.isOver).toBe(true);
    expect(isPlaying()).toBe(false);
  });

  it("not for the final reveal's country, but for it on the board", async () => {
    settings({ enableFinalReveal: true });
    await start({ count: 3 });
    give('E0', 20);
    give('E1', 10);
    pass(MOVES_MS);
    give('E2', 30);
    // Kept for the reveal.
    expect(board().pendingFinalRevealTelevote).not.toBeNull();
    expect(isPlaying()).toBe(false);
    act(() => board().commitPendingFinalRevealTelevote());
    expect(board().getCurrentStage()!.isOver).toBe(true);
    expect(isPlaying()).toBe(false);
  });

  it('for the last country without a final reveal', async () => {
    await start({ count: 2 });
    give('E0', 20);
    give('E1', 30);
    expect(board().winnerCountry?.code).toBe('E1');
    expect(awards().E1.moves).toBe(true);
  });
});

describe('what takes it away', () => {
  it('an undo, only its own', async () => {
    await start();
    give('E3', 57);
    pass(1000);
    give('E4', 60);
    act(() => useScoreboardStore.temporal.getState().undo());
    expect(Object.keys(awards())).toEqual(['E3']);
    expect(getTelevoteAnimationLeftMs()).toBe(MOVES_MS - 1000);
    act(() => useScoreboardStore.temporal.getState().undo());
    expect(isPlaying()).toBe(false);
  });

  it('another stage on the board, and leaving', async () => {
    await start();
    give('E3', 57);
    act(() => board().setViewedStageId('other'));
    expect(isPlaying()).toBe(false);
    act(() => board().setViewedStageId(null));
    give('E4', 60);
    expect(isPlaying()).toBe(true);
    act(() => board().leaveEvent());
    expect(isPlaying()).toBe(false);
  });

  it('not the next points: both play to their end', async () => {
    await start();
    give('E3', 57);
    pass(300);
    give('E4', 60);
    expect(Object.keys(awards())).toEqual(['E3', 'E4']);
    pass(MOVES_MS - 300);
    expect(Object.keys(awards())).toEqual(['E4']);
  });
});

it('the row lets go of it on its own, and the rest still waits', async () => {
  await start();
  give('E3', 57);
  act(() => hideTelevoteAnimation('E3'));
  expect(awards().E3.isUp).toBe(false);
  expect(isPlaying()).toBe(true);
});

it('waits for a teleporting board to move the row first', async () => {
  useGeneralStore.setState({ themeYear: '2026' });
  await start();
  give('E3', 57);
  expect(awards().E3.isUp).toBe(false);
  pass(2050);
  expect(awards().E3.isUp).toBe(true);
});

describe('sound', () => {
  it("is the televote's, also for a total of 12", async () => {
    await start();
    give('E3', 12);
    expect(playThemeSound).toHaveBeenCalledWith('televotePointsReveal');
    expect(playThemeSound).not.toHaveBeenCalledWith('douzePoints');
  });
});

describe('a presentation', () => {
  const given = () =>
    board()
      .getCurrentStage()!
      .countries.filter((c) => c.isVotingFinished).length;
  /** ms from one country's points to the next one's. */
  const stepMs = () => {
    const before = given();
    let ms = 0;

    while (given() === before && ms < 20_000) {
      pass(50);
      ms += 50;
    }

    return ms;
  };
  const run = async (pauseAfterAnimatedPoints: boolean) => {
    await start();
    useGeneralStore
      .getState()
      .setPresentationSettings({ pauseAfterAnimatedPoints });
    renderHook(() => usePresentationLoop());
    present(true);
    stepMs();
  };

  it('gives each country the time its animation needs', async () => {
    await run(true);

    for (let i = 0; i < 4; i += 1) {
      const leftMs = getTelevoteAnimationLeftMs();
      const ms = stepMs();

      expect(ms).toBeGreaterThanOrEqual(Math.max(2500, leftMs && leftMs + 450));
      expect(ms).toBeLessThanOrEqual(Math.max(2550, leftMs + 550));
    }
  });

  it('keeps the slider’s pause with the checkbox off', async () => {
    await run(false);
    expect(stepMs()).toBeLessThanOrEqual(2550);
  });

  it('keeps the window on the country until it’s done', async () => {
    await start();

    const { result } = renderHook(() => ({
      holds: useHoldsNextCountry(),
      code: useShownVoter(useVoterInfo()).country?.code,
    }));
    const next = () => result.current.code;

    // By hand the next one is there at once.
    const first = next()!;

    give(first, 40);
    expect(result.current.holds).toBe(false);
    expect(next()).not.toBe(first);

    pass(MOVES_MS);
    present(true);

    const second = next()!;

    give(second, 50);
    expect(result.current.holds).toBe(true);
    expect(next()).toBe(second);
    pass(MOVES_MS);
    expect(next()).not.toBe(second);
  });
});

describe('what comes after', () => {
  it('“Who can still win?” waits', async () => {
    settings({ showContenders: true });
    await start();

    const isOpen = () => useResultsStore.getState().open !== null;

    for (
      let i = 0;
      i < 13 && useResultsStore.getState().phase === null;
      i += 1
    ) {
      pass(6000);
      // Each one goes past everyone before it.
      give(`E${13 - i}`, 10 + i);
    }
    expect(useResultsStore.getState().phase).toBe('contenders');

    const leftMs = getTelevoteAnimationLeftMs();

    expect(leftMs).toBe(MOVES_MS);
    pass(leftMs - 50);
    expect(isOpen()).toBe(false);
    pass(600);
    expect(isOpen()).toBe(true);
  });

  it('the qualifiers screen waits', async () => {
    await start({ isLastStage: false, count: 4 });
    give('E0', 10);
    give('E1', 5);
    give('E2', 4);
    pass(6000);
    give('E3', 50);
    expect(useQualifiersScreenStore.getState().isDue).toBe(true);
    pass(MOVES_MS - 50);
    expect(useQualifiersScreenStore.getState().open).toBeNull();
    pass(100);
    expect(useQualifiersScreenStore.getState().open).not.toBeNull();
  });
});
