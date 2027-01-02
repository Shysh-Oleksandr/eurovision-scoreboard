import fs from 'node:fs';
import path from 'node:path';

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
  canShowQualifiers,
  closeQualifiersScreen,
  openQualifiersScreen,
  skipQualifiersScreen,
  useQualifiersScreenStore,
} from './store';

import { setBoardScreen } from '@/boardScreens/store';
import { usePresentationLoop } from '@/components/presentationPanel/usePresentationLoop';
import { useContinueToNextPhase } from '@/components/simulation/hooks/useContinueToNextPhase';
import { useSimulationActions } from '@/components/simulation/hooks/useSimulationActions';
import { runQuickResult } from '@/components/simulation/quickResult/runQuickResult';
import { startRealShow } from '@/helpers/realShow';
import { Country, EventStage, StageVotingMode, VotingCountry } from '@/models';
import { playHaptic } from '@/native/haptics';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';

/*
 * When the qualifiers come up and what takes them away
 * (docs/qualifiers-screen.md §1, §3), on the real store. No board is mounted:
 * `rest` clears the last points as one whose rows teleport does. With rows
 * that slide they stay.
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

const stageOf = (
  id: string,
  order: number,
  votingMode: StageVotingMode,
  qualifiesTo?: EventStage['qualifiesTo'],
): EventStage => ({
  id,
  name: id,
  order,
  votingMode,
  isLastStage: !qualifiesTo,
  countries: ENTRIES.map(
    (code): Country => ({
      code: qualifiesTo ? code : `G${code}`,
      name: code,
      juryPoints: 0,
      televotePoints: 0,
      points: 0,
      lastReceivedPoints: null,
    }),
  ),
  votingCountries: Array.from(
    { length: 5 },
    (_, i) => ({ code: `V${i}`, name: `V${i}`, flag: '' } as VotingCountry),
  ),
  runningOrder: qualifiesTo ? ENTRIES : ENTRIES.map((code) => `G${code}`),
  isOver: false,
  isJuryVoting: votingMode !== StageVotingMode.TELEVOTE_ONLY,
  qualifiesTo,
});

const board = () => useScoreboardStore.getState();
const stage = () => board().getCurrentStage()!;
const screen = () => useQualifiersScreenStore.getState();
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
/** The board has finished the last points. */
const rest = () =>
  act(() => {
    board().setBoardTeleportAnimationRunning(false);
    board().resetLastPoints();
  });

const start = async (votingMode = StageVotingMode.JURY_AND_TELEVOTE) => {
  board().setEventStages([
    stageOf('SF1', 0, votingMode, [{ targetStageId: 'GF', amount: 5 }]),
    stageOf('GF', 1, StageVotingMode.JURY_ONLY),
  ]);
  await board().startEvent();
  useScoreboardStore.temporal.getState().clear();
  vi.useFakeTimers();
};

const giveAll = () =>
  act(() => {
    if (stage().isJuryVoting) board().finishJuryVotingRandomly();
    if (!stage().isOver) board().finishTelevoteVotingRandomly();
  });

/** The board's own way to clear the points, once it's seen them. */
const end = () => {
  giveAll();
  pass(1000);
  rest();
};

beforeAll(async () => {
  await ensureScoreboardEngine();
});

beforeEach(() => {
  vi.mocked(playHaptic).mockClear();
  setBoardScreen(true);
  useGeneralStore.getState().setSettings({
    enablePredefinedVotes: false,
    isPickQualifiersMode: false,
    // Its own waits: televote points that play are in
    // televoteAnimation/store.test.ts.
    animateTelevotePoints: false,
    showQualificationModal: true,
    votePopups: 'off',
    voteIntro: 'off',
    resultsSoFar: 'off',
  });
  useGeneralStore.getState().setPresentationSettings({
    isPresenting: false,
    presentationSpeedSeconds: 7,
  });
});

afterEach(() => {
  cleanup();
  closeQualifiersScreen();
  setBoardScreen(false);
  vi.useRealTimers();
});

describe('by itself', () => {
  it.each([
    ['jury and televote', StageVotingMode.JURY_AND_TELEVOTE],
    ['televote only', StageVotingMode.TELEVOTE_ONLY],
    ['jury only', StageVotingMode.JURY_ONLY],
    ['combined', StageVotingMode.COMBINED],
  ])('3 s after the last points, and stays: %s', async (_, mode) => {
    await start(mode);
    end();
    expect(screen()).toMatchObject({ isDue: true, open: null });

    pass(1900);
    expect(screen().open).toBeNull();
    // A last 12 has 3.2 s for its animation.
    pass(350);

    const through = ENTRIES.filter((code) =>
      stage()
        .countries.find((c) => c.code === code)!
        .qualifiedFromStageIds?.includes('SF1'),
    );

    expect(through).toHaveLength(5);
    expect(screen().open).toMatchObject({
      title: { kind: 'grandFinal' },
      groups: [{ stageName: null, codes: through }],
    });
    expect(playHaptic).toHaveBeenCalledWith({ id: 'snap' });

    pass(60_000);
    expect(screen().open).not.toBeNull();
  });

  it('with last points that never clear (rows that slide)', async () => {
    await start(StageVotingMode.TELEVOTE_ONLY);
    giveAll();
    expect(stage().countries.some((c) => c.lastReceivedPoints !== null)).toBe(
      true,
    );
    pass(2900);
    expect(screen().open).toBeNull();
    pass(200);
    expect(screen().open).not.toBeNull();
  });

  it('given by hand, one country at a time', async () => {
    await start(StageVotingMode.TELEVOTE_ONLY);
    while (!stage().isOver) act(() => board().givePredefinedTelevotePoints());
    pass(3000);
    rest();
    pass(500);
    expect(screen().open?.groups[0].codes).toHaveLength(5);
  });

  it('never before the rows stand still', async () => {
    await start();
    giveAll();
    act(() => board().setBoardTeleportAnimationRunning(true));
    pass(6000);
    expect(screen()).toMatchObject({ isDue: true, open: null });
    rest();
    pass(300);
    expect(screen().open).toBeNull();
    pass(200);
    expect(screen().open).not.toBeNull();
  });

  it('in a presentation too, which stops with the stage', async () => {
    await start(StageVotingMode.TELEVOTE_ONLY);
    act(() =>
      useGeneralStore.getState().setPresentationSettings({
        isPresenting: true,
      }),
    );
    renderHook(() => usePresentationLoop());
    for (let i = 0; i < 60 && !stage().isOver; i += 1) pass(1000);
    expect(stage().isOver).toBe(true);
    pass(1000);
    rest();
    pass(3000);
    expect(screen().open).not.toBeNull();
    pass(30_000);
    expect(screen().open).not.toBeNull();
    expect(stage().id).toBe('SF1');
  });

  it('not with the setting off, but the button is there', async () => {
    useGeneralStore.getState().setSettings({ showQualificationModal: false });
    await start();
    end();
    pass(10_000);
    expect(screen()).toEqual({ isDue: false, open: null });
    expect(canShowQualifiers(board())).toBe(true);
    act(() => openQualifiersScreen());
    expect(screen().open).not.toBeNull();
  });

  it('not once it’s turned off on the way', async () => {
    await start();
    end();
    act(() =>
      useGeneralStore.getState().setSettings({ showQualificationModal: false }),
    );
    pass(10_000);
    expect(screen()).toEqual({ isDue: false, open: null });
  });

  it('not after a Quick result, but the button is there', async () => {
    await start();
    // It ends in promises, so in real time.
    vi.useRealTimers();
    await act(async () => {
      await runQuickResult('stage');
      await new Promise((resolve) => {
        setTimeout(resolve, 3300);
      });
    });
    expect(stage().isOver).toBe(true);
    expect(screen()).toEqual({ isDue: false, open: null });
    expect(canShowQualifiers(board())).toBe(true);
  }, 10_000);

  it('not after the final', async () => {
    board().setEventStages([stageOf('GF', 0, StageVotingMode.JURY_ONLY)]);
    await board().startEvent();
    vi.useFakeTimers();
    end();
    pass(10_000);
    expect(stage().isOver).toBe(true);
    expect(screen()).toEqual({ isDue: false, open: null });
    expect(canShowQualifiers(board())).toBe(false);
  });

  it('not without a board to stand in for', async () => {
    setBoardScreen(false);
    await start();
    end();
    pass(10_000);
    act(() => openQualifiersScreen());
    expect(screen()).toEqual({ isDue: false, open: null });
  });
});

describe('going back and on', () => {
  it('Space takes it away, the button brings it back', async () => {
    await start();
    end();
    expect(skipQualifiersScreen()).toBe(false);
    pass(2500);

    const { key } = screen().open!;

    act(() => {
      expect(skipQualifiersScreen()).toBe(true);
    });
    expect(screen().open).toBeNull();
    pass(10_000);
    expect(screen().open).toBeNull();
    act(() => openQualifiersScreen());
    expect(screen().open!.key).toBe(key + 1);
  });

  it('the button opens it before it comes by itself, once', async () => {
    await start();
    end();
    act(() => openQualifiersScreen());

    const { key } = screen().open!;

    act(() => closeQualifiersScreen());
    pass(10_000);
    expect(screen().open).toBeNull();
    act(() => openQualifiersScreen());
    expect(screen().open!.key).toBe(key + 1);
  });

  it('Continue before it has come: it doesn’t', async () => {
    await start();
    end();
    const { result } = renderHook(() => useContinueToNextPhase());

    act(() => result.current.handleContinue());
    pass(10_000);
    expect(screen()).toEqual({ isDue: false, open: null });
  });

  it('the next stage takes it away', async () => {
    await start();
    end();
    pass(2500);
    expect(screen().open).not.toBeNull();
    vi.useRealTimers();
    await act(async () => {
      board().prepareForNextStage();
      await board().continueToNextPhase();
    });
    expect(stage().id).toBe('GF');
    expect(screen().open).toBeNull();
  });

  it.each([
    ['up', 2500, true],
    ['on its way', 500, true],
    ['with last points that never clear', 2500, false],
  ])(
    'undo takes back the last points in one press: %s',
    async (_, ms, clears) => {
      await start(StageVotingMode.TELEVOTE_ONLY);
      for (let i = 1; i < ENTRIES.length; i += 1) {
        act(() => board().givePredefinedTelevotePoints());
      }
      rest();

      const before = stage().countries.map((c) => c.points);

      act(() => board().givePredefinedTelevotePoints());
      expect(stage().isOver).toBe(true);
      pass(1000);
      if (clears) rest();
      pass(ms);

      const { result } = renderHook(() => useSimulationActions());

      act(() => result.current.undo());
      expect(stage().isOver).toBe(false);
      expect(stage().countries.map((c) => c.points)).toEqual(before);
      expect(screen()).toEqual({ isDue: false, open: null });

      act(() => board().givePredefinedTelevotePoints());
      pass(1000);
      rest();
      pass(2500);
      expect(screen().open).not.toBeNull();
    },
  );

  it('undo when only the 12’s animation was cleared (rows that teleport)', async () => {
    await start(StageVotingMode.JURY_ONLY);
    act(() => board().finishJuryVotingRandomly());
    act(() =>
      useScoreboardStore.setState((state) => ({
        eventStages: state.eventStages.map((s) => ({
          ...s,
          countries: s.countries.map((c) => ({
            ...c,
            showDouzePointsAnimation: false,
          })),
        })),
      })),
    );
    pass(3300);
    expect(screen().open).not.toBeNull();

    const { result } = renderHook(() => useSimulationActions());

    act(() => result.current.undo());
    expect(stage().isOver).toBe(false);
    expect(screen().open).toBeNull();
  });

  it('leaving takes it away', async () => {
    await start();
    end();
    pass(2500);
    act(() => board().leaveEvent());
    expect(screen()).toEqual({ isDue: false, open: null });
  });

  it('is nowhere in what’s undone', async () => {
    await start();
    end();

    const past = useScoreboardStore.temporal.getState().pastStates.length;

    pass(2500);
    act(() => closeQualifiersScreen());
    expect(useScoreboardStore.temporal.getState().pastStates).toHaveLength(
      past,
    );
  });
});

describe('the real first semi-final of 2026', () => {
  it('in the order they sang', async () => {
    vi.stubGlobal('fetch', async (url: string) => {
      const file = path.join(
        process.cwd(),
        'public',
        url.split('?')[0].replace(/^https?:\/\/[^/]+/, ''),
      );

      return fs.existsSync(file)
        ? new Response(fs.readFileSync(file, 'utf8'), { status: 200 })
        : new Response('', { status: 404 });
    });
    await startRealShow({ year: 2026 });
    vi.useFakeTimers();
    end();
    pass(2500);
    expect(screen().open?.groups).toEqual([
      {
        stageName: null,
        codes: ['MD', 'SE', 'HR', 'GR', 'FI', 'IL', 'BE', 'LT', 'PL', 'RS'],
      },
    ]);
    vi.unstubAllGlobals();
  });
});
