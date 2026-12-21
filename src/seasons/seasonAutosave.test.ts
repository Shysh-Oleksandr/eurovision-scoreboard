import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { createSeasonAutosave, type AutosaveReason } from './seasonAutosave';

import { Country, EventStage, StageVotingMode, VotingCountry } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';

/*
 * Spec §3: inside a season the open contest saves when a stage ends, when
 * a winner is decided and a few seconds after a setup edit, never on each
 * vote (database traffic around Eurovision week). Driven through the real
 * scoreboard and setup stores.
 */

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
  qualifiesTo?: EventStage['qualifiesTo'],
): EventStage => ({
  id,
  name: id,
  order,
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  countries: entries.map(entry),
  votingCountries: entries.map(
    (code) => ({ code, name: code, flag: '' } as VotingCountry),
  ),
  runningOrder: entries,
  isOver: false,
  isJuryVoting: true,
  qualifiesTo,
});

const board = () => useScoreboardStore.getState();
const SETUP_DELAY = 5000;

const startShow = async (stages: EventStage[]) => {
  board().setEventStages(stages);
  await board().startEvent();
};

describe('season autosave', () => {
  let save: ReturnType<typeof vi.fn<(reason: AutosaveReason) => void>>;
  let paused: boolean;
  let stop: () => void;

  beforeAll(async () => {
    useGeneralStore.setState((s) => ({
      settings: {
        ...s.settings,
        enablePredefinedVotes: false,
        autoStartPresentation: false,
      },
    }));
    await ensureScoreboardEngine();
  });

  beforeEach(() => {
    save = vi.fn<(reason: AutosaveReason) => void>();
    paused = false;
  });

  afterEach(() => {
    stop?.();
    vi.useRealTimers();
  });

  const watch = () => {
    stop = createSeasonAutosave({
      save,
      isPaused: () => paused,
      setupDelayMs: SETUP_DELAY,
    }).start();
  };

  it('never saves on a vote', async () => {
    await startShow([stage('GF', 0, codes('G', 15))]);
    watch();

    for (let i = 0; i < 25; i += 1) board().givePredefinedJuryPoint();

    expect(save).not.toHaveBeenCalled();
  });

  it('saves when a stage ends, once', async () => {
    await startShow([
      stage('SF1', 0, codes('S', 15), [{ targetStageId: 'GF', amount: 5 }]),
      stage('GF', 1, codes('G', 12)),
    ]);
    watch();

    board().finishJuryVotingRandomly();
    expect(save).not.toHaveBeenCalled();
    board().finishTelevoteVotingRandomly();

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('stage-end');
  });

  it('saves when the winner is decided', async () => {
    await startShow([stage('GF', 0, codes('G', 15))]);
    watch();

    board().finishJuryVotingRandomly();
    board().finishTelevoteVotingRandomly();

    expect(board().winnerCountry).not.toBeNull();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('winner');
  });

  it('saves a few seconds after setup edits, once for several', async () => {
    vi.useFakeTimers();
    await startShow([stage('GF', 0, codes('G', 15))]);
    watch();

    useCountriesStore
      .getState()
      .setBulkCountryOdds({ G1: { juryOdds: 90, televoteOdds: 90 } }, false);
    vi.advanceTimersByTime(SETUP_DELAY / 2);
    useGeneralStore.setState((s) => ({
      settings: { ...s.settings, contestDescription: 'My season' },
    }));
    vi.advanceTimersByTime(SETUP_DELAY - 1);
    expect(save).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('setup');
  });

  it('doesn’t save what a load puts on the board', async () => {
    await startShow([stage('GF', 0, codes('G', 15))]);
    watch();

    paused = true;
    board().finishJuryVotingRandomly();
    board().finishTelevoteVotingRandomly();

    expect(save).not.toHaveBeenCalled();
  });
});
