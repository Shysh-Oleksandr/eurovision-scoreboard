import fs from 'node:fs';
import path from 'node:path';

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  applyContestSnapshotToStores,
  buildContestSnapshotFromStores,
} from '@/helpers/contestSnapshot';
import { Country, EventStage, StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';
import type { Contest } from '@/types/contest';

/*
 * What a picked stage's hidden votes are drawn with, and how they survive a
 * save: a fan's report of 19 entries, 13 through, 1–19 points in the stats.
 */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', async (importOriginal) => {
  const actual = await importOriginal<object>();
  const noop = vi.fn();

  return Object.fromEntries(Object.keys(actual).map((key) => [key, noop]));
});

const EUROVISION = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12];
const board = () => useScoreboardStore.getState();
const semi = () => board().eventStages.find((s) => s.id === 'SF1')!;

const startSemi = async (
  voters: number,
  votingMode = StageVotingMode.JURY_AND_TELEVOTE,
) => {
  const entries = useCountriesStore
    .getState()
    .allCountriesForYear.slice(0, 19)
    .map(
      (c): Country => ({
        ...c,
        juryPoints: 0,
        televotePoints: 0,
        points: 0,
        lastReceivedPoints: null,
      }),
    );
  const stages: EventStage[] = [
    {
      id: 'SF1',
      name: 'Semi-Final 1',
      order: 0,
      votingMode,
      qualifiesTo: [{ targetStageId: 'GF', amount: 13 }],
      countries: entries,
      votingCountries: entries.slice(0, voters),
      isOver: false,
      isJuryVoting: true,
    },
    {
      id: 'GF',
      name: 'Grand Final',
      order: 1,
      votingMode: StageVotingMode.JURY_AND_TELEVOTE,
      countries: [],
      votingCountries: entries,
      isOver: false,
      isJuryVoting: true,
      isLastStage: true,
    },
  ];

  useCountriesStore.setState({ configuredEventStages: stages });
  board().setEventStages(stages);
  await board().startEvent();
};

const pickAll = () => {
  for (let i = 0; i < 13; i += 1) board().pickQualifierRandomly();
};
const givenValues = () => {
  const votes = board().predefinedVotes.SF1;

  return [
    ...new Set(
      [votes.jury, votes.televote]
        .flatMap((ballots) => Object.values(ballots ?? {}))
        .flat()
        .map((vote) => vote.points),
    ),
  ].sort((a, b) => a - b);
};

describe("a picked stage's hidden votes", () => {
  beforeAll(async () => {
    await ensureScoreboardEngine();
  });

  beforeEach(async () => {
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
    useGeneralStore.setState((s) => ({
      settings: {
        ...s.settings,
        enablePredefinedVotes: false,
        isPickQualifiersMode: true,
      },
    }));
    await useCountriesStore.getState().updateCountriesForYear('2023' as never);
  });

  it("gives the stage's own points when its voters settle every place", async () => {
    await startSemi(19);
    expect(givenValues()).toEqual(EUROVISION);

    pickAll();
    expect(semi().isOver).toBe(true);
    expect(givenValues()).toEqual(EUROVISION);
  });

  it.each([
    ['its own points', 19, StageVotingMode.JURY_AND_TELEVOTE],
    ['a ranking draw', 1, StageVotingMode.JURY_ONLY],
  ])(
    'keeps every total through a save and a load (%s)',
    async (_, voters, votingMode) => {
      await startSemi(voters, votingMode);
      pickAll();

      const before = board().countryPoints.SF1;
      const snapshot = buildContestSnapshotFromStores();

      await applyContestSnapshotToStores(
        JSON.parse(JSON.stringify(snapshot)),
        { _id: 'c1', name: 'C', year: 2023 } as unknown as Contest,
        false,
        { generalInfo: false, theme: false, setup: true, simulation: true },
      );
      expect(board().countryPoints.SF1).toEqual(before);
    },
  );

  it('sends on exactly the entries picked, the weakest ones too', async () => {
    for (const voters of [1, 3, 19]) {
      await startSemi(voters);

      const points = board().countryPoints.SF1;
      const total = (c: Country) =>
        points[c.code].juryPoints + points[c.code].televotePoints;
      const weakest = [...semi().countries]
        .sort((a, b) => total(a) - total(b))
        .slice(0, 13)
        .map((c) => c.code);

      weakest.forEach((code) => board().pickQualifier(code));
      expect(semi().isOver).toBe(true);
      board().prepareForNextStage();

      const final = board().eventStages.find((s) => s.id === 'GF')!;

      expect(final.countries.map((c) => c.code).sort()).toEqual(weakest.sort());
    }
  });

  it('falls back to a ranking draw when one ballot has 10 values for 13 places', async () => {
    await startSemi(1, StageVotingMode.JURY_ONLY);
    expect(Math.max(...givenValues())).toBe(19);
  });

  it('sends on the entries picked when the votes leave them level', async () => {
    await startSemi(19);
    // Votes set by hand can be anything, none at all included.
    board().setPredefinedVotesForStage(semi(), { jury: {}, televote: {} });

    const last = semi()
      .countries.map((c) => c.code)
      .slice(-13);

    last.forEach((code) => board().pickQualifier(code));
    expect(semi().isOver).toBe(true);
    board().prepareForNextStage();

    const final = board().eventStages.find((s) => s.id === 'GF')!;

    expect(final.countries.map((c) => c.code).sort()).toEqual(last.sort());
  });
});
