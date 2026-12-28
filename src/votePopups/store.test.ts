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

import { VotePopups } from './settings';
import { dropVotePopup, isNewLeaderBusy, useVotePopupsStore } from './store';
import { getLeaderMs, getSettleMs } from './timings';

import { setBoardScreen } from '@/boardScreens/store';
import { usePresentationLoop } from '@/components/presentationPanel/usePresentationLoop';
import {
  RandomAction,
  useRandomActions,
} from '@/components/simulation/columnLayout/useRandomActions';
import { useShownVoter } from '@/components/simulation/columnLayout/useShownVoter';
import { useVoterInfo } from '@/components/simulation/columnLayout/useVoterInfo';
import { useShownVotePopup } from '@/components/simulation/columnLayout/VotePopup';
import { useSimulationActions } from '@/components/simulation/hooks/useSimulationActions';
import {
  cancelLowerPointsList,
  isLowerPointsListOpen,
} from '@/lowerPoints/store';
import {
  Country,
  EventStage,
  PointsItem,
  StageVotingMode,
  VotingCountry,
} from '@/models';
import { endResults, useResultsStore } from '@/resultsSoFar/store';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import type { Vote } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { cancelVoteIntro, useVoteIntroStore } from '@/voteIntro/store';

/*
 * The popups' sequence (docs/vote-popups.md §2) on the real store, with
 * ballots that make the leads. No board is mounted: `rest` clears the last
 * points as it does.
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
/** Of 8 voters the first two are skipped. */
const VOTERS = 8;
const VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12];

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
  votingCountries: Array.from(
    { length: VOTERS },
    (_, i) => ({ code: `V${i}`, name: `V${i}`, flag: '' } as VotingCountry),
  ),
  runningOrder: ENTRIES,
  isOver: false,
  isJuryVoting: true,
  ...overrides,
});

const board = () => useScoreboardStore.getState();
const stage = () => board().getCurrentStage()!;
const cursor = () => [board().votingCountryIndex, board().votingPointsIndex];
const popup = () => useVotePopupsStore.getState().popup;
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
/** The board clears the last points: the 12 is done. */
const rest = () =>
  act(() => {
    board().setBoardTeleportAnimationRunning(false);
    board().resetLastPoints();
  });
const set = (
  settings: Partial<ReturnType<typeof useGeneralStore.getState>['settings']>,
) => act(() => useGeneralStore.getState().setSettings(settings));
const present = (isPresenting: boolean, presentationSpeedSeconds = 5) =>
  act(() =>
    useGeneralStore
      .getState()
      .setPresentationSettings({ isPresenting, presentationSpeedSeconds }),
  );

/**
 * Who gets each voter's 12 and 10; the rest goes to the others, evenly spread
 * so they never lead. By default E0 leads until E1 passes it with V3.
 */
const TOPS: [string, string][] = [
  ['E0', 'E1'],
  ['E0', 'E1'],
  ['E1', 'E0'],
  ['E1', 'E2'],
  ['E1', 'E2'],
  ['E1', 'E2'],
  ['E1', 'E2'],
  ['E1', 'E2'],
];

const start = async (
  overrides?: Partial<EventStage>,
  tops: [string, string][] = TOPS,
) => {
  board().setEventStages([final(overrides)]);
  await board().startEvent();

  const { pointsSystem } = useGeneralStore.getState();
  const channel =
    overrides?.votingMode === StageVotingMode.COMBINED ? 'combined' : 'jury';
  const ballots = Object.fromEntries(
    tops.map(([twelve, ten], i): [string, Vote[]] => {
      const others = ENTRIES.filter((c) => c !== twelve && c !== ten).slice(-9);
      const codes = [...others.slice(0, 8), ten, twelve];

      return [
        `V${i}`,
        pointsSystem.map((item, at) => ({
          // The small ones go round.
          countryCode: at < 8 ? codes[(at + i) % 8] : codes[at],
          points: item.value,
          pointsId: item.id,
          showDouzePointsAnimation: item.showDouzePoints,
        })),
      ];
    }),
  );

  useScoreboardStore.setState((state) => ({
    predefinedVotes: {
      ...state.predefinedVotes,
      GF: { ...state.predefinedVotes.GF, [channel]: ballots },
    },
  }));
  useScoreboardStore.temporal.getState().clear();
  vi.useFakeTimers();
};

const random = (id: RandomAction['id']) => {
  const { result, unmount } = renderHook(() =>
    useRandomActions(useVoterInfo()),
  );

  act(() => result.current.find((action) => action.id === id)!.run());
  unmount();
};
/** Whole votes, each done with before the next one. */
const votes = (count: number) => {
  for (let i = 0; i < count; i += 1) {
    random('voter');
    pass(6000);
    rest();
  }
};
const settleMs = () =>
  getSettleMs(true, {
    boardAnimationMode: 'teleport',
    douzePointsAnimationMode: 'heartsGrid',
    douzeOptions: undefined,
  });

/** What the voter's place shows: a popup, or a voter. */
const watchPlace = () => {
  const { result } = renderHook(() => {
    const voter = useVoterInfo();
    const shown = useShownVoter(voter);
    const over = useShownVotePopup(voter, shown);

    if (over && !over.leaving) return `${over.popup.kind} ${over.popup.code}`;

    return shown.isLeader ? `lead ${shown.country?.code}` : shown.country?.code;
  });

  return () => result.current;
};

const usePopups = (votePopups: VotePopups) => set({ votePopups });

beforeAll(async () => {
  await ensureScoreboardEngine();
});

beforeEach(() => {
  setBoardScreen(true);
  useGeneralStore.setState({
    themeYear: '2025',
    pointsSystem: VALUES.map(
      (value, id): PointsItem => ({ id, value, showDouzePoints: value === 12 }),
    ),
  });
  useGeneralStore.getState().setSettings({
    enablePredefinedVotes: false,
    isPickQualifiersMode: false,
    juryPointsReveal: 'individual',
    resultsSoFar: 'off',
    // The first step of a final otherwise.
    flagParade: 'off',
    voteIntro: 'off',
    votePopups: 'leader',
  });
  useGeneralStore.getState().setPresentationSettings({
    isPresenting: false,
    presentationSpeedSeconds: 5,
    pauseAfterAnimatedPoints: true,
  });
});

afterEach(() => {
  cleanup();
  dropVotePopup();
  endResults();
  cancelLowerPointsList();
  cancelVoteIntro();
  setBoardScreen(false);
  vi.useRealTimers();
});

describe('a new leader', () => {
  it('comes once the rows stand still, for three seconds', async () => {
    await start();
    votes(2);
    expect(popup()).toBeNull();

    // V2: E0 24+10, E1 20+12. Not yet.
    votes(1);
    expect(popup()).toBeNull();

    random('voter');
    expect(isNewLeaderBusy()).toBe(true);
    pass(settleMs() - 10);
    expect(popup()).toBeNull();
    pass(20);
    expect(popup()).toMatchObject({ kind: 'leader', code: 'E1' });
    pass(2960);
    expect(isNewLeaderBusy()).toBe(true);
    pass(60);
    expect(isNewLeaderBusy()).toBe(false);

    // The same one goes on leading.
    rest();
    votes(2);
    expect(popup()).toBeNull();
  });

  it.each(['individual', 'grouped', 'list'] as const)(
    'however Random gives the vote: %s',
    async (juryPointsReveal) => {
      await start();
      votes(3);
      set({ juryPointsReveal });
      random('voter');
      // Grouped: a press for the lower points, one for the 12.
      if (juryPointsReveal === 'grouped') random('voter');
      pass(20_000);
      expect(cursor()).toEqual([4, 0]);
      expect(popup()).toMatchObject({ kind: 'leader', code: 'E1' });
    },
  );

  it('with Random’s values one by one, only after the last', async () => {
    await start();
    votes(3);
    for (let i = 0; i < 9; i += 1) {
      random('next');
      pass(3000);
    }
    expect(popup()).toBeNull();
    random('next');
    pass(2500);
    expect(popup()).toMatchObject({ kind: 'leader', code: 'E1' });
  });

  it('with a tapped country, by who really got the points', async () => {
    await start();
    votes(3);
    for (let i = 0; i < 9; i += 1) random('next');
    // Not E1, who'd have got it: E0 stays ahead.
    act(() => board().giveJuryPoints('E0'));
    pass(3000);
    expect(cursor()).toEqual([4, 0]);
    expect(popup()).toBeNull();
  });

  it('waits for moves that queued up', async () => {
    await start();
    votes(3);
    random('voter');
    act(() => board().setBoardTeleportAnimationRunning(true));
    pass(3000);
    expect(popup()).toBeNull();
    act(() => board().setBoardTeleportAnimationRunning(false));
    expect(popup()).toMatchObject({ code: 'E1' });
  });

  it('never takes a press: the next points come at once, and it goes', async () => {
    await start();
    votes(3);
    random('voter');
    pass(2500);
    expect(popup()).not.toBeNull();
    random('next');
    expect(cursor()).toEqual([4, 1]);
    expect(popup()).toBeNull();
    expect(isNewLeaderBusy()).toBe(false);
  });

  it('goes with Undo, on its way too, and comes again', async () => {
    await start();
    const { result } = renderHook(() => useSimulationActions());

    votes(3);
    random('voter');
    pass(500);
    act(() => result.current.undo());
    expect(cursor()).toEqual([3, 0]);
    pass(5000);
    expect(popup()).toBeNull();

    random('voter');
    pass(2500);
    expect(popup()).toMatchObject({ code: 'E1' });
    act(() => result.current.undo());
    expect(popup()).toBeNull();
  });

  it('is turned off, also while it’s up', async () => {
    await start();
    votes(3);
    random('voter');
    pass(2500);
    usePopups('off');
    expect(popup()).toBeNull();
    pass(4000);
    rest();
    votes(1);
    expect(popup()).toBeNull();
  });

  it('isn’t there without a board of the column layout', async () => {
    await start();
    votes(3);
    setBoardScreen(false);
    random('voter');
    pass(3000);
    expect(popup()).toBeNull();
  });

  it('isn’t there for All juries', async () => {
    await start();
    votes(2);
    random('all');
    pass(3000);
    expect(popup()).toBeNull();
  });

  it.each([StageVotingMode.JURY_ONLY, StageVotingMode.COMBINED])(
    '%s: during the vote, not after its last voter',
    async (votingMode) => {
      // E2 comes from behind with the very last 12.
      await start({ votingMode }, [
        ['E0', 'E1'],
        ['E0', 'E1'],
        ['E1', 'E0'],
        ['E1', 'E2'],
        ['E2', 'E0'],
        ['E2', 'E0'],
        ['E2', 'E0'],
        ['E2', 'E13'],
      ]);
      votes(3);
      random('voter');
      pass(2500);
      expect(popup()).toMatchObject({ code: 'E1' });
      pass(5000);
      rest();
      votes(3);
      random('voter');
      pass(3000);
      expect(stage().isOver).toBe(true);
      expect(popup()).toBeNull();
    },
  );
});

describe('in the voter’s place', () => {
  it('by hand: the leader, then straight the next voter', async () => {
    await start();
    votes(3);
    const place = watchPlace();

    expect(place()).toBe('V3');
    random('voter');
    expect(place()).toBe('V3');
    pass(2500);
    expect(place()).toBe('leader E1');
    rest();
    expect(place()).toBe('leader E1');
    pass(3000);
    expect(place()).toBe('V4');
  });

  it('goes as it came once its time is over', async () => {
    await start();
    votes(3);
    const { result } = renderHook(() => {
      const voter = useVoterInfo();

      return useShownVotePopup(voter, useShownVoter(voter));
    });

    random('voter');
    pass(2500);
    rest();
    expect(result.current).toMatchObject({ leaving: null });
    pass(2700);
    expect(result.current).toMatchObject({ leaving: 'out' });
    // The next points don't cut that short, or bring it back.
    random('next');
    expect(result.current).toMatchObject({ leaving: 'out' });
    pass(700);
    expect(result.current).toBeNull();
  });

  it('is cut short by the next points', async () => {
    await start();
    votes(3);
    const { result } = renderHook(() => {
      const voter = useVoterInfo();

      return useShownVotePopup(voter, useShownVoter(voter));
    });

    random('voter');
    pass(2500);
    random('next');
    expect(result.current).toMatchObject({ leaving: 'cut' });
    pass(210);
    expect(result.current).toBeNull();
  });

  it('comes before the next voter, though the 12 is over first', async () => {
    await start();
    votes(3);
    const place = watchPlace();

    random('voter');
    pass(1000);
    rest();
    expect(place()).toBe('V3');
    pass(1500);
    expect(place()).toBe('leader E1');
    pass(3000);
    expect(place()).toBe('V4');
  });

  it('stays while the last voter would come back', async () => {
    await start();
    votes(3);
    const place = watchPlace();

    random('voter');
    // The 12 plays on after its time.
    pass(8000);
    expect(isNewLeaderBusy()).toBe(false);
    expect(place()).toBe('leader E1');
    rest();
    expect(place()).toBe('V4');
  });
});

describe('the results so far', () => {
  // Of 8 voters they come after 4: right after E1 takes the lead.
  it('wait for it, and it stays while they’re up', async () => {
    await start();
    votes(3);
    set({ resultsSoFar: 'top5' });
    const place = watchPlace();

    random('voter');
    pass(3300);
    rest();
    pass(500);
    expect(popup()).not.toBeNull();
    expect(useResultsStore.getState().open).toBeNull();
    pass(1400);
    expect(isNewLeaderBusy()).toBe(false);
    expect(useResultsStore.getState().open?.rows[0].code).toBe('E1');
    expect(place()).toBe('leader E1');
    pass(8000);
    expect(useResultsStore.getState().phase).toBeNull();
    expect(place()).toBe('V4');
  });

  // E1 is level with E0 after seven voters, and first with the last 12.
  const comeback: [string, string][] = [
    ['E0', 'E1'],
    ['E0', 'E1'],
    ['E1', 'E0'],
    ['E0', 'E1'],
    ['E1', 'E0'],
    ['E0', 'E1'],
    ['E1', 'E0'],
    ['E1', 'E2'],
  ];

  it('at the stop with a new leader', async () => {
    await start(undefined, comeback);
    set({ resultsSoFar: 'stop' });
    votes(7);
    const place = watchPlace();

    random('voter');
    expect(stage().isJuryVoting).toBe(false);
    pass(2500);
    expect(place()).toBe('leader E1');
    pass(1000);
    rest();
    pass(500);
    expect(useResultsStore.getState().open).toBeNull();
    pass(1500);
    expect(useResultsStore.getState().open?.kind).toBe('stop');
    expect(place()).toBe('lead E1');
  });

  it('the televote started early takes it away', async () => {
    await start(undefined, comeback);
    set({ resultsSoFar: 'stop' });
    votes(7);
    random('voter');
    pass(2500);
    expect(popup()).not.toBeNull();
    act(endResults);
    expect(popup()).toBeNull();
  });

  it('without the stop the televote has the window at once', async () => {
    await start(undefined, comeback);
    votes(7);
    random('voter');
    pass(3000);
    expect(popup()).toBeNull();
    expect(isNewLeaderBusy()).toBe(false);
  });
});

describe('in a presentation', () => {
  /** On to the moment V3 has given everything. */
  const presentV3 = () => {
    renderHook(() => usePresentationLoop());
    present(
      true,
      useGeneralStore.getState().presentationSettings.presentationSpeedSeconds,
    );
    for (let i = 0; i < 400 && cursor()[0] < 4; i += 1) pass(100);
    expect(cursor()).toEqual([4, 0]);
  };

  it('is over before the next points', async () => {
    await start();
    votes(3);
    set({ juryPointsReveal: 'grouped' });
    // The 12 gets no pause of its own.
    act(() =>
      useGeneralStore
        .getState()
        .setPresentationSettings({ pauseAfterAnimatedPoints: false }),
    );
    presentV3();
    pass(settleMs() + 2800);
    expect(popup()).toMatchObject({ code: 'E1' });
    expect(cursor()).toEqual([4, 0]);
    pass(400);
    expect(cursor()).toEqual([4, 9]);
    expect(popup()).toBeNull();
  });

  it('adds nothing when the 12’s pause is longer', async () => {
    await start();
    votes(3);
    set({ juryPointsReveal: 'grouped' });
    presentV3();
    pass(5800);
    expect(cursor()).toEqual([4, 0]);
    pass(400);
    expect(cursor()).toEqual([4, 9]);
  });

  it('is shorter when it’s fast, never longer when it’s slow', () => {
    expect(getLeaderMs(null)).toBe(3000);
    expect(getLeaderMs(500)).toBe(1500);
    expect(getLeaderMs(2500)).toBe(3000);
    expect(getLeaderMs(7000)).toBe(3000);
  });

  it('then the results, the next voter’s intro and list; never V3 again', async () => {
    await start();
    votes(3);
    set({
      juryPointsReveal: 'list',
      resultsSoFar: 'top5',
      voteIntro: 'presentations',
    });
    const place = watchPlace();

    presentV3();
    const seen: (string | undefined)[] = [];
    const steps: string[] = [];
    const note = (step: string) => {
      if (steps[steps.length - 1] !== step) steps.push(step);
    };

    for (let i = 0; i < 260 && !isLowerPointsListOpen(); i += 1) {
      pass(100);
      if (i === 50) rest();
      if (seen[seen.length - 1] !== place()) seen.push(place());
      if (isNewLeaderBusy() && popup()) note('leader');
      if (useResultsStore.getState().open) note('results');
      if (useVoteIntroStore.getState().intro) note('intro');
    }

    expect(seen).toEqual(['V3', 'leader E1', 'V4']);
    expect(steps).toEqual(['leader', 'results', 'intro']);
  });

  it('is untouched by Pause, and Present goes on after it', async () => {
    await start();
    votes(3);
    set({ juryPointsReveal: 'grouped' });
    presentV3();
    pass(2500);
    present(false);
    expect(popup()).toMatchObject({ code: 'E1' });
    present(true);
    pass(1500);
    expect(cursor()).toEqual([4, 0]);
    pass(1500);
    expect(cursor()).toEqual([4, 9]);
  });

  it('an undo isn’t followed by the same points at once', async () => {
    await start();
    const { result } = renderHook(() => useSimulationActions());

    votes(3);
    set({ juryPointsReveal: 'grouped' });
    act(() =>
      useGeneralStore
        .getState()
        .setPresentationSettings({ pauseAfterAnimatedPoints: false }),
    );
    presentV3();
    pass(3000);
    act(() => result.current.undo());
    expect(cursor()).toEqual([3, 9]);
    pass(2000);
    expect(cursor()).toEqual([3, 9]);
    pass(700);
    expect(cursor()).toEqual([4, 0]);
  });
});

describe('12 points from …', () => {
  it('is off by default', async () => {
    await start();
    random('voter');
    pass(1000);
    expect(popup()).toBeNull();
  });

  it('comes with every voter’s 12, the first one’s too, then the voter is back', async () => {
    usePopups('leaderAndDouze');
    await start();
    const place = watchPlace();

    random('voter');
    pass(400);
    expect(place()).toBe('V0');
    pass(100);
    expect(popup()).toMatchObject({
      kind: 'douze',
      code: 'E0',
      points: 12,
      voterName: 'V0',
    });
    pass(1900);
    expect(place()).toBe('douze E0');
    pass(100);
    expect(place()).toBe('V0');
    expect(isNewLeaderBusy()).toBe(false);
  });

  it('then the new leader, with nobody in between', async () => {
    usePopups('leaderAndDouze');
    await start(undefined, [
      ...TOPS.slice(0, 3),
      // E1 passes E0 with a 10; the 12 is E2's.
      ['E2', 'E1'],
      ...TOPS.slice(4),
    ]);
    votes(3);
    const place = watchPlace();

    random('voter');
    pass(500);
    expect(place()).toBe('douze E2');
    pass(1900);
    expect(place()).toBe('douze E2');
    pass(100);
    expect(place()).toBe('leader E1');
  });

  it('comes with a tapped 12, not with the values before it', async () => {
    usePopups('leaderAndDouze');
    await start();
    for (let i = 0; i < 9; i += 1) random('next');
    pass(1000);
    expect(popup()).toBeNull();
    act(() => board().giveJuryPoints('E5'));
    pass(500);
    expect(popup()).toMatchObject({ kind: 'douze', code: 'E5' });
  });

  it('names a custom system’s own top value, if it has the animation', async () => {
    usePopups('leaderAndDouze');
    useGeneralStore.setState({
      pointsSystem: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value, id) => ({
        id,
        value,
        showDouzePoints: value >= 9,
      })),
    });
    await start();
    random('voter');
    pass(500);
    expect(popup()).toMatchObject({ kind: 'douze', points: 10, code: 'E0' });
    pass(6000);
    rest();

    useGeneralStore.setState((state) => ({
      pointsSystem: state.pointsSystem.map((item) => ({
        ...item,
        showDouzePoints: false,
      })),
    }));
    random('voter');
    pass(1000);
    expect(popup()).toBeNull();
  });

  it('doesn’t hold up a presentation', async () => {
    usePopups('leaderAndDouze');
    await start();
    set({ juryPointsReveal: 'grouped' });
    act(() =>
      useGeneralStore
        .getState()
        .setPresentationSettings({ pauseAfterAnimatedPoints: false }),
    );
    renderHook(() => usePresentationLoop());
    present(true, 7);
    pass(1000);
    pass(500);
    expect(cursor()).toEqual([1, 0]);
    pass(480);
    expect(popup()).toMatchObject({ kind: 'douze' });
    pass(100);
    expect(cursor()).toEqual([1, 9]);
    expect(popup()).toBeNull();
  });

  it('goes when it’s turned down to New leader', async () => {
    usePopups('leaderAndDouze');
    await start();
    random('voter');
    pass(600);
    usePopups('leader');
    expect(popup()).toBeNull();
  });
});
