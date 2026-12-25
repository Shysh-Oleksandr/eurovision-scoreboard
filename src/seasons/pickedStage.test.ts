import fs from 'node:fs';
import path from 'node:path';

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { fromOfficialLineup } from './nationalFinalSetups';

import { startEventFromSetup } from '@/components/setup/utils/startEventFromSetup';
import { runQuickResult } from '@/components/simulation/quickResult/runQuickResult';
import { applyContestSnapshotToStores } from '@/helpers/contestSnapshot';
import { useGeneralStore } from '@/state/generalStore';
import { redrawForPickSetting } from '@/state/redrawForPickSetting';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';
import type { Contest } from '@/types/contest';
import type { OfficialLineup } from '@/types/lineupLibrary';

/*
 * National final scoring (.scratch/national-final-scoring, issue 01): a
 * Vidbir-shaped official lineup, its online wildcard picked (one of ten goes
 * on) and its final (`F`, not `GF`) scored 10…1 by one jury and one televote.
 */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', async (importOriginal) => {
  const actual = await importOriginal<object>();
  const noop = vi.fn();

  return Object.fromEntries(Object.keys(actual).map((key) => [key, noop]));
});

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

const code = (n: number) => `custom-nf-ua-2025-${String(n).padStart(2, '0')}`;
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => code(from + i));
/** 1…10, lowest first, as the app stores a points system. */
const ranked = Array.from({ length: 10 }, (_, id) => ({
  id,
  value: id + 1,
  showDouzePoints: false,
}));

const vidbir = {
  _id: 'lineup',
  countryCode: 'UA',
  year: 2025,
  name: 'Vidbir 2025',
  entriesCount: 19,
  updatedAt: '',
  customEntriesUsed: range(1, 19).map((c, i) => ({
    code: c,
    name: `Act ${i + 1}`,
    flag: '/flags/ua.svg',
  })),
  setup: {
    baseYear: 2025,
    stages: [
      {
        id: 'WC',
        name: 'Online wildcard',
        order: 0,
        votingMode: 'TELEVOTE_ONLY',
        participants: range(1, 10),
        voters: ['UA'],
        qualifiesTo: [
          { targetStageId: 'F', amount: 1, minRank: 1, maxRank: 1 },
        ],
        overrides: { pickQualifiers: true },
      },
      {
        id: 'F',
        name: 'Final',
        order: 1,
        votingMode: 'JURY_AND_TELEVOTE',
        participants: range(11, 19),
        voters: ['UA'],
        overrides: {
          pointsSystem: {
            pointsSystem: ranked,
            televotePointsSystem: ranked,
            splitPointsSystem: true,
          },
        },
      },
    ],
  },
} as unknown as OfficialLineup;

const open = async () => {
  const { snapshot } = fromOfficialLineup(vidbir, { standardThemeId: '2025' });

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
};

const board = () => useScoreboardStore.getState();
const stage = (id: string) => board().eventStages.find((s) => s.id === id)!;

describe('a picked stage in a national final', () => {
  beforeAll(async () => {
    await ensureScoreboardEngine();
  });

  beforeEach(() => {
    serveLineupFiles();
  });

  it.each([false, true])(
    'picks one act from the wildcard, then scores the final (Settings pick: %s)',
    async (isPickQualifiersMode) => {
      useGeneralStore.setState((s) => ({
        settings: {
          ...s.settings,
          enablePredefinedVotes: false,
          isPickQualifiersMode,
        },
      }));
      await open();

      expect(stage('WC').overrides?.pickQualifiers).toBe(true);

      // Picked, not voted: the televote isn't run for it.
      const televote = vi.spyOn(board(), 'finishTelevoteVotingRandomly');

      televote.mockClear();

      await runQuickResult('stage');

      expect(televote).not.toHaveBeenCalled();
      televote.mockRestore();

      const wc = stage('WC');

      expect(wc.isOver).toBe(true);
      expect(
        wc.countries.filter((c) => c.qualifiedFromStageIds?.includes('WC')),
      ).toHaveLength(1);

      await runQuickResult('contest');

      const final = stage('F');

      expect(final.countries).toHaveLength(10);
      expect(board().winnerCountry).not.toBeNull();
      // Scored, not picked: one jury and one televote ballot of 10…1.
      const total = final.countries.reduce((sum, c) => sum + c.points, 0);

      expect(total).toBe(2 * 55);
    },
  );
});

/**
 * A big selection picked with Settings' Pick qualifiers on and Eurovision's
 * 10 values (no lineup scoring): 30 acts, one jury ballot, places 1–10 to
 * the final and 11–15 to a wildcard.
 */
const bigSelection = {
  ...vidbir,
  _id: 'big',
  name: 'Big selection 2025',
  entriesCount: 30,
  customEntriesUsed: range(1, 30).map((c, i) => ({
    code: c,
    name: `Act ${i + 1}`,
    flag: '/flags/ua.svg',
  })),
  setup: {
    baseYear: 2025,
    stages: [
      {
        id: 'SF',
        name: 'Open selection',
        order: 0,
        votingMode: 'JURY_ONLY',
        participants: range(1, 30),
        voters: ['UA'],
        qualifiesTo: [
          { targetStageId: 'F', amount: 0, minRank: 1, maxRank: 10 },
          { targetStageId: 'WC', amount: 0, minRank: 11, maxRank: 15 },
        ],
      },
      {
        id: 'WC',
        name: 'Wildcard',
        order: 1,
        votingMode: 'TELEVOTE_ONLY',
        participants: [],
        voters: ['UA'],
        qualifiesTo: [
          { targetStageId: 'F', amount: 0, minRank: 1, maxRank: 2 },
        ],
      },
      {
        id: 'F',
        name: 'Final',
        order: 2,
        votingMode: 'JURY_ONLY',
        participants: [],
        voters: ['UA'],
      },
    ],
  },
} as unknown as OfficialLineup;

describe('a picked stage that sends on more places than a ballot has values', () => {
  beforeAll(async () => {
    await ensureScoreboardEngine();
  });

  beforeEach(() => {
    serveLineupFiles();
    useGeneralStore.setState((s) => ({
      settings: {
        ...s.settings,
        enablePredefinedVotes: false,
        isPickQualifiersMode: true,
      },
    }));
  });

  it('ranks every act in its hidden draw, so places 11–15 are drawn, not the running order', async () => {
    const { snapshot } = fromOfficialLineup(bigSelection, {
      standardThemeId: '2025',
    });

    await applyContestSnapshotToStores(
      snapshot,
      { _id: 'big' } as Contest,
      false,
      { generalInfo: false, theme: false, setup: true, simulation: false },
    );
    await startEventFromSetup({ withDefaultVoters: true });

    // Every act holds a place of its own in the draw (30…1, none at 0).
    const points = Object.values(board().countryPoints.SF ?? {}).map(
      (p: any) => p.juryPoints,
    );

    expect(points).toHaveLength(30);
    expect(new Set(points).size).toBe(30);

    await runQuickResult('stage');

    const sf = stage('SF');

    expect(sf.isOver).toBe(true);
    expect(
      sf.countries.filter((c) => c.qualifiedFromStageIds?.includes('SF')),
    ).toHaveLength(15);
  });

  const openBig = async () => {
    const { snapshot } = fromOfficialLineup(bigSelection, {
      standardThemeId: '2025',
    });

    await applyContestSnapshotToStores(
      snapshot,
      { _id: 'big' } as Contest,
      false,
      { generalInfo: false, theme: false, setup: true, simulation: false },
    );
    await startEventFromSetup({ withDefaultVoters: true });
  };
  const setPicking = (isPickQualifiersMode: boolean) =>
    useGeneralStore.setState((s) => ({
      settings: { ...s.settings, isPickQualifiersMode },
    }));
  const juryTotals = () =>
    Object.values(board().countryPoints.SF ?? {}).map(
      (p: any) => p.juryPoints as number,
    );

  it('switched off mid-stage, draws the stage again with its own points and keeps the picks', async () => {
    await openBig();

    const firstThree = stage('SF')
      .countries.slice(0, 3)
      .map((c) => c.code);

    firstThree.forEach((code) => board().pickQualifier(code));
    expect(Math.max(...juryTotals())).toBe(30);

    setPicking(false);
    await redrawForPickSetting(true);

    // Eurovision's values now (one jury ballot: 12 at most), picks in order.
    expect(Math.max(...juryTotals())).toBe(12);
    const order = board().qualificationOrder.SF ?? {};

    expect(Object.keys(order).sort((a, b) => order[a] - order[b])).toEqual(
      firstThree,
    );
    expect(
      stage('SF').countries.filter((c) =>
        c.qualifiedFromStageIds?.includes('SF'),
      ),
    ).toHaveLength(3);

    // Switched on again: N…1 back.
    setPicking(true);
    await redrawForPickSetting(false);
    expect(Math.max(...juryTotals())).toBe(30);
  });

  it('leaves votes already on the board alone', async () => {
    setPicking(false);
    await openBig();
    board().givePredefinedJuryPoint();

    const before = board().predefinedVotes.SF;

    setPicking(true);
    await redrawForPickSetting(false);
    expect(board().predefinedVotes.SF).toBe(before);
  });
});
