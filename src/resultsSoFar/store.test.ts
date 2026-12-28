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

import { ResultsSoFar } from './moments';
import {
  endResults,
  isResultsBusy,
  isResultsStop,
  OpenResults,
  useResultsStore,
} from './store';

import { setBoardScreen } from '@/boardScreens/store';
import { usePresentationLoop } from '@/components/presentationPanel/usePresentationLoop';
import {
  RandomAction,
  useRandomActions,
} from '@/components/simulation/columnLayout/useRandomActions';
import { useShownVoter } from '@/components/simulation/columnLayout/useShownVoter';
import { useVoterInfo } from '@/components/simulation/columnLayout/useVoterInfo';
import { useSimulationActions } from '@/components/simulation/hooks/useSimulationActions';
import {
  isLowerPointsListOpen,
  useLowerPointsListStore,
} from '@/lowerPoints/store';
import { Country, EventStage, StageVotingMode, VotingCountry } from '@/models';
import { JuryPointsReveal, useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';

/*
 * When the results come up and what takes them away (docs/results-so-far.md
 * §3), on the real store. No board is mounted: `rest` clears the last points
 * as it does.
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
const VOTERS = 8;

const final = (
  votingMode = StageVotingMode.JURY_AND_TELEVOTE,
  overrides?: EventStage['overrides'],
): EventStage => ({
  id: 'GF',
  name: 'Final',
  order: 0,
  votingMode,
  isLastStage: true,
  overrides,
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
  votingCountries: Array.from(
    { length: VOTERS },
    (_, i) => ({ code: `V${i}`, name: `V${i}`, flag: '' } as VotingCountry),
  ),
  runningOrder: ENTRIES,
  isOver: false,
  isJuryVoting: true,
});

const board = () => useScoreboardStore.getState();
const stage = () => board().getCurrentStage()!;
const opened = () => useResultsStore.getState().open;
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
/** The board has finished the last points (and their 12). */
const rest = () => {
  pass(3300);
  act(() => {
    board().setBoardTeleportAnimationRunning(false);
    board().resetLastPoints();
  });
  pass(500);
};

const start = async (
  votingMode?: StageVotingMode,
  overrides?: EventStage['overrides'],
) => {
  board().setEventStages([final(votingMode, overrides)]);
  await board().startEvent();
  useScoreboardStore.temporal.getState().clear();
  vi.useFakeTimers();
};

/** To the moment the open screen's time is over. */
const untilTimeIsOver = () => {
  expect(opened()).not.toBeNull();
  for (let i = 0; i < 1000 && opened(); i += 1) pass(20);
  expect(opened()).toBeNull();
};

const settings = (
  resultsSoFar: ResultsSoFar,
  juryPointsReveal: JuryPointsReveal = 'individual',
) => useGeneralStore.getState().setSettings({ resultsSoFar, juryPointsReveal });

const random = (id: RandomAction['id']) => {
  const { result, unmount } = renderHook(() =>
    useRandomActions(useVoterInfo()),
  );

  act(() => result.current.find((action) => action.id === id)!.run());
  unmount();
};
const votes = (count: number) => {
  for (let i = 0; i < count; i += 1) random('voter');
};
const present = (isPresenting: boolean) =>
  act(() =>
    useGeneralStore.getState().setPresentationSettings({ isPresenting }),
  );

beforeAll(async () => {
  await ensureScoreboardEngine();
});

beforeEach(() => {
  setBoardScreen(true);
  useGeneralStore.getState().setSettings({
    enablePredefinedVotes: false,
    isPickQualifiersMode: false,
    // A new leader holds the results up: votePopups/store.test.ts.
    votePopups: 'off',
  });
  settings('top5');
  useGeneralStore.getState().setPresentationSettings({
    isPresenting: false,
    presentationSpeedSeconds: 5,
    pauseAfterAnimatedPoints: true,
  });
});

afterEach(() => {
  cleanup();
  endResults();
  setBoardScreen(false);
  vi.useRealTimers();
});

describe('during the vote, with Random’s whole vote', () => {
  it('shows the first five after half of eight voters, then goes', async () => {
    await start();
    votes(3);
    expect(isResultsBusy()).toBe(false);
    votes(1);
    expect(isResultsBusy()).toBe(true);
    expect(opened()).toBeNull();

    rest();
    const results = opened() as OpenResults;
    const points = stage()
      .countries.map((c) => c.points)
      .sort((a, b) => b - a);

    expect(results).toMatchObject({
      kind: 'during',
      isEveryone: false,
      voted: 4,
      voters: 8,
      voterKind: 'countries',
    });
    expect(results.rows.map((row) => row.points)).toEqual(points.slice(0, 5));

    // Lead, five rows in 1.7 s, 3.5 s.
    pass(5200);
    expect(opened()).not.toBeNull();
    pass(400);
    expect(isResultsBusy()).toBe(false);
    expect(board().votingCountryIndex).toBe(4);
  });

  it.each([
    ['top3', 3],
    ['top10', 10],
    ['all', 14],
  ] as const)('%s', async (setting, count) => {
    settings(setting);
    await start();
    votes(4);
    rest();
    expect(opened()!.rows).toHaveLength(count);
    expect(opened()!.isEveryone).toBe(setting === 'all');
  });

  it.each(['off', 'stop'] as const)('%s: nothing', async (setting) => {
    settings(setting);
    await start();
    votes(4);
    expect(isResultsBusy()).toBe(false);
  });

  it('comes after the 12 with List first and with Grouped', async () => {
    settings('top5', 'list');
    await start();
    act(() => {
      for (let i = 0; i < 3; i += 1) board().giveRandomJuryPoints();
    });
    random('voter');
    expect(isLowerPointsListOpen()).toBe(true);
    // The list, its landing, the 12.
    pass(5300);
    expect(isResultsBusy()).toBe(false);
    pass(3200);
    expect(board().votingCountryIndex).toBe(4);
    expect(isResultsBusy()).toBe(true);
    act(() => endResults());

    settings('top5', 'grouped');
    vi.useRealTimers();
    await start();
    act(() => {
      for (let i = 0; i < 3; i += 1) board().giveRandomJuryPoints();
    });
    random('voter');
    expect(isResultsBusy()).toBe(false);
    random('voter');
    expect(isResultsBusy()).toBe(true);
  });

  it('not after a tapped 12, nor Random’s single value', async () => {
    await start();
    votes(3);
    for (let i = 0; i < 10; i += 1) random('next');
    expect(board().votingCountryIndex).toBe(4);
    expect(isResultsBusy()).toBe(false);
  });

  it('goes as it came once its time is over, and the board waits', async () => {
    await start();
    votes(4);
    rest();
    const shown = opened();
    const going = () => useResultsStore.getState().going;

    untilTimeIsOver();
    // The vote goes on: only the rows are still on their way out.
    expect(isResultsBusy()).toBe(false);
    expect(going()).toBe(shown);
    pass(600);
    expect(going()).toBe(shown);
    pass(40);
    expect(going()).toBeNull();
  });

  it('the next points, or a list, cut its way out', async () => {
    await start();
    votes(4);
    rest();
    untilTimeIsOver();
    expect(useResultsStore.getState().going).not.toBeNull();
    random('next');
    expect(useResultsStore.getState().going).toBeNull();
    expect(board().votingPointsIndex).toBe(1);

    cleanup();
    vi.useRealTimers();
    await start();
    votes(4);
    rest();
    untilTimeIsOver();
    settings('top5', 'list');
    random('voter');
    expect(isLowerPointsListOpen()).toBe(true);
    expect(useResultsStore.getState().going).toBeNull();
  });

  it('a press only fades it', async () => {
    await start();
    votes(4);
    rest();
    random('voter');
    expect(opened()).toBeNull();
    expect(useResultsStore.getState().going).toBeNull();
  });

  it('Random only closes it', async () => {
    await start();
    votes(4);
    rest();
    random('voter');
    expect(isResultsBusy()).toBe(false);
    expect(board().votingCountryIndex).toBe(4);
  });

  it('the next vote started before it came drops it', async () => {
    await start();
    votes(4);
    pass(1000);
    votes(1);
    expect(isResultsBusy()).toBe(false);
    pass(60_000);
    expect(opened()).toBeNull();
  });

  it('the next voter’s list drops it too, never both', async () => {
    await start();
    votes(4);
    settings('top5', 'list');
    random('voter');
    expect(isLowerPointsListOpen()).toBe(true);
    expect(isResultsBusy()).toBe(false);
  });

  it('undo only takes it away', async () => {
    await start();
    votes(4);
    rest();
    const { result } = renderHook(() => useSimulationActions());

    act(() => result.current.undo());
    expect(isResultsBusy()).toBe(false);
    expect(board().votingCountryIndex).toBe(4);
  });

  it('keeps the voter that has just finished in the window', async () => {
    await start();
    votes(3);
    const { result } = renderHook(() => useShownVoter(useVoterInfo()));

    votes(1);
    rest();
    expect(result.current.country?.code).toBe('V3');
    act(() => endResults());
    expect(result.current.country?.code).toBe('V4');
  });

  it('shows in a combined final, which has no stop', async () => {
    await start(StageVotingMode.COMBINED);
    votes(4);
    rest();
    expect(opened()?.voted).toBe(4);
    act(() => endResults());
    votes(4);
    expect(stage().isOver).toBe(true);
    expect(isResultsBusy()).toBe(false);
  });

  it('nothing without a board to stand in for (the classic layout)', async () => {
    setBoardScreen(false);
    await start();
    votes(8);
    expect(isResultsBusy()).toBe(false);
  });
});

describe('the stop after the last jury', () => {
  const waits = () => {
    expect(isResultsStop()).toBe(true);
    rest();
    expect(opened()).toMatchObject({ kind: 'stop', isEveryone: true });
    expect(opened()!.rows).toHaveLength(14);
    pass(60_000);
    expect(isResultsStop()).toBe(true);
    // Everything is on the board: only the controls wait.
    expect(stage().isJuryVoting).toBe(false);
    act(() => endResults());
    expect(isResultsBusy()).toBe(false);
  };

  it('Random’s whole vote', async () => {
    settings('stop');
    await start();
    votes(8);
    waits();
  });

  it('by hand', async () => {
    await start();
    votes(7);
    for (let i = 0; i < 10; i += 1) {
      const free = stage().countries.find(
        (c) => i === 0 || c.lastReceivedPoints === null,
      )!;

      act(() => board().giveJuryPoints(free.code));
    }
    waits();
  });

  it('All juries', async () => {
    await start();
    votes(2);
    random('all');
    waits();
  });

  it('All at once', async () => {
    await start(undefined, { juryAnnouncement: 'together' });
    random('all');
    waits();
  });

  it('not when it’s off, nor before results that follow at once', async () => {
    settings('off');
    await start();
    random('all');
    expect(isResultsBusy()).toBe(false);

    settings('top5');
    vi.useRealTimers();
    await start(StageVotingMode.JURY_ONLY);
    random('all');
    expect(isResultsBusy()).toBe(false);
  });

  it('a Quick result runs through it', async () => {
    await start();
    act(() => {
      board().finishJuryVotingRandomly();
      board().finishTelevoteVotingRandomly();
    });
    expect(stage().isOver).toBe(true);
    expect(isResultsBusy()).toBe(false);
  });

  it('All juries shows the leader at once, never a voter', async () => {
    await start();
    votes(2);
    const { result } = renderHook(() => useShownVoter(useVoterInfo()));

    random('all');
    const best = Math.max(...stage().countries.map((c) => c.points));
    const { country, isLeader } = result.current;

    expect(isLeader).toBe(true);
    expect(
      stage().countries.find((c) => c.code === country?.code)?.points,
    ).toBe(best);
    rest();
    expect(result.current.country?.code).toBe(country?.code);
    expect(opened()!.rows[0].code).toBe(country?.code);
  });

  it('the last voter stays for their 12, then the leader', async () => {
    await start();
    votes(8);
    const { result } = renderHook(() => useShownVoter(useVoterInfo()));

    expect(result.current.country?.code).toBe('V7');
    rest();
    expect(result.current).toMatchObject({
      isLeader: true,
      country: { code: opened()!.rows[0].code },
    });
  });

  it('holds the televote’s controls back until it ends', async () => {
    await start();
    votes(8);
    const { result } = renderHook(() => useVoterInfo());

    expect(result.current).toMatchObject({
      phase: 'jury',
      atStop: true,
      index: 8,
      total: 8,
      country: { code: 'V7' },
    });
    act(() => endResults());
    expect(result.current).toMatchObject({ phase: 'televote', atStop: false });
  });

  it('undo takes back the last points, and it comes again', async () => {
    await start();
    votes(7);
    const before = stage().countries.map((c) => c.points);

    votes(1);
    rest();
    const { result } = renderHook(() => useSimulationActions());

    act(() => result.current.undo());
    expect(isResultsBusy()).toBe(false);
    expect(stage().isJuryVoting).toBe(true);
    expect(stage().countries.map((c) => c.points)).toEqual(before);

    votes(1);
    expect(isResultsStop()).toBe(true);
  });

  it('leaving and turning it off take it away', async () => {
    await start();
    votes(8);
    act(() => settings('off'));
    expect(isResultsBusy()).toBe(false);

    settings('top5');
    vi.useRealTimers();
    await start();
    votes(8);
    act(() => board().leaveEvent());
    expect(isResultsBusy()).toBe(false);
  });

  it('is nowhere in what’s saved or undone', async () => {
    await start();
    votes(8);
    rest();
    const past = useScoreboardStore.temporal.getState().pastStates.length;

    act(() => endResults());
    expect(useScoreboardStore.temporal.getState().pastStates).toHaveLength(
      past,
    );
    expect(stage().isJuryVoting).toBe(false);
  });
});

describe('presentations', () => {
  /** Plays on, clearing the last points as the board does after a 12. */
  const play = (until: () => boolean, maxSeconds = 400) => {
    let since = 0;

    for (let s = 0; s < maxSeconds * 2 && !until(); s += 1) {
      pass(500);
      since = stage().countries.some((c) => c.showDouzePointsAnimation)
        ? since + 500
        : 0;
      if (since >= 3500) {
        act(() => {
          board().setBoardTeleportAnimationRunning(false);
          board().resetLastPoints();
        });
      }
    }
  };

  it.each([
    ['individual', 5],
    ['grouped', 5],
    ['list', 5],
    ['list', 7.5],
  ] as const)(
    'one screen halfway, one stop, then the televote (%s, speed %s)',
    async (juryPointsReveal, speed) => {
      settings('top5', juryPointsReveal);
      await start();
      const kinds: string[] = [];
      let together = 0;
      const stop = useResultsStore.subscribe((now, before) => {
        if (now.open && !before.open) kinds.push(now.open.kind);
        if (now.open && useLowerPointsListStore.getState().list) together += 1;
      });
      const ballots = Object.values(board().predefinedVotes.GF.jury!).flat();

      useGeneralStore
        .getState()
        .setPresentationSettings({ presentationSpeedSeconds: speed });
      renderHook(() => usePresentationLoop());
      present(true);
      play(() => stage().countries.some((c) => c.isVotingFinished));
      stop();

      expect(kinds).toEqual(['during', 'stop']);
      expect(together).toBe(0);
      expect(stage().countries.reduce((sum, c) => sum + c.juryPoints, 0)).toBe(
        ballots.reduce((sum, vote) => sum + vote.points, 0),
      );
    },
  );

  it('keeps the screen while paused and goes on from it', async () => {
    await start();
    votes(3);
    renderHook(() => usePresentationLoop());
    present(true);
    play(() => !!opened());
    expect(opened()?.kind).toBe('during');
    present(false);
    pass(60_000);
    expect(opened()?.kind).toBe('during');
    present(true);
    pass(8000);
    expect(isResultsBusy()).toBe(false);
  });

  it('paused before it came up, it waits too', async () => {
    await start();
    votes(3);
    renderHook(() => usePresentationLoop());
    present(true);
    play(() => isResultsBusy());
    present(false);
    rest();
    pass(60_000);
    expect(opened()?.kind).toBe('during');
  });

  it('Present at the stop goes on by itself', async () => {
    await start();
    votes(8);
    rest();
    renderHook(() => usePresentationLoop());
    pass(20_000);
    expect(isResultsStop()).toBe(true);
    present(true);
    untilTimeIsOver();
    expect(isResultsBusy()).toBe(false);
    // All of them, before the first televote points.
    expect(useResultsStore.getState().going?.isEveryone).toBe(true);
    pass(1200);
    expect(useResultsStore.getState().going).toBeNull();
    pass(3000);
    expect(stage().countries.some((c) => c.isVotingFinished)).toBe(true);
  });
});
