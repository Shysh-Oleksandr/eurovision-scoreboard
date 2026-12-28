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

import { canPlayByHand } from './rules';
import type { FlagParade } from './settings';
import {
  cancelFlagParade,
  isFlagParadeUp,
  openFlagParade,
  playFlagParade,
  skipFlagParade,
  skipParadeCard,
  useFlagParadeStore,
} from './store';

import { setBoardScreen } from '@/boardScreens/store';
import { usePresentationLoop } from '@/components/presentationPanel/usePresentationLoop';
import { useShownVoter } from '@/components/simulation/columnLayout/useShownVoter';
import { useVoterInfo } from '@/components/simulation/columnLayout/useVoterInfo';
import { useSimulationActions } from '@/components/simulation/hooks/useSimulationActions';
import { cancelLowerPointsList } from '@/lowerPoints/store';
import { Country, EventStage, StageVotingMode, VotingCountry } from '@/models';
import { playHaptic } from '@/native/haptics';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { cancelVoteIntro, useVoteIntroStore } from '@/voteIntro/store';

/*
 * The parade's sequence (docs/flag-parade.md §3) on the real store: when it
 * plays, how it's skipped and held, what follows, and that it never gives or
 * loses a point.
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

// Enough for ten values: SE, NO, FI and LT are named below.
const CODES = 'SE NO FI DK IS EE LV LT PL CZ SK HU'.split(' ');

const final = (overrides: Partial<EventStage> = {}): EventStage => ({
  id: 'GF',
  name: 'Final',
  order: 0,
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  isLastStage: true,
  countries: CODES.map(
    (code): Country => ({
      code,
      name: code,
      juryPoints: 0,
      televotePoints: 0,
      points: 0,
      lastReceivedPoints: null,
    }),
  ),
  votingCountries: ['PT', 'ES', 'IT'].map(
    (code) => ({ code, name: code, flag: '' } as VotingCountry),
  ),
  runningOrder: CODES,
  isOver: false,
  isJuryVoting: true,
  ...overrides,
});

const board = () => useScoreboardStore.getState();
const cursor = () => [board().votingCountryIndex, board().votingPointsIndex];
const up = () => useFlagParadeStore.getState();
const card = () => (up().parade ? up().index + 1 : 0);
const intro = () => useVoteIntroStore.getState().intro;
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const set = (
  settings: Partial<ReturnType<typeof useGeneralStore.getState>['settings']>,
) => useGeneralStore.getState().setSettings(settings);
const present = (isPresenting: boolean) =>
  act(() =>
    useGeneralStore.getState().setPresentationSettings({ isPresenting }),
  );

const start = async (stage = final()) => {
  board().setEventStages([stage]);
  await board().startEvent();
  useScoreboardStore.temporal.getState().clear();
  vi.useFakeTimers();
  vi.clearAllMocks();
};

/** The loop runs, and the parade is on its first card. */
const presentParade = async (stage?: EventStage) => {
  await start(stage);
  renderHook(() => usePresentationLoop());
  present(true);
  pass(1000);
};

const OUT_AND_BOARD = 560 + 1500;

beforeAll(async () => {
  await ensureScoreboardEngine();
});

beforeEach(() => {
  setBoardScreen(true);
  useScoreboardStore.setState({ realShow: null });
  set({
    enablePredefinedVotes: false,
    isPickQualifiersMode: false,
    juryPointsReveal: 'list',
    resultsSoFar: 'off',
    flagParade: 'finals',
    voteIntro: 'presentations',
    voteIntroLook: 'theme',
    votePopups: 'off',
  });
  useGeneralStore.getState().setPresentationSettings({
    isPresenting: false,
    presentationSpeedSeconds: 5,
  });
});

afterEach(() => {
  cleanup();
  cancelFlagParade();
  cancelLowerPointsList();
  cancelVoteIntro();
  setBoardScreen(false);
  vi.useRealTimers();
});

describe('in a presentation', () => {
  it('shows every entry, then the board at 0, then the first voter’s intro', async () => {
    await presentParade();
    expect(card()).toBe(1);
    expect(playHaptic).toHaveBeenCalledTimes(1);

    for (let i = 2; i <= CODES.length; i += 1) {
      pass(1600);
      expect(card()).toBe(i);
    }
    expect(up().phase).toBe('cards');

    pass(1600);
    expect(up().phase).toBe('board');
    expect(intro()).toBeNull();
    pass(OUT_AND_BOARD);
    expect(isFlagParadeUp()).toBe(false);
    expect(intro()?.voter.code).toBe('PT');
    expect(cursor()).toEqual([0, 0]);
    expect(useScoreboardStore.temporal.getState().pastStates).toHaveLength(0);
  });

  it('goes straight on to the first points with the intro off', async () => {
    set({ voteIntro: 'off', juryPointsReveal: 'individual' });
    await presentParade();
    act(() => skipFlagParade());
    pass(OUT_AND_BOARD);
    expect(isFlagParadeUp()).toBe(false);
    expect(cursor()).toEqual([0, 1]);
  });

  it('is faster with the speed slider, from the next card on, never slower', async () => {
    await presentParade();
    useGeneralStore
      .getState()
      .setPresentationSettings({ presentationSpeedSeconds: 7 });
    pass(1600);
    expect(card()).toBe(2);
    pass(1201);
    expect(card()).toBe(3);

    useGeneralStore
      .getState()
      .setPresentationSettings({ presentationSpeedSeconds: 0 });
    pass(1201);
    expect(card()).toBe(4);
    pass(1600);
    expect(card()).toBe(5);
  });

  it('a tap goes to the next card, on the last one to the board, then on', async () => {
    await presentParade();
    for (let i = 2; i <= CODES.length; i += 1) {
      act(() => void skipParadeCard());
      expect(card()).toBe(i);
    }
    act(() => void skipParadeCard());
    expect(up().phase).toBe('board');
    act(() => void skipParadeCard());
    expect(isFlagParadeUp()).toBe(false);
    expect(intro()?.voter.code).toBe('PT');
    expect(skipParadeCard()).toBe(false);
  });

  it('Pause holds the card, a tap still goes on, Present carries on', async () => {
    await presentParade();
    pass(1600);
    present(false);
    pass(20_000);
    expect(card()).toBe(2);
    expect(up().isHeld).toBe(true);

    act(() => void skipParadeCard());
    expect(card()).toBe(3);
    pass(20_000);
    expect(card()).toBe(3);

    // It has had its time.
    present(true);
    pass(1);
    expect(card()).toBe(4);
    pass(1600);
    expect(card()).toBe(5);
    act(() => skipFlagParade());
    pass(OUT_AND_BOARD);
    expect(intro()?.voter.code).toBe('PT');
  });

  it('skipped while it’s held, the board is back and nothing follows', async () => {
    await presentParade();
    present(false);
    act(() => skipFlagParade());
    expect(isFlagParadeUp()).toBe(false);
    pass(10_000);
    expect(cursor()).toEqual([0, 0]);
    expect(intro()).toBeNull();

    present(true);
    pass(1000);
    expect(isFlagParadeUp()).toBe(false);
    expect(intro()?.voter.code).toBe('PT');
  });

  it('Undo skips all of it', async () => {
    await presentParade();
    const { result } = renderHook(() => useSimulationActions());

    expect(result.current.canUndo).toBe(true);
    act(() => result.current.undo());
    expect(up().phase).toBe('board');
    pass(OUT_AND_BOARD);
    expect(intro()?.voter.code).toBe('PT');
  });

  it('comes once per start of a stage', async () => {
    await presentParade();
    act(() => skipFlagParade());
    pass(OUT_AND_BOARD);
    expect(openFlagParade(vi.fn())).toBe(false);

    vi.useRealTimers();
    present(false);
    await act(() => board().startEvent());
    expect(openFlagParade(vi.fn())).toBe(true);
  });

  it('plays before a televote-only final, which starts at the last country', async () => {
    await presentParade(
      final({
        votingMode: StageVotingMode.TELEVOTE_ONLY,
        isJuryVoting: false,
      }),
    );
    expect(board().votingCountryIndex).toBeGreaterThan(0);
    expect(card()).toBe(1);
    act(() => skipFlagParade());
    pass(OUT_AND_BOARD);
    expect(isFlagParadeUp()).toBe(false);
    expect(board().televotingProgress).toBe(1);
  });

  it('plays before a jury that announces all at once', async () => {
    await presentParade(final({ overrides: { juryAnnouncement: 'together' } }));
    expect(card()).toBe(1);
  });

  it('isn’t played once points have been given', async () => {
    await start();
    act(() => board().givePredefinedJuryPoint());
    renderHook(() => usePresentationLoop());
    present(true);
    pass(1000);
    expect(isFlagParadeUp()).toBe(false);
  });

  it('shows the entry on the card where the voter is, then the voter', async () => {
    await start();
    const { result } = renderHook(() => {
      usePresentationLoop();

      return useShownVoter(useVoterInfo());
    });

    expect(result.current.country?.code).toBe('PT');
    present(true);
    pass(1000 + 1600);
    expect(result.current).toMatchObject({
      phase: 'parade',
      index: 2,
      total: CODES.length,
      country: { code: 'NO' },
    });

    act(() => skipFlagParade());
    pass(1000);
    expect(result.current.country?.code).toBe('NO');
    pass(OUT_AND_BOARD);
    expect(result.current).toMatchObject({
      phase: 'jury',
      country: { code: 'PT' },
    });
  });
});

describe('which stages', () => {
  const semi = { qualifiesTo: [{ targetStageId: 'X', amount: 4 }] };
  const sameFlag = {
    countries: final().countries.map((c, i) => ({
      ...c,
      code: `custom-nf-${i}`,
      flag: 'https://example.com/dk.svg',
    })),
  };
  const five = { countries: final().countries.slice(0, 5) };

  it.each([
    ['finals', 'a final', {}, true],
    ['finals', 'a semi-final', semi, false],
    ['finals', 'five entries', five, false],
    ['finals', 'one flag for all', sameFlag, false],
    ['all', 'a semi-final', semi, true],
    ['all', 'one flag for all', sameFlag, false],
    ['off', 'a final', {}, false],
    ['nonsense', 'a final', {}, true],
  ] as [FlagParade, string, Partial<EventStage>, boolean][])(
    '%s: %s',
    async (flagParade, _, overrides, plays) => {
      set({ flagParade });
      await start(final(overrides));
      expect(openFlagParade(vi.fn())).toBe(plays);
    },
  );

  it('not a what-if, but the real show', async () => {
    await start();
    useScoreboardStore.setState({
      realShow: { year: 2023, whatIf: { only: 'jury' } },
    });
    expect(openFlagParade(vi.fn())).toBe(false);
    useScoreboardStore.setState({ realShow: { year: 2023 } });
    expect(openFlagParade(vi.fn())).toBe(true);
  });

  it('never without a board to stand in for', async () => {
    await start();
    setBoardScreen(false);
    expect(openFlagParade(vi.fn())).toBe(false);
    act(() => playFlagParade());
    expect(isFlagParadeUp()).toBe(false);
  });
});

describe('by hand', () => {
  it('plays with the setting off, and ends with the board', async () => {
    set({ flagParade: 'off' });
    await start(final({ countries: final().countries.slice(0, 2) }));
    act(() => playFlagParade());
    expect(card()).toBe(1);
    pass(1600);
    expect(card()).toBe(2);
    pass(1600);
    expect(isFlagParadeUp()).toBe(false);
    expect(up().outcome).toBe('done');
    pass(20_000);
    expect(cursor()).toEqual([0, 0]);
  });

  it('counts: Present starts with the first voter', async () => {
    await start();
    act(() => playFlagParade());
    act(() => skipFlagParade());
    renderHook(() => usePresentationLoop());
    present(true);
    pass(1000);
    expect(isFlagParadeUp()).toBe(false);
    expect(intro()?.voter.code).toBe('PT');
  });

  it('Present during it: it goes on, then the presentation', async () => {
    await start();
    renderHook(() => usePresentationLoop());
    act(() => playFlagParade());
    pass(1600);
    present(true);
    pass(1600);
    expect(card()).toBe(3);
    act(() => skipFlagParade());
    expect(up().phase).toBe('board');
    pass(OUT_AND_BOARD);
    expect(intro()?.voter.code).toBe('PT');
  });

  it('is offered until the first points, and again after an undo to 0', async () => {
    await start();
    const isOffered = () => canPlayByHand(board().getCurrentStage(), board());

    expect(isOffered()).toBe(true);
    act(() => board().givePredefinedJuryPoint());
    expect(isOffered()).toBe(false);
    act(() => useScoreboardStore.temporal.getState().undo());
    expect(isOffered()).toBe(true);
  });
});

describe('what takes it away', () => {
  it.each([
    ['a vote', () => board().givePredefinedJuryPoint()],
    ['All juries', () => board().finishJuryVotingRandomly()],
    ['the board leaving', () => setBoardScreen(false)],
    [
      'an entry withdrawn',
      () =>
        useScoreboardStore.setState((state) => ({
          eventStages: state.eventStages.map((stage) => ({
            ...stage,
            countries: stage.countries.slice(1),
          })),
        })),
    ],
  ])('%s', async (_, change) => {
    await start();
    act(() => playFlagParade());
    act(() => void change());
    expect(isFlagParadeUp()).toBe(false);
    expect(up().outcome).toBe('dropped');
  });

  it('turned off, the vote goes on without it', async () => {
    await presentParade();
    act(() => set({ flagParade: 'off' }));
    pass(OUT_AND_BOARD);
    expect(intro()?.voter.code).toBe('PT');
  });
});

describe('the cards', () => {
  const cards = () =>
    up().parade?.entries.map(({ entry, number, artist, song }) => [
      entry.code,
      number,
      artist,
      song,
    ]);

  it('come in the running order, with their numbers and songs', async () => {
    useCountriesStore.setState({
      contestSongs: {
        LT: { artist: 'Silvester Belt', song: 'Luktelk' },
        SE: { artist: 'SE', song: 'Only the song' },
        NO: null,
      },
    });
    await start(
      final({
        countries: final().countries.slice(0, 3).concat(final().countries[7]),
        runningOrder: ['LT', 'FI', 'XX', 'SE'],
      }),
    );
    act(() => playFlagParade());
    expect(cards()).toEqual([
      ['LT', 1, 'Silvester Belt', 'Luktelk'],
      ['FI', 2, undefined, undefined],
      ['SE', 3, undefined, 'Only the song'],
      // Not in the order: last, and no number.
      ['NO', null, undefined, undefined],
    ]);
    useCountriesStore.setState({ contestSongs: {} });
  });

  it('come A–Z without numbers when there’s no running order', async () => {
    await start(final({ runningOrder: undefined }));
    act(() => playFlagParade());
    expect(cards()?.map(([code, number]) => [code, number])).toEqual(
      [...CODES].sort().map((code) => [code, null]),
    );
  });
});
