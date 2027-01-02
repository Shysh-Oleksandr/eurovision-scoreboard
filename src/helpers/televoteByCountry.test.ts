import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  applyContestSnapshotToStores,
  buildContestSnapshotFromStores,
  SimulationLoadOptions,
} from './contestSnapshot';
import { startRealShow } from './realShow';

import { StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { getVoterIndex } from '@/state/scoreboard/ballotRound';
import {
  boardBallots,
  isTelevoteTotalsOnly,
} from '@/state/scoreboard/boardBallots';
import { createStageComparator } from '@/state/scoreboard/helpers';
import { useScoreboardStore } from '@/state/scoreboardStore';
import type { Contest } from '@/types/contest';
import type { ContestSnapshot } from '@/types/contestSnapshot';

vi.mock('@/theme/playThemeSound', () => ({
  playThemeSound: vi.fn(),
  notifyThemeSoundStageFinished: vi.fn(),
  playThemeSoundPointsAwardedIfNonDouze: vi.fn(),
}));
vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));

/*
 * The televote country by country (docs/televote-by-country.md) through the
 * real stores: the real finals with the real ballots, each way to give them,
 * held to the board their totals end on.
 */

const YEARS = [2016, 2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025, 2026];

const board = () => useScoreboardStore.getState();
const stage = () => board().getCurrentStage()!;
const voters = () => useCountriesStore.getState().getStageVotingCountries();
const voter = () => useCountriesStore.getState().getVotingCountry();
const votesOf = (code: string) =>
  board().predefinedVotes[stage().id].televote![code];
const undo = () => useScoreboardStore.temporal.getState().undo();

const choose = (televoteGiving: 'total' | 'country') =>
  useGeneralStore.getState().setSettings({ televoteGiving });

const ranking = () =>
  [...stage().countries]
    .sort(createStageComparator(stage(), board().predefinedVotes[stage().id]))
    .map(({ code, points, juryPoints, televotePoints, isVotingFinished }) => ({
      code,
      points,
      juryPoints,
      televotePoints,
      isVotingFinished,
    }));

const startFinal = async (
  year: number,
  whatIf?: Parameters<typeof startRealShow>[0]['whatIf'],
) => {
  await startRealShow({ year, whatIf });
};

const toTelevote = async (year: number) => {
  await startFinal(year);
  board().finishJuryVotingRandomly();
  expect(stage().isJuryVoting).toBe(false);
  useScoreboardStore.temporal.getState().clear();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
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
  useGeneralStore.setState({ isGfOnly: true });
  choose('country');
});

afterEach(() => {
  choose('total');
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('the real finals', () => {
  it.each(YEARS)('%i ends as it does with totals', async (year) => {
    choose('total');
    await toTelevote(year);
    board().finishTelevoteVotingRandomly();

    const totals = { ranking: ranking(), winner: board().winnerCountry?.code };

    choose('country');
    await toTelevote(year);

    const count = voters().length;

    for (let i = 0; i < count; i += 1) {
      expect(stage().isOver).toBe(false);
      expect(voter()?.code).toBe(voters()[i].code);
      // Each way to give a vote takes its turn.
      if (i % 3 === 0) board().giveRandomJuryPoints();
      else if (i % 3 === 1) {
        board().givePredefinedJuryPointsGrouped();
        board().givePredefinedJuryPointsGrouped();
      } else {
        for (let p = 0; p < 10; p += 1) board().givePredefinedJuryPoint();
      }
      expect(board().televotingProgress).toBe(i + 1);
    }

    expect(stage().isOver).toBe(true);
    expect(stage().isJuryVoting).toBe(false);
    expect(ranking()).toEqual(totals.ranking);
    expect(board().winnerCountry?.code).toBe(totals.winner);
    expect(voter()).toBeUndefined();
  });

  it('2016: Ukraine takes the lead with the 37th of 42', async () => {
    await toTelevote(2016);
    expect(voters()).toHaveLength(42);

    const leaders: string[] = [];

    for (let i = 0; i < 42; i += 1) {
      board().giveRandomJuryPoints();
      leaders.push(ranking()[0].code);
    }
    expect(leaders[35]).toBe('AU');
    expect(leaders[36]).toBe('UA');
  });

  it('All televotes finishes from wherever it is', async () => {
    choose('total');
    await toTelevote(2025);
    board().finishTelevoteVotingRandomly();

    const totals = ranking();

    choose('country');
    await toTelevote(2025);
    board().giveRandomJuryPoints();
    board().givePredefinedJuryPoint();
    board().finishTelevoteVotingRandomly();
    expect(stage().isOver).toBe(true);
    expect(ranking()).toEqual(totals);
  });

  it('a what-if of the televote only starts with it', async () => {
    await startFinal(2019, { only: 'televote' });
    expect(stage().votingMode).toBe(StageVotingMode.TELEVOTE_ONLY);
    expect(voter()?.code).toBe(voters()[0].code);
    board().finishTelevoteVotingRandomly();
    expect(board().winnerCountry?.code).toBe('NO');
  });
});

describe('points by hand', () => {
  it('rewrite the voter’s televote ballot, not its jury’s', async () => {
    await toTelevote(2026);

    const { code } = voter()!;
    const { jury } = board().predefinedVotes[stage().id];
    const before = votesOf(code);
    const given = before.map((vote) => vote.countryCode);
    const pick = stage().countries.find(
      (c) => c.code !== code && !given.includes(c.code),
    )!.code;
    const was = stage().countries.find((c) => c.code === pick)!;

    board().giveJuryPoints(pick);

    const now = stage().countries.find((c) => c.code === pick)!;

    expect(now.televotePoints - was.televotePoints).toBe(1);
    expect(now.juryPoints).toBe(was.juryPoints);
    expect(votesOf(code).find((vote) => vote.points === 1)?.countryCode).toBe(
      pick,
    );
    expect(board().predefinedVotes[stage().id].jury).toBe(jury);
  });

  it('leave the stats knowing who gave them', async () => {
    await toTelevote(2026);
    for (let v = 0; v < 36; v += 1) {
      const { code } = voter()!;
      const others = stage().countries.filter((c) => c.code !== code);

      for (let i = 0; i < 10; i += 1) {
        board().giveJuryPoints(others[(v + i * 2) % others.length].code);
      }
    }

    const votes = board().predefinedVotes[stage().id];

    expect(stage().isOver).toBe(true);
    expect(isTelevoteTotalsOnly(stage(), votes)).toBe(false);
    expect(boardBallots(stage().countries, votes, 'televote')).not.toBeNull();
    expect(boardBallots(stage().countries, votes, 'jury')).not.toBeNull();
  });

  it('follow the televote’s own points system', async () => {
    await toTelevote(2026);

    const values = [1, 3, 5].map((value, id) => ({
      id,
      value,
      showDouzePoints: value === 5,
    }));

    useGeneralStore.setState({ televotePointsSystem: values });
    useGeneralStore.getState().setSettings({ splitPointsSystem: true });
    useScoreboardStore.getState().predefineVotesForStage(stage());

    const before = stage().countries;

    expect(board().getVotingPoints()).toBe(1);
    board().giveRandomJuryPoints();

    const given = stage()
      .countries.map((c, i) => c.televotePoints - before[i].televotePoints)
      .filter(Boolean)
      .sort();

    useGeneralStore.getState().setSettings({ splitPointsSystem: false });
    expect(given).toEqual([1, 3, 5]);
    expect(board().televotingProgress).toBe(1);
  });

  it('can’t be totals', async () => {
    await toTelevote(2026);

    const before = ranking();

    board().giveTelevotePoints(voter()!.code, 100);
    board().givePredefinedTelevotePoints();
    expect(ranking()).toEqual(before);
  });
});

describe('the choice', () => {
  it('counts until the first points, both ways', async () => {
    await toTelevote(2026);
    choose('total');

    // The entry the totals start with: last with the juries.
    const entry = voter()!.code;

    expect(stage().countries.some((c) => c.code === entry)).toBe(true);
    expect(ranking().slice(-1)[0].code).toBe(entry);
    choose('country');
    board().givePredefinedJuryPoint();
    choose('total');
    expect(voter()?.code).toBe(voters()[0].code);
    board().giveRandomJuryPoints();
    expect(board().televotingProgress).toBe(1);

    undo();
    undo();
    expect(stage().televoteByCountry).toBeUndefined();
    expect(voter()?.code).toBe(entry);
    board().givePredefinedTelevotePoints();
    choose('country');
    board().givePredefinedJuryPoint();
    expect(stage().countries.filter((c) => c.isVotingFinished)).toHaveLength(1);
    expect(stage().televoteByCountry).toBeUndefined();
  });

  it('an undo goes back into the jury vote', async () => {
    await startFinal(2026);

    const juries = voters().length;

    for (let i = 0; i < juries; i += 1) board().giveRandomJuryPoints();
    board().giveRandomJuryPoints();
    expect(stage().televoteByCountry).toBe(true);
    for (let i = 0; i < 6 && !stage().isJuryVoting; i += 1) undo();
    expect(stage().isJuryVoting).toBe(true);
    expect(board().televotingProgress).toBe(0);
    expect(getVoterIndex(board(), 'jury')).toBe(juries - 1);
  });
});

it('skips a voter without a televote ballot', async () => {
  await toTelevote(2026);

  const [first, second] = voters();

  useScoreboardStore.setState((state) => {
    const votes = state.predefinedVotes[stage().id];
    const televote = Object.fromEntries(
      Object.entries(votes.televote!).filter(([code]) => code !== first.code),
    );

    return {
      predefinedVotes: {
        ...state.predefinedVotes,
        [stage().id]: { ...votes, televote },
      },
    };
  });
  expect(voter()?.code).toBe(second.code);
});

describe('saved', () => {
  const save = () =>
    JSON.parse(JSON.stringify(buildContestSnapshotFromStores())) as Pick<
      ContestSnapshot,
      'setup'
    >;
  const load = (snapshot: unknown, option: SimulationLoadOptions) =>
    applyContestSnapshotToStores(
      snapshot as ContestSnapshot,
      { _id: 'c', name: 'Saved', year: 2026 } as unknown as Contest,
      false,
      {
        generalInfo: true,
        theme: false,
        setup: true,
        simulation: true,
        simulationLoadOption: option,
      },
    );

  it.each([SimulationLoadOptions.RESULTS, SimulationLoadOptions.RESUME])(
    'in the middle, it goes on at the same voter (%s)',
    async (option) => {
      await toTelevote(2026);
      for (let i = 0; i < 12; i += 1) board().giveRandomJuryPoints();
      board().givePredefinedJuryPoint();
      board().givePredefinedJuryPoint();

      const before = ranking();
      const { code } = voter()!;
      const snapshot = save();

      choose('total');
      await load(snapshot, option);
      expect(stage().televoteByCountry).toBe(true);
      expect(voter()?.code).toBe(code);
      expect(board().votingPointsIndex).toBe(2);
      expect(ranking()).toEqual(before);
      board().finishTelevoteVotingRandomly();
      expect(board().winnerCountry?.code).toBe('BG');
    },
  );

  it('watched again, it follows the choice from the start', async () => {
    await toTelevote(2026);
    board().finishTelevoteVotingRandomly();

    const snapshot = save();

    choose('total');
    await load(snapshot, SimulationLoadOptions.PRESENTATION);
    expect(stage().televoteByCountry).toBeUndefined();
  });

  it('keeps the stage’s own choice, yes and no', async () => {
    await toTelevote(2026);

    for (const own of [true, false]) {
      useCountriesStore.setState((state) => ({
        configuredEventStages: state.configuredEventStages.map((s) => ({
          ...s,
          overrides: { ...s.overrides, televoteByCountry: own },
        })),
      }));

      const snapshot = save();

      expect(snapshot.setup.stages[0].overrides?.televoteByCountry).toBe(own);
      await load(snapshot, SimulationLoadOptions.PRESENTATION);
      expect(
        useCountriesStore.getState().configuredEventStages[0].overrides
          ?.televoteByCountry,
      ).toBe(own);
    }
  });

  it('with a typed televote it’s totals again', async () => {
    choose('total');
    await toTelevote(2026);

    const typed = voter()!.code;

    board().giveTelevotePoints(typed, 333);
    board().finishTelevoteVotingRandomly();

    const snapshot = save();

    choose('country');
    await load(snapshot, SimulationLoadOptions.PRESENTATION);
    board().finishJuryVotingRandomly();
    board().finishTelevoteVotingRandomly();
    expect(stage().televoteByCountry).toBeUndefined();
    expect(
      stage().countries.find((c) => c.code === typed)?.televotePoints,
    ).toBe(333);
  });
});
