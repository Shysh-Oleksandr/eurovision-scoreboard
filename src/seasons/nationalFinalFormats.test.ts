import fs from 'node:fs';
import path from 'node:path';

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  nationalFinalFromFormat,
  type GenericFormat,
} from './nationalFinalSetups';
import type { ContestSeason } from './types';

import { startEventFromSetup } from '@/components/setup/utils/startEventFromSetup';
import { runQuickResult } from '@/components/simulation/quickResult/runQuickResult';
import { applyContestSnapshotToStores } from '@/helpers/contestSnapshot';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';
import type { Contest } from '@/types/contest';

/*
 * Spec §4, + National final: the generic formats are made with made-up
 * entries and the default voters, and each runs to a winner on the board
 * (started from its setup, then Quick result for the whole contest).
 */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', async (importOriginal) => {
  const actual = await importOriginal<object>();
  const noop = vi.fn();

  return Object.fromEntries(Object.keys(actual).map((key) => [key, noop]));
});

/** `fetch` answering with the real lineup files from `public/`. */
const serveLineupFiles = () =>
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

const MAIN_LINEUP = [
  'SE',
  'NO',
  'FI',
  'DK',
  'IS',
  'EE',
  'LV',
  'LT',
  'PL',
  'DE',
  'FR',
  'IT',
];

const season = {
  _id: 'season',
  name: 'Eurovision 2026 season',
  year: 2026,
  mainContestId: 'main',
  countries: Object.fromEntries(
    MAIN_LINEUP.map((code) => [
      code,
      { selection: 'internal', entrySource: 'made-up' },
    ]),
  ),
  contests: [],
} as unknown as ContestSeason;

const make = (format: GenericFormat) =>
  nationalFinalFromFormat({
    format,
    countryCode: 'SE',
    name: 'Sweden’s national final',
    season,
    mainMeta: {
      name: 'Eurovision',
      year: 2026,
      hostingCountryCode: 'AT',
      standardThemeId: '2026',
    },
    mainSnapshot: undefined,
    seed: 'test',
  });

const runToTheEnd = async (format: GenericFormat) => {
  const { snapshot } = await make(format);

  await applyContestSnapshotToStores(
    snapshot,
    { _id: 'nf' } as Contest,
    false,
    {
      generalInfo: false,
      theme: false,
      setup: true,
      simulation: false,
    },
  );
  await startEventFromSetup({ withDefaultVoters: true });
  await runQuickResult('contest');

  return useScoreboardStore.getState();
};

describe('generic national final formats', () => {
  beforeAll(async () => {
    useGeneralStore.setState((s) => ({
      settings: { ...s.settings, enablePredefinedVotes: false },
    }));
    await ensureScoreboardEngine();
  });

  beforeEach(() => {
    serveLineupFiles();
  });

  it('One final: ten made-up entries, 8 juries and the country’s own televote', async () => {
    const board = await runToTheEnd('one-final');
    const final = board.eventStages[board.eventStages.length - 1];

    expect(board.eventStages.map((s) => s.countries.length)).toEqual([10]);
    expect(board.winnerCountry).not.toBeNull();

    const voters = final.votingCountries!.map((v) => v.code);

    expect(voters).toHaveLength(9);
    expect(voters.filter((code) => code === 'SE')).toHaveLength(1);
    expect(final.voterChannels).toMatchObject({ SE: 'televote' });
    expect(
      Object.entries(final.voterChannels ?? {}).filter(
        ([, channel]) => channel === 'jury',
      ),
    ).toHaveLength(8);
    // The televote is one ballot, so it counts four times the juries'.
    const televote = final.overrides?.pointsSystem?.televotePointsSystem;

    expect(Math.max(...televote!.map((p) => p.value))).toBe(48);
  });

  it.each([
    ['semis', [8, 8, 10]],
    ['heats', [8, 8, 8, 9]],
    ['second-chance', [6, 6, 6, 6, 6, 10, 14]],
  ] as const)('%s runs to a winner: stages of %j', async (format, sizes) => {
    const board = await runToTheEnd(format);

    expect(board.eventStages.map((s) => s.countries.length)).toEqual(sizes);
    expect(board.eventStages.every((s) => s.isOver)).toBe(true);
    // Fewer marks than entries, so the stage setup has nothing to warn about.
    for (const stage of board.eventStages) {
      expect(stage.overrides?.pointsSystem?.pointsSystem.length).toBeLessThan(
        stage.countries.length,
      );
    }
    expect(board.winnerCountry).not.toBeNull();
  });
});
