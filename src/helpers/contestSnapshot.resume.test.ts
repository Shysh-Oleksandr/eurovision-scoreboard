import fs from 'node:fs';
import path from 'node:path';

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildEventStagesFromAssignments } from '@/components/setup/utils/buildEventStagesFromAssignments';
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
const startShow = async () => {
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
      votingMode: StageVotingMode.JURY_AND_TELEVOTE,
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
      votingMode: StageVotingMode.JURY_AND_TELEVOTE,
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

  it('starts the contest with no undo history', async () => {
    await startShow();
    board().givePredefinedJuryPoint();
    board().givePredefinedJuryPoint();

    await switchAwayAndBack();

    expect(history().pastStates).toHaveLength(0);
  });
});
