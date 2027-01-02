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

import { startRealShow } from './realShow';

import { setBoardScreen } from '@/boardScreens/store';
import { usePresentationLoop } from '@/components/presentationPanel/usePresentationLoop';
import { useRandomActions } from '@/components/simulation/columnLayout/useRandomActions';
import { useShownVoter } from '@/components/simulation/columnLayout/useShownVoter';
import { useVoterInfo } from '@/components/simulation/columnLayout/useVoterInfo';
import { useLowerPointsListStore } from '@/lowerPoints/store';
import { toggleResultsByHand } from '@/resultsSoFar/byHand';
import {
  endResults,
  giveWithResults,
  useResultsStore,
} from '@/resultsSoFar/store';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { OpenIntro, useVoteIntroStore } from '@/voteIntro/store';
import { dropVotePopup, useVotePopupsStore } from '@/votePopups/store';

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', async (importOriginal) =>
  Object.fromEntries(
    Object.keys(await importOriginal<object>()).map((key) => [key, vi.fn()]),
  ),
);
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

/*
 * What comes with the votes of a televote given country by country
 * (docs/televote-by-country.md): the intro, the list, the popups, the results
 * and who can still win, on the real finals.
 */

const board = () => useScoreboardStore.getState();
const stage = () => board().getCurrentStage()!;
const results = () => useResultsStore.getState();
const settings = (
  values: Parameters<
    ReturnType<typeof useGeneralStore.getState>['setSettings']
  >[0],
) => act(() => useGeneralStore.getState().setSettings(values));
const present = (isPresenting: boolean) =>
  act(() =>
    useGeneralStore.getState().setPresentationSettings({ isPresenting }),
  );
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
/** The board is done with the last points. */
const rest = () =>
  act(() => {
    board().setBoardTeleportAnimationRunning(false);
    board().resetLastPoints();
  });

const toTelevote = async (year: number) => {
  await startRealShow({ year });
  act(() => board().finishJuryVotingRandomly());
  act(() => {
    endResults();
    board().resetLastPoints();
  });
  useScoreboardStore.temporal.getState().clear();
  vi.useFakeTimers();
};

const giveVote = () =>
  act(() => giveWithResults(() => board().giveRandomJuryPoints()));

beforeAll(async () => {
  await ensureScoreboardEngine();
});

beforeEach(() => {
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
  setBoardScreen(true);
  useGeneralStore.setState({ isGfOnly: true });
  settings({
    televoteGiving: 'country',
    resultsSoFar: 'top5',
    votePopups: 'leader',
    showContenders: true,
    juryPointsReveal: 'list',
    voteIntro: 'presentations',
    flagParade: 'off',
  });
  useGeneralStore.getState().setPresentationSettings({
    isPresenting: false,
    presentationSpeedSeconds: 7,
    pauseAfterAnimatedPoints: true,
  });
});

afterEach(() => {
  present(false);
  cleanup();
  act(() => {
    endResults();
    dropVotePopup();
  });
  setBoardScreen(false);
  act(() => board().leaveEvent());
  settings({ televoteGiving: 'total', enableJuryScaleReveal: false });
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** By year: new leaders as [entry, voter], and who can win before the last 5. */
const FINALS: [number, [string, number][], string[]][] = [
  [2016, [['UA', 37]], ['UA', 'AU', 'RU']],
  [2017, [], []],
  [2018, [['IL', 7]], []],
  [2019, [], ['NL', 'IT']],
  [
    2021,
    [
      ['FR', 14],
      ['IT', 18],
      ['FR', 23],
      ['IT', 24],
      ['FR', 26],
      ['IT', 27],
    ],
    ['IT', 'FR'],
  ],
  [2022, [['UA', 18]], []],
  [2023, [], []],
  [2024, [], ['CH', 'HR']],
  [2025, [], []],
  [2026, [], []],
];

it.each(FINALS)(
  '%i: new leaders, results and who can still win',
  async (year, newLeaders, contenders) => {
    await toTelevote(year);

    const leaders: [string, number][] = [];
    const resultsAfter: number[] = [];
    let canWin: string[] = [];
    let canWinLeft = 0;
    const voters = board().predefinedVotes[stage().id].televote!;
    const count = Object.keys(voters).length;

    for (let i = 1; i <= count; i += 1) {
      giveVote();

      const { phase } = results();

      if (useVotePopupsStore.getState().isDue) {
        pass(4000);
        rest();
        pass(100);
        leaders.push([useVotePopupsStore.getState().popup!.code, i]);
      }
      if (phase === 'during') resultsAfter.push(i);
      if (phase === 'contenders') {
        rest();
        pass(20_000);
        canWinLeft = count - i;
        act(() => toggleResultsByHand());
        pass(1000);
        canWin = results().open!.rows.map((row) => row.code);
      }
      act(() => {
        endResults();
        dropVotePopup();
      });
      rest();
    }

    expect(stage().isOver).toBe(true);
    expect(leaders).toEqual(newLeaders);
    expect(canWin).toEqual(contenders);
    if (contenders.length) expect(canWinLeft).toBe(5);
    expect(resultsAfter).toEqual(
      [10, 20, 30].filter((voted) => count - voted >= 6),
    );
  },
);

describe('a presentation', () => {
  it('runs 2026 to the winner, each voter with intro and list', async () => {
    await toTelevote(2026);

    const intros: OpenIntro[] = [];
    let lists = 0;
    const stops = [
      useVoteIntroStore.subscribe(({ intro }, before) => {
        if (intro && intro !== before.intro) intros.push(intro);
      }),
      useLowerPointsListStore.subscribe(({ list }, before) => {
        if (list && list !== before.list) lists += 1;
      }),
    ];

    renderHook(() => usePresentationLoop());
    present(true);
    for (let i = 0; i < 4000 && !stage().isOver; i += 1) {
      pass(250);
      if (i % 12 === 0) rest();
    }
    stops.forEach((stop) => stop());

    expect(board().winnerCountry?.code).toBe('BG');
    expect(intros).toHaveLength(36);
    expect(new Set(intros.map(({ voter }) => voter.code)).size).toBe(36);
    expect(intros.every(({ isSecondRound }) => isSecondRound)).toBe(true);
    expect(lists).toBe(36);
  });

  it('uses List first after the scale countdown', async () => {
    settings({ enableJuryScaleReveal: true });
    await toTelevote(2026);
    renderHook(() => usePresentationLoop());
    present(true);
    for (let i = 0; i < 40 && !useLowerPointsListStore.getState().list; i += 1)
      pass(250);
    expect(useLowerPointsListStore.getState().list?.rows).toHaveLength(9);
  });
});

describe('by hand', () => {
  const info = () => {
    const { result, unmount } = renderHook(() => useVoterInfo());
    const { current } = result;

    unmount();

    return current;
  };

  it('says whose televote it is', async () => {
    await toTelevote(2026);
    expect(info()).toMatchObject({
      phase: 'jury',
      isTelevote: true,
      isSecondRound: true,
      index: 1,
      total: 36,
      points: 1,
    });
    giveVote();
    expect(info().index).toBe(2);
    expect(info().progress).toBeCloseTo(1 / 36);
  });

  it('names All televotes, and finishes with it', async () => {
    await toTelevote(2026);

    const { result } = renderHook(() => useRandomActions(useVoterInfo()));
    const all = result.current.find(({ id }) => id === 'all')!;

    expect(all.label).toBe('allTelevotes');
    act(() => all.run());
    expect(stage().isOver).toBe(true);
  });

  it('keeps the voter in the window while its 12 plays', async () => {
    await toTelevote(2026);

    const { result } = renderHook(() => useShownVoter(useVoterInfo()));
    const first = result.current.country?.code;

    giveVote();
    expect(result.current.country?.code).toBe(first);
    pass(6000);
    rest();
    pass(6000);
    expect(result.current.country?.code).not.toBe(first);
  });

  it('results when asked for, and who can win near the end', async () => {
    await toTelevote(2024);
    for (let i = 0; i < 12; i += 1) giveVote();
    act(() => {
      endResults();
      dropVotePopup();
    });
    rest();
    act(() => toggleResultsByHand());
    pass(1000);
    expect(results().open).toMatchObject({
      kind: 'during',
      voted: 12,
      voters: 38,
      isSecondRound: true,
    });
    act(() => toggleResultsByHand());
    while (board().televotingProgress < 28) giveVote();
    act(() => {
      endResults();
      dropVotePopup();
    });
    rest();
    act(() => toggleResultsByHand());
    pass(1000);
    expect(results().open?.kind).toBe('contenders');
  });
});
