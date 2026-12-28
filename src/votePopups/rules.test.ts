import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { getNewLeader, getSkippedVoters, getTopValueIndex } from './rules';
import { resolveVotePopups } from './settings';

import { startRealShow } from '@/helpers/realShow';
import { Country, EventStage, PointsItem, StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import type { Vote } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';

vi.mock('@/theme/playThemeSound', async (importOriginal) => {
  const actual = await importOriginal<object>();

  return Object.fromEntries(Object.keys(actual).map((key) => [key, vi.fn()]));
});
vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));

describe('the setting', () => {
  it('knows its options and falls back to New leader', () => {
    expect(resolveVotePopups('off')).toBe('off');
    expect(resolveVotePopups('leaderAndDouze')).toBe('leaderAndDouze');
    expect(resolveVotePopups('everything')).toBe('leader');
    expect(resolveVotePopups(undefined)).toBe('leader');
  });
});

describe('the first voters', () => {
  it.each([
    [43, 5],
    [35, 5],
    [17, 3],
    [8, 2],
    [5, 1],
    [1, 1],
  ])('of %i: %i skipped', (voters, skipped) => {
    expect(getSkippedVoters(voters)).toBe(skipped);
  });
});

describe('the top value', () => {
  const system = (...values: [number, boolean?][]): PointsItem[] =>
    values.map(([value, showDouzePoints = false], id) => ({
      id,
      value,
      showDouzePoints,
    }));

  it('is the 12, or a custom system’s own', () => {
    expect(getTopValueIndex(system([8], [10], [12, true]))).toBe(2);
    expect(getTopValueIndex(system([8], [10, true]))).toBe(1);
    // Several with the animation, and not in order.
    expect(getTopValueIndex(system([12, true], [8], [10, true]))).toBe(0);
  });

  it('needs the big animation', () => {
    expect(getTopValueIndex(system([10], [12]))).toBe(-1);
    expect(getTopValueIndex(system([10, true], [12]))).toBe(-1);
    expect(getTopValueIndex([])).toBe(-1);
  });
});

describe('a new leader', () => {
  const stage = (points: Record<string, number>) =>
    ({
      votingMode: StageVotingMode.JURY_AND_TELEVOTE,
      runningOrder: Object.keys(points),
      countries: Object.entries(points).map(
        ([code, value]): Country => ({
          code,
          name: code,
          juryPoints: value,
          televotePoints: 0,
          points: value,
          lastReceivedPoints: null,
        }),
      ),
    } as EventStage);
  const ballot = (points: Record<string, number>) =>
    Object.entries(points).map(
      ([countryCode, value], pointsId): Vote => ({
        countryCode,
        points: value,
        pointsId,
        showDouzePointsAnimation: value === 12,
      }),
    );
  const leader = (
    after: Record<string, number>,
    given: Record<string, number>,
    voted = 10,
  ) =>
    getNewLeader({
      stage: stage(after),
      stageVotes: undefined,
      ballot: ballot(given),
      voted,
      voters: 35,
    });

  it('is who leads now and didn’t before the voter', () => {
    expect(leader({ A: 50, B: 52 }, { B: 12 })).toBe('B');
    expect(leader({ A: 50, B: 52 }, { A: 10, B: 1 })).toBeNull();
    // B led for a moment, until A got its 12.
    expect(leader({ A: 62, B: 58 }, { B: 10, A: 12 })).toBeNull();
  });

  it('goes by the board when level on points', () => {
    expect(leader({ A: 52, B: 52 }, { A: 12 })).toBe('A');
    expect(leader({ A: 52, B: 52 }, { B: 12 })).toBeNull();
  });

  it('isn’t one for the first voters', () => {
    expect(leader({ A: 50, B: 52 }, { B: 12 }, 5)).toBeNull();
    expect(leader({ A: 50, B: 52 }, { B: 12 }, 6)).toBe('B');
  });
});

describe('the real finals', () => {
  beforeAll(async () => {
    await ensureScoreboardEngine();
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
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  /** Everyone who takes the lead, with the voter who made it happen. */
  const newLeaders = async (year: number) => {
    await startRealShow({ year });

    const board = () => useScoreboardStore.getState();
    const stage = () => board().getCurrentStage()!;
    const voters = useCountriesStore.getState().getStageVotingCountries();
    const found: string[] = [];

    voters.forEach((voter, index) => {
      board().giveRandomJuryPoints();

      const stageVotes = board().predefinedVotes[stage().id];
      const leader = getNewLeader({
        stage: stage(),
        stageVotes,
        ballot: stageVotes?.jury?.[voter.code],
        voted: index + 1,
        voters: voters.length,
      });

      if (leader) found.push(`${index + 1} ${voter.code} ${leader}`);
    });

    return found;
  };

  it.each([
    [2017, 0],
    [2018, 13],
    [2019, 3],
    [2021, 2],
    [2022, 1],
    [2023, 0],
    [2024, 0],
    [2025, 4],
    [2026, 2],
  ])('%i: %i', async (year, count) => {
    const found = await newLeaders(year);

    expect(found).toHaveLength(count);
    if (year === 2026) expect(found[1]).toBe('9 IL BG');
    if (year === 2025) expect(found).toContain('10 NO AT');
    if (year === 2019) expect(found).toContain('13 GB MK');
  });
});
