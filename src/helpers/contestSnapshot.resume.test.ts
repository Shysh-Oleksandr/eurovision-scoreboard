import fs from 'node:fs';
import path from 'node:path';

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildEventStagesFromAssignments } from '@/components/setup/utils/buildEventStagesFromAssignments';
import { buildStatsAccessors } from '@/components/simulation/finalStats/statsAccessors';
import { Year } from '@/config';
import {
  applyContestSnapshotToStores,
  buildContestSnapshotFromStores,
  SimulationLoadOptions,
} from '@/helpers/contestSnapshot';
import { CountryAssignmentGroup, EventStage, StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { withdrawEntryOnBoard } from '@/state/withdrawEntryOnBoard';
import type { Contest } from '@/types/contest';

/*
 * Seasons switch contests by saving the open one and loading the other
 * (spec §3): the resume load must put a half-finished stage back exactly
 * where it was left, on the same voter.
 */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', async (importOriginal) => {
  const actual = await importOriginal<object>();
  const noop = vi.fn();

  return Object.fromEntries(Object.keys(actual).map((key) => [key, noop]));
});

/** `fetch` answering with the real lineup files from `public/`, 404 if none. */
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

const board = () => useScoreboardStore.getState();
const history = () => useScoreboardStore.temporal.getState();

const contest = {
  _id: 'c1',
  name: 'Eurovision 2023',
  year: 2023,
  hostingCountryCode: 'GB',
} as unknown as Contest;

/**
 * The 2023 edition's semi-final 1 and final, started as the setup's Start
 * does; every stage's entries vote in it.
 */
const startShow = async (
  votingMode: StageVotingMode = StageVotingMode.JURY_AND_TELEVOTE,
  sf1CombineBy?: 'points',
) => {
  const { allCountriesForYear, getAllCountries } = useCountriesStore.getState();
  const sf1 = allCountriesForYear.filter((c) => c.semiFinalGroup === 'SF1');
  const gf = allCountriesForYear.filter((c) => !c.semiFinalGroup);
  const voters = (list: typeof sf1) =>
    list.map(({ code, name, flag }) => ({ code, name, flag }));
  const configured: EventStage[] = [
    {
      id: 'SF1',
      name: 'Semi-Final 1',
      order: 0,
      votingMode,
      ...(sf1CombineBy ? { combineBy: sf1CombineBy } : {}),
      qualifiesTo: [{ targetStageId: 'GF', amount: 10 }],
      countries: [],
      votingCountries: voters(sf1),
      isOver: false,
      isJuryVoting: true,
    },
    {
      id: 'GF',
      name: 'Grand Final',
      order: 1,
      votingMode,
      countries: [],
      votingCountries: voters([...sf1, ...gf]),
      isOver: false,
      isJuryVoting: true,
    },
  ];
  const assignments: Record<string, string> = {};

  for (const c of allCountriesForYear) {
    assignments[c.code] =
      c.semiFinalGroup === 'SF1'
        ? 'SF1'
        : !c.semiFinalGroup
        ? 'GF'
        : CountryAssignmentGroup.NOT_PARTICIPATING;
  }
  useCountriesStore.setState({
    configuredEventStages: configured,
    eventAssignments: assignments,
  });

  const { eventStagesWithCountries: stages } = buildEventStagesFromAssignments(
    getAllCountries(),
    configured,
    assignments,
  );

  board().setEventStages(
    stages.map((stage) => ({
      ...stage,
      isOver: false,
      isJuryVoting: stage.votingMode !== StageVotingMode.TELEVOTE_ONLY,
      countries: stage.countries.map((country) => ({
        ...country,
        juryPoints: 0,
        televotePoints: 0,
        points: 0,
        lastReceivedPoints: null,
      })),
    })),
  );
  await board().startEvent();
  history().clear();
};

/** Everything that decides how the show goes on from here. */
const whereTheShowIs = () => {
  const s = board();

  return {
    currentStageId: s.currentStageId,
    votingCountryIndex: s.votingCountryIndex,
    votingPointsIndex: s.votingPointsIndex,
    televotingProgress: s.televotingProgress,
    currentRevealTelevotePoints: s.currentRevealTelevotePoints,
    winner: s.winnerCountry?.code ?? null,
    qualificationOrder: s.qualificationOrder,
    juryScaleReveal: s.juryScaleReveal,
    isReplayingSavedVotes: s.isReplayingSavedVotes,
    predefinedVotes: s.predefinedVotes,
    stages: s.eventStages.map((stage) => ({
      id: stage.id,
      isOver: !!stage.isOver,
      isJuryVoting: !!stage.isJuryVoting,
      countries: stage.countries.map((c) => ({
        code: c.code,
        juryPoints: c.juryPoints,
        televotePoints: c.televotePoints,
        points: c.points,
        isVotingFinished: !!c.isVotingFinished,
        qualifiedFromStageIds: c.qualifiedFromStageIds ?? [],
      })),
    })),
  };
};

/** Save, leave for another contest, come back. */
const switchAwayAndBack = async () => {
  const snapshot = buildContestSnapshotFromStores();

  // Another contest takes the board meanwhile.
  await board().startEvent();
  board().givePredefinedJuryPoint();

  await applyContestSnapshotToStores(snapshot, contest, false, {
    generalInfo: true,
    theme: false,
    setup: true,
    simulation: true,
    simulationLoadOption: SimulationLoadOptions.RESUME,
  });
};

describe('resume load', () => {
  beforeAll(async () => {
    await ensureScoreboardEngine();
  });

  beforeEach(async () => {
    serveLineupFiles();
    useGeneralStore.setState((s) => ({
      year: '2023' as Year,
      settings: {
        ...s.settings,
        contestType: 'esc',
        enablePredefinedVotes: false,
        isPickQualifiersMode: false,
        autoStartPresentation: false,
      },
    }));
    await useCountriesStore.getState().updateCountriesForYear('2023' as Year);
  });

  it('puts a stage back mid-jury, on the same voter and value', async () => {
    await startShow();
    for (let i = 0; i < 13; i += 1) board().givePredefinedJuryPoint();
    const before = whereTheShowIs();

    expect(before.votingCountryIndex).toBe(1);
    expect(before.votingPointsIndex).toBeGreaterThan(0);

    await switchAwayAndBack();

    expect(whereTheShowIs()).toEqual(before);
  });

  it('puts a stage back mid-televote', async () => {
    await startShow();
    board().finishJuryVotingRandomly();
    board().givePredefinedTelevotePoints();
    board().givePredefinedTelevotePoints();
    const before = whereTheShowIs();

    expect(before.stages[0].isJuryVoting).toBe(false);
    expect(before.televotingProgress).toBeGreaterThan(0);

    await switchAwayAndBack();

    expect(whereTheShowIs()).toEqual(before);
  });

  it("keeps a stage's own Pick the qualifiers and Predefined votes switches", async () => {
    await startShow();
    const own = { pickQualifiers: true, enablePredefinedVotes: false };
    const withOwn = (stage: EventStage) =>
      stage.id === 'SF1' ? { ...stage, overrides: own } : stage;

    useCountriesStore.setState((st) => ({
      configuredEventStages: st.configuredEventStages.map(withOwn),
    }));
    board().setEventStages(board().eventStages.map(withOwn));

    const snapshot = buildContestSnapshotFromStores();

    expect(snapshot.setup.stages[0].overrides).toMatchObject(own);
    expect(snapshot.setup.stages[1].overrides).toBeUndefined();

    await switchAwayAndBack();

    const sf1 = (stages: EventStage[]) => stages.find((s) => s.id === 'SF1');

    expect(
      sf1(useCountriesStore.getState().configuredEventStages)?.overrides,
    ).toMatchObject(own);
    expect(sf1(board().eventStages)?.overrides).toMatchObject(own);
  });

  it('keeps the qualifiers already picked, in their order', async () => {
    useGeneralStore.setState((s) => ({
      settings: { ...s.settings, isPickQualifiersMode: true },
    }));
    await startShow();
    board().pickQualifierRandomly();
    board().pickQualifierRandomly();
    board().pickQualifierRandomly();
    const before = whereTheShowIs();

    expect(
      Object.keys(before.qualificationOrder[before.currentStageId!] ?? {}),
    ).toHaveLength(3);

    await switchAwayAndBack();

    expect(whereTheShowIs()).toEqual(before);
  });

  it('keeps an entry withdrawn from a stage to come', async () => {
    await startShow();
    const gf = board().eventStages.find((stage) => stage.id === 'GF')!;
    const [first] = gf.countries;

    withdrawEntryOnBoard({
      stageId: 'GF',
      code: first.code,
      label: 'disqualified',
      replace: false,
      votes: false,
    });
    const before = whereTheShowIs();

    await switchAwayAndBack();

    const after = board().eventStages.find((stage) => stage.id === 'GF')!;

    expect(whereTheShowIs()).toEqual(before);
    expect(after.withdrawals).toEqual([
      { code: first.code, label: 'disqualified', votes: false },
    ]);
    expect(after.votingCountries?.map((v) => v.code)).not.toContain(first.code);
  });

  it('starts the contest with no undo history', async () => {
    await startShow();
    board().givePredefinedJuryPoint();
    board().givePredefinedJuryPoint();

    await switchAwayAndBack();

    expect(history().pastStates).toHaveLength(0);
  });

  describe('combined stages (ADR 0004)', () => {
    const load = async (
      snapshot: ReturnType<typeof buildContestSnapshotFromStores>,
    ) =>
      applyContestSnapshotToStores(snapshot, contest, false, {
        generalInfo: true,
        theme: false,
        setup: true,
        simulation: true,
        simulationLoadOption: SimulationLoadOptions.RESUME,
      });

    it('keeps the halves, their rests and the mark', async () => {
      await startShow(StageVotingMode.COMBINED);
      const sf1 = board().predefinedVotes.SF1;

      expect(sf1.fromHalves).toBe(true);
      expect(Object.keys(sf1.rankingRest?.jury ?? {}).length).toBeGreaterThan(
        0,
      );

      await switchAwayAndBack();

      expect(board().predefinedVotes.SF1).toEqual(sf1);
    });

    it('drops the halves of a contest saved before they decided the ballots', async () => {
      await startShow(StageVotingMode.COMBINED);
      const { combined } = board().predefinedVotes.SF1;
      const snapshot = buildContestSnapshotFromStores();
      const saved = snapshot.simulation!.results.predefinedVotes as Record<
        string,
        Record<string, unknown>
      >;

      // As saved before: unrelated halves next to the combined ballots.
      delete saved.SF1.fromHalves;
      delete saved.SF1.rankingRest;

      await load(snapshot);

      const loaded = board().predefinedVotes.SF1;

      expect(loaded.combined).toEqual(combined);
      expect(loaded.jury).toBeUndefined();
      expect(loaded.televote).toBeUndefined();
      expect(loaded.fromHalves).toBeUndefined();

      // Saved again, the old halves don't come back.
      const resaved = buildContestSnapshotFromStores().simulation!.results
        .predefinedVotes as Record<string, Record<string, unknown>>;

      expect(Object.keys(resaved.SF1)).toEqual(['combined']);
    });

    it('gives both halves the main points, even with separate ones set', async () => {
      const { pointsSystem } = useGeneralStore.getState();

      useGeneralStore.setState((s) => ({
        // A televote system of other values (and ids) than the jury's.
        televotePointsSystem: pointsSystem.map((item, index) => ({
          ...item,
          id: 100 + index,
          value: item.value * 2,
        })),
        settings: { ...s.settings, splitPointsSystem: true },
      }));
      try {
        await startShow(StageVotingMode.COMBINED);
        const sf1 = board().predefinedVotes.SF1;
        const juryIds = new Set(pointsSystem.map((item) => item.id));

        expect(
          Object.values(sf1.televote!)
            .flat()
            .every((vote) => juryIds.has(vote.pointsId)),
        ).toBe(true);

        await switchAwayAndBack();

        expect(board().predefinedVotes.SF1).toEqual(sf1);
      } finally {
        useGeneralStore.setState((s) => ({
          settings: { ...s.settings, splitPointsSystem: false },
        }));
      }
    });

    it('keeps each stage’s method, the show’s own one included', async () => {
      await startShow(StageVotingMode.COMBINED, 'points');
      // The final is changed in the show only (the setup keeps ranks added).
      board().setEventStages(
        board().eventStages.map((stage) =>
          stage.id === 'GF' ? { ...stage, combineBy: 'points' } : stage,
        ),
      );

      await switchAwayAndBack();

      const shown = (id: string) =>
        board().eventStages.find((stage) => stage.id === id)?.combineBy;
      const configured = (id: string) =>
        useCountriesStore
          .getState()
          .configuredEventStages.find((stage) => stage.id === id)?.combineBy;

      expect(shown('SF1')).toBe('points');
      expect(configured('SF1')).toBe('points');
      expect(shown('GF')).toBe('points');
      expect(configured('GF')).toBeUndefined();
    });

    it('skips a voter without a ballot, as in contests saved before', async () => {
      await startShow(StageVotingMode.COMBINED);
      const before = useCountriesStore.getState().getVotingCountriesLength();

      // The Rest of the World joins after the ballots were drawn, as in a
      // contest saved when it gave none.
      board().setEventStages(
        board().eventStages.map((stage) =>
          stage.id === 'SF1'
            ? {
                ...stage,
                votingCountries: [
                  ...(stage.votingCountries ?? []),
                  { code: 'WW', name: 'Rest of the World', flag: '' },
                ],
              }
            : stage,
        ),
      );

      const voters = useCountriesStore.getState().getStageVotingCountries();

      expect(voters.map((voter) => voter.code)).not.toContain('WW');
      expect(useCountriesStore.getState().getVotingCountriesLength()).toBe(
        before,
      );

      board().finishJuryVotingRandomly();

      expect(
        board().eventStages.find((stage) => stage.id === 'SF1')?.isOver,
      ).toBe(true);
    });

    it('keeps a semi-final’s points when its qualifiers were picked', async () => {
      // Picking qualifiers gives every entry its points at the end; a
      // combined stage's used to stay out of the saved jury points, so the
      // loaded stage ranked in running order.
      useGeneralStore.setState((s) => ({
        settings: { ...s.settings, isPickQualifiersMode: true },
      }));
      await startShow(StageVotingMode.COMBINED);
      for (let i = 0; i < 10; i += 1) board().pickQualifierRandomly();

      const ranking = () => {
        const sf1 = board().eventStages.find((stage) => stage.id === 'SF1')!;

        return buildStatsAccessors(
          sf1,
          'Total',
          board().predefinedVotes.SF1,
        ).rankedCountries.map((country) => country.points);
      };
      const before = ranking();

      expect(before[0]).toBeGreaterThan(0);
      expect(before).toEqual([...before].sort((a, b) => b - a));

      await switchAwayAndBack();

      expect(ranking()).toEqual(before);
    });

    it('drops the halves when a hand pick changes a ballot', async () => {
      await startShow(StageVotingMode.COMBINED);
      const voter = useCountriesStore.getState().getVotingCountry()!;
      const { pointsSystem } = useGeneralStore.getState();
      const item = pointsSystem[board().votingPointsIndex];
      const ballot = board().predefinedVotes.SF1.combined![voter.code];
      const predefined = ballot.find((vote) => vote.pointsId === item.id)!;
      const sf1 = board().eventStages.find((stage) => stage.id === 'SF1')!;
      const other = sf1.countries.find(
        (country) =>
          country.code !== voter.code &&
          country.code !== predefined.countryCode,
      )!;

      board().giveJuryPoints(other.code);

      const after = board().predefinedVotes.SF1;

      expect(after.fromHalves).toBeUndefined();
      expect(after.jury).toBeUndefined();
      expect(after.rankingRest).toBeUndefined();
      expect(
        after.combined![voter.code].find((vote) => vote.pointsId === item.id)
          ?.countryCode,
      ).toBe(other.code);
    });
  });
});
