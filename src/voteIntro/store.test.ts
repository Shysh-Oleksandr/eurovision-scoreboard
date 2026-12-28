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

import { VoteIntro } from './looks';
import {
  cancelVoteIntro,
  isVoteIntroUp,
  openVoteIntro,
  skipVoteIntro,
  useVoteIntroStore,
} from './store';

import { setBoardScreen } from '@/boardScreens/store';
import { usePresentationLoop } from '@/components/presentationPanel/usePresentationLoop';
import { useRandomActions } from '@/components/simulation/columnLayout/useRandomActions';
import { useShownVoter } from '@/components/simulation/columnLayout/useShownVoter';
import { useVoterInfo } from '@/components/simulation/columnLayout/useVoterInfo';
import { useSimulationActions } from '@/components/simulation/hooks/useSimulationActions';
import {
  cancelLowerPointsList,
  isLowerPointsListOpen,
} from '@/lowerPoints/store';
import { Country, EventStage, StageVotingMode, VotingCountry } from '@/models';
import { playHaptic } from '@/native/haptics';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';

/*
 * The intro's sequence (docs/vote-intro.md §3) on the real store: when it
 * plays, what follows it, and that it never gives or loses a point.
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

const final = (overrides: Partial<EventStage> = {}): EventStage => ({
  id: 'GF',
  name: 'Final',
  order: 0,
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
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
  ...overrides,
});

const board = () => useScoreboardStore.getState();
const cursor = () => [board().votingCountryIndex, board().votingPointsIndex];
const intro = () => useVoteIntroStore.getState().intro;
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const set = (
  settings: Partial<ReturnType<typeof useGeneralStore.getState>['settings']>,
) => useGeneralStore.getState().setSettings(settings);
const present = (isPresenting: boolean) =>
  act(() =>
    useGeneralStore.getState().setPresentationSettings({ isPresenting }),
  );

const start = async (overrides?: Partial<EventStage>) => {
  board().setEventStages([final(overrides)]);
  await board().startEvent();
  useScoreboardStore.temporal.getState().clear();
  vi.useFakeTimers();
  vi.clearAllMocks();
};

/** Random's whole vote, pressed. */
const pressWholeVote = () => {
  const { result } = renderHook(() => useRandomActions(useVoterInfo()));

  act(() => result.current.find((action) => action.id === 'voter')!.run());
};

beforeAll(async () => {
  await ensureScoreboardEngine();
});

beforeEach(() => {
  setBoardScreen(true);
  set({
    enablePredefinedVotes: false,
    isPickQualifiersMode: false,
    juryPointsReveal: 'list',
    // The first step of a final otherwise.
    flagParade: 'off',
    resultsSoFar: 'off',
    voteIntro: 'presentations',
    voteIntroLook: 'theme',
    // Random ballots: no new leader in between.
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
  cancelVoteIntro();
  setBoardScreen(false);
  vi.useRealTimers();
});

describe('in a presentation', () => {
  it('introduces each voter once, then their list follows at once', async () => {
    await start();
    renderHook(() => usePresentationLoop());
    present(true);

    pass(1000);
    expect(intro()?.voter.code).toBe('V1');
    expect(intro()?.toList).toBe(true);
    expect(playHaptic).toHaveBeenCalledTimes(1);
    expect(isLowerPointsListOpen()).toBe(false);

    pass(1600);
    expect(intro()).toBeNull();
    expect(isLowerPointsListOpen()).toBe(true);
    expect(cursor()).toEqual([0, 0]);

    // The list, the 12 and its pause: the next voter is introduced too.
    pass(16_000);
    expect(cursor()[0]).toBe(1);
    expect(intro()?.voter.code ?? 'V2').toBe('V2');
  });

  it('waits for the board before the first points when there’s no list', async () => {
    await start();
    set({ juryPointsReveal: 'individual' });
    renderHook(() => usePresentationLoop());
    present(true);

    pass(1000);
    expect(intro()?.toList).toBe(false);
    pass(1600);
    expect(intro()).toBeNull();
    expect(cursor()).toEqual([0, 0]);
    pass(900);
    expect(cursor()).toEqual([0, 1]);

    // Not again for the voter's other points.
    pass(2500);
    expect(intro()).toBeNull();
    expect(cursor()).toEqual([0, 2]);
  });

  it('goes with Pause and plays again with Present', async () => {
    await start();
    renderHook(() => usePresentationLoop());
    present(true);
    pass(1200);
    expect(intro()).not.toBeNull();

    present(false);
    expect(intro()).toBeNull();
    expect(useVoteIntroStore.getState().outcome).toBe('dropped');
    pass(10_000);
    expect(cursor()).toEqual([0, 0]);

    present(true);
    pass(1000);
    expect(intro()?.voter.code).toBe('V1');
  });

  it('is skipped straight to the list', async () => {
    await start();
    renderHook(() => usePresentationLoop());
    present(true);
    pass(1200);

    act(() => void skipVoteIntro());
    expect(intro()).toBeNull();
    expect(isLowerPointsListOpen()).toBe(true);
  });

  it('is taken away by Undo, which gives nothing back, and comes again', async () => {
    await start();
    renderHook(() => usePresentationLoop());
    const { result } = renderHook(() => useSimulationActions());

    present(true);
    pass(1200);
    expect(result.current.canUndo).toBe(true);
    act(() => result.current.undo());
    expect(intro()).toBeNull();
    expect(cursor()).toEqual([0, 0]);

    pass(2500);
    expect(intro()?.voter.code).toBe('V1');
  });

  it('isn’t played for a vote that has started', async () => {
    await start();
    set({ juryPointsReveal: 'individual' });
    board().givePredefinedJuryPoint();
    renderHook(() => usePresentationLoop());
    present(true);
    pass(1000);
    expect(intro()).toBeNull();
    expect(cursor()).toEqual([0, 2]);
  });

  it('is shorter when the presentation is fast, never longer when it’s slow', async () => {
    await start();
    const speedAt = (stepMs: number) => {
      openVoteIntro({ stepMs, onEnd: () => undefined });
      const { speed } = intro()!;

      cancelVoteIntro();

      return speed;
    };

    expect(speedAt(7000)).toBe(1);
    expect(speedAt(2500)).toBe(1);
    expect(2 / speedAt(500)).toBeCloseTo(1.2);
  });

  it('keeps the last voter in the window until the next one’s intro', async () => {
    await start();
    set({ juryPointsReveal: 'grouped' });
    const { result } = renderHook(() => {
      usePresentationLoop();

      return useShownVoter(useVoterInfo());
    });

    present(true);
    // The intro, the board back, the lower points, a step, the 12.
    pass(1000 + 1500 + 900 + 2500 + 50);
    expect(cursor()).toEqual([1, 0]);
    expect(result.current.country?.code).toBe('V1');

    // The 12 is done: still the same voter.
    act(() => {
      useScoreboardStore.setState((state) => ({
        eventStages: state.eventStages.map((stage) => ({
          ...stage,
          countries: stage.countries.map((country) => ({
            ...country,
            showDouzePointsAnimation: false,
          })),
        })),
      }));
    });
    expect(result.current.country?.code).toBe('V1');

    pass(6000);
    expect(intro()?.voter.code ?? 'V2').toBe('V2');
    expect(result.current.country?.code).toBe('V2');
  });
});

describe('with Random’s whole vote', () => {
  it.each([
    ['off', false],
    ['presentations', false],
    ['random', true],
  ] as [VoteIntro, boolean][])('%s: %s', async (voteIntro, plays) => {
    await start();
    set({ voteIntro });
    pressWholeVote();
    expect(!!intro()).toBe(plays);
    expect(isLowerPointsListOpen()).toBe(!plays);
  });

  it.each(['individual', 'grouped', 'list'] as const)(
    'one press is still one vote (%s)',
    async (juryPointsReveal) => {
      await start();
      set({ voteIntro: 'random', juryPointsReveal });
      pressWholeVote();
      expect(intro()?.voter.code).toBe('V1');
      pass(1500);
      expect(intro()).toBeNull();
      expect(cursor()).toEqual([0, 0]);
      pass(15_000);
      // Grouped takes a second press for its 12, as without the intro.
      expect(cursor()).toEqual(
        juryPointsReveal === 'grouped' ? [0, 9] : [1, 0],
      );
    },
  );

  it('a second press skips it, the next one closes the list', async () => {
    await start();
    set({ voteIntro: 'random' });
    pressWholeVote();
    pressWholeVote();
    expect(intro()).toBeNull();
    expect(isLowerPointsListOpen()).toBe(true);
    pressWholeVote();
    expect(isLowerPointsListOpen()).toBe(false);
    expect(cursor()).toEqual([0, 9]);
  });

  it('never comes with the next value or All juries', async () => {
    await start();
    set({ voteIntro: 'random' });
    const { result } = renderHook(() => useRandomActions(useVoterInfo()));

    act(() => result.current.find((action) => action.id === 'next')!.run());
    expect(intro()).toBeNull();
    act(() => result.current.find((action) => action.id === 'all')!.run());
    expect(intro()).toBeNull();
  });
});

describe('what takes it away', () => {
  const open = () => openVoteIntro({ stepMs: 2500, onEnd: () => undefined });

  it('a vote that changes under it', async () => {
    await start();
    expect(open()).toBe(true);
    act(() => board().finishJuryVotingRandomly());
    expect(intro()).toBeNull();
    pass(5000);
    expect(isVoteIntroUp()).toBe(false);
  });

  it('the board leaving, and it never opens without one', async () => {
    await start();
    expect(open()).toBe(true);
    setBoardScreen(false);
    expect(intro()).toBeNull();
    expect(open()).toBe(false);
  });

  it('turning it off lets the vote go on', async () => {
    await start();
    const onEnd = vi.fn();

    openVoteIntro({ stepMs: 2500, onEnd });
    set({ voteIntro: 'off' });
    expect(onEnd).toHaveBeenCalledWith(true);
    expect(open()).toBe(false);
  });

  it('comes again after an undo back to the start of a vote', async () => {
    await start();
    open();
    act(() => void skipVoteIntro());
    expect(open()).toBe(false);
    act(() => board().givePredefinedJuryPoint());
    act(() => useScoreboardStore.temporal.getState().undo());
    expect(cursor()).toEqual([0, 0]);
    expect(open()).toBe(true);
  });

  it('has none when the jury announces all at once', async () => {
    await start({ overrides: { juryAnnouncement: 'together' } });
    expect(open()).toBe(false);
  });
});
