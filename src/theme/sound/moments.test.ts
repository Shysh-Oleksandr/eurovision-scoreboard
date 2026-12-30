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

import { watchSoundMoments } from './moments';

import { setBoardScreen } from '@/boardScreens/store';
import {
  type RandomAction,
  useRandomActions,
} from '@/components/simulation/columnLayout/useRandomActions';
import { useVoterInfo } from '@/components/simulation/columnLayout/useVoterInfo';
import { useSimulationActions } from '@/components/simulation/hooks/useSimulationActions';
import {
  cancelFlagParade,
  pauseFlagParade,
  playFlagParade,
  resumeFlagParade,
  skipFlagParade,
} from '@/flagParade/store';
import {
  type Country,
  type EventStage,
  StageVotingMode,
  type VotingCountry,
} from '@/models';
import type { ResultsSoFar } from '@/resultsSoFar/moments';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { openVoteIntro, skipVoteIntro } from '@/voteIntro/store';
import { useVotePopupsStore } from '@/votePopups/store';

/*
 * When the moments with a screen of their own play and stop, on the real
 * stores (docs/sound-library.md §4).
 */

const calls = vi.hoisted(() => [] as string[]);

vi.mock('./player', () => ({
  playSound: (moment: string) => calls.push(`play ${moment}`),
  stopSound: (moment: string) => calls.push(`stop ${moment}`),
  holdSound: (moment: string) => calls.push(`hold ${moment}`),
  resumeSound: (moment: string) => calls.push(`resume ${moment}`),
}));
vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', async (importOriginal) => {
  const actual = await importOriginal<object>();

  return Object.fromEntries(Object.keys(actual).map((key) => [key, vi.fn()]));
});
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/hooks/useConfirmation', () => ({
  useConfirmation: () => ({ confirm: vi.fn() }),
}));

const ENTRIES = Array.from({ length: 10 }, (_, i) => `E${i}`);

const final = (votingMode: StageVotingMode): EventStage => ({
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
  votingCountries: ['V0', 'V1', 'V2'].map(
    (code) => ({ code, name: code, flag: '' } as VotingCountry),
  ),
  runningOrder: ENTRIES,
  isOver: false,
  isJuryVoting: true,
});

const board = () => useScoreboardStore.getState();
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const rest = () => {
  pass(3300);
  act(() => {
    board().setBoardTeleportAnimationRunning(false);
    board().resetLastPoints();
  });
  pass(600);
};
const random = (id: RandomAction['id']) => {
  const { result, unmount } = renderHook(() =>
    useRandomActions(useVoterInfo()),
  );

  act(() => result.current.find((action) => action.id === id)!.run());
  unmount();
};
const undo = () => {
  const { result, unmount } = renderHook(() => useSimulationActions());

  act(() => result.current.undo());
  unmount();
};

let stopWatching = () => {};

const start = async (
  resultsSoFar: ResultsSoFar,
  votingMode = StageVotingMode.JURY_AND_TELEVOTE,
) => {
  useGeneralStore.getState().setSettings({
    resultsSoFar,
    voteIntro: 'presentations',
    votePopups: 'off',
    juryPointsReveal: 'individual',
  });
  board().setEventStages([final(votingMode)]);
  await board().startEvent();
  useScoreboardStore.temporal.getState().clear();
  stopWatching = watchSoundMoments();
  vi.useFakeTimers();
};

beforeAll(() => ensureScoreboardEngine());

beforeEach(() => {
  calls.length = 0;
  setBoardScreen(true);
});

afterEach(() => {
  cleanup();
  stopWatching();
  act(() => setBoardScreen(false));
  vi.useRealTimers();
});

describe('the flag parade', () => {
  it('has one track, held while paused and faded out when skipped', async () => {
    await start('off');
    act(() => playFlagParade());
    pass(4000);
    expect(calls).toEqual(['play flagParade']);

    act(() => pauseFlagParade());
    act(() => resumeFlagParade());
    act(() => skipFlagParade());
    expect(calls.slice(1)).toEqual([
      'hold flagParade',
      'resume flagParade',
      'stop flagParade',
    ]);
  });

  it('stops when it is taken away', async () => {
    await start('off');
    act(() => playFlagParade());
    act(() => cancelFlagParade());

    expect(calls).toEqual(['play flagParade', 'stop flagParade']);
  });
});

it('plays the vote intro with its card and stops with it', async () => {
  await start('off');
  act(() => void openVoteIntro({ stepMs: 2500, onEnd: () => {} }));
  expect(calls).toEqual(['play voteIntro']);
  act(() => void skipVoteIntro());

  expect(calls).toEqual(['play voteIntro', 'stop voteIntro']);
});

it('plays New leader once per popup, and not for 12 points', async () => {
  await start('off');

  const show = (kind: 'leader' | 'douze', key: number) =>
    act(() =>
      useVotePopupsStore.setState({ popup: { kind, code: 'E0', key } }),
    );

  show('douze', 1);
  show('leader', 2);
  act(() => useVotePopupsStore.setState({ isOver: true }));
  show('leader', 3);

  expect(calls).toEqual(['play newLeader', 'play newLeader']);
});

/** What started; the 12's fade has its own test. */
const played = () => calls.filter((call) => call.startsWith('play'));

describe('the end of the jury vote', () => {
  it('plays as the stop before the televote comes up', async () => {
    await start('top5');
    random('all');
    expect(played()).toEqual([]);
    rest();

    expect(played()).toEqual(['play juryVoteOver']);
  });

  it('plays without the stop too, once the points have cleared', async () => {
    await start('off');
    random('all');
    pass(500);
    expect(played()).toEqual([]);
    rest();

    expect(played()).toEqual(['play juryVoteOver']);
  });

  it('says nothing when it is undone, or the televote has started', async () => {
    await start('off');
    random('all');
    undo();
    rest();
    expect(played()).toEqual([]);

    random('all');
    random('all');
    rest();
    pass(7000);
    expect(played()).toEqual([]);
  });

  it('says nothing when there is no televote', async () => {
    await start('off', StageVotingMode.JURY_ONLY);
    random('all');
    rest();
    pass(7000);

    expect(played()).toEqual([]);
  });
});

describe('the 12 points sound', () => {
  const setDouze = (codes: string[]) =>
    act(() =>
      board().setEventStages(
        board().eventStages.map((stage) => ({
          ...stage,
          countries: stage.countries.map((country) => ({
            ...country,
            showDouzePointsAnimation: codes.includes(country.code),
          })),
        })),
      ),
    );

  it('fades once the animation is over, unless another 12 follows', async () => {
    await start('off');
    setDouze(['E0']);
    pass(3000);
    setDouze([]);
    pass(500);
    setDouze(['E1']);
    pass(3000);
    expect(calls).toEqual([]);
    setDouze([]);
    pass(900);
    expect(calls).toEqual([]);
    pass(8000);
    expect(calls).toEqual(['stop douzePoints']);
  });
});
