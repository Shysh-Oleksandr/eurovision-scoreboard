import fs from 'node:fs';
import path from 'node:path';

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCountriesStore } from '../countriesStore';
import { useGeneralStore } from '../generalStore';
import { useScoreboardStore } from '../scoreboardStore';

import { ensureScoreboardEngine } from './engineLoader';
import { readTypedTelevote } from './typedTelevote';

import { readyStage } from '@/components/setup/utils/readyStage';
import { buildStatsAccessors } from '@/components/simulation/finalStats/statsAccessors';
import { buildVotesStageData } from '@/components/simulation/finalStats/votes/votesData';
import { runQuickResult } from '@/components/simulation/quickResult/runQuickResult';
import {
  applyContestSnapshotToStores,
  buildContestSnapshotFromStores,
  SimulationLoadOptions,
} from '@/helpers/contestSnapshot';
import {
  Country,
  CountryAssignmentGroup,
  EventStage,
  StageVotingMode,
  VotingCountry,
} from '@/models';
import type { Contest } from '@/types/contest';

/*
 * Televote points typed in during a show (#517): the contest watched again
 * gives the same points, and the stats don't say who gave them.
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

const { JURY_AND_TELEVOTE, TELEVOTE_ONLY } = StageVotingMode;
const SEMI = ['SE', 'NO', 'FI', 'DK', 'IS', 'EE'];
const FINAL = ['FR', 'DE', 'IT', 'ES'];
const board = () => useScoreboardStore.getState();
const stageOf = (id: string) => board().eventStages.find((s) => s.id === id)!;
const contest = { _id: 'c1', name: 'Mine', year: 2026 } as unknown as Contest;

/** Two stages: a semi-final sending three on, then the final. */
const startShow = async (mode: StageVotingMode) => {
  const entry = (code: string): Country => ({
    code,
    name: code,
    juryPoints: 0,
    televotePoints: 0,
    points: 0,
    lastReceivedPoints: null,
  });
  const voters = [...SEMI, ...FINAL].map(
    (code) => ({ code, name: code, flag: '' } as VotingCountry),
  );
  const stage = (id: string, order: number, codes: string[]): EventStage => ({
    id,
    name: id,
    order,
    votingMode: mode,
    countries: codes.map(entry),
    votingCountries: voters,
    runningOrder: codes,
    isOver: false,
    isJuryVoting: mode !== TELEVOTE_ONLY,
    ...(id === 'SF1'
      ? { qualifiesTo: [{ targetStageId: 'GF', amount: 3 }] }
      : {}),
  });
  const stages = [stage('SF1', 0, SEMI), stage('GF', 1, FINAL)];

  useCountriesStore.setState({
    configuredEventStages: stages.map((s) => ({ ...s, countries: [] })),
    eventAssignments: Object.fromEntries(
      useCountriesStore
        .getState()
        .getAllCountries()
        .map(({ code }) => [
          code,
          SEMI.includes(code)
            ? 'SF1'
            : FINAL.includes(code)
            ? 'GF'
            : CountryAssignmentGroup.NOT_PARTICIPATING,
        ]),
    ),
  });
  board().setEventStages(stages);
  await board().startEvent();
};

/** Ends the stage: the juries at random, the televote typed (101, 102…). */
const typeTheTelevote = () => {
  if (board().getCurrentStage()!.isJuryVoting) {
    board().finishJuryVotingRandomly();
  }
  board()
    .getCurrentStage()!
    .countries.map((c) => c.code)
    .forEach((code, index) => board().giveTelevotePoints(code, 101 + index));
  board().commitPendingFinalRevealTelevote();
  expect(board().getCurrentStage()!.isOver).toBe(true);
};

const load = (
  snapshot: ReturnType<typeof buildContestSnapshotFromStores>,
  simulationLoadOption: SimulationLoadOptions,
) =>
  applyContestSnapshotToStores(snapshot, contest, false, {
    generalInfo: true,
    theme: false,
    setup: true,
    simulation: true,
    simulationLoadOption,
  });

const results = () =>
  Object.fromEntries(
    board().eventStages.map((stage) => [
      stage.id,
      Object.fromEntries(
        stage.countries.map((c) => [
          c.code,
          [c.juryPoints, c.televotePoints, c.points],
        ]),
      ),
    ]),
  );

/** As Continue does: the qualifiers in, the next stage ready, on to it. */
const goOn = async () => {
  board().prepareForNextStage();
  const next = board().getNextStage()!.id;

  board().setEventStages(
    board().eventStages.map((s) => (s.id === next ? readyStage(s) : s)),
  );
  await board().continueToNextPhase();
};

/** Plays the whole show, both televotes typed, and saves it. */
const playAndSave = async (mode: StageVotingMode) => {
  await startShow(mode);
  typeTheTelevote();
  await goOn();
  typeTheTelevote();

  return {
    snapshot: buildContestSnapshotFromStores(),
    results: results(),
    winner: board().winnerCountry!.code,
  };
};

const giveOneByOne = () => {
  for (let i = 0; i < 30 && !board().getCurrentStage()!.isOver; i += 1) {
    board().givePredefinedTelevotePoints();
    board().commitPendingFinalRevealTelevote();
  }
};

describe('a televote typed in by hand', () => {
  beforeAll(async () => {
    await ensureScoreboardEngine();
  });

  beforeEach(() => {
    serveLineupFiles();
    useGeneralStore.setState((s) => ({
      settings: {
        ...s.settings,
        enablePredefinedVotes: false,
        isPickQualifiersMode: false,
        autoStartPresentation: false,
        revealTelevoteLowestToHighest: false,
      },
    }));
  });

  describe.each([JURY_AND_TELEVOTE, TELEVOTE_ONLY])('%s', (mode) => {
    it('comes back point by point when the contest is watched again', async () => {
      const played = await playAndSave(mode);

      await load(played.snapshot, SimulationLoadOptions.PRESENTATION);
      expect(board().getCurrentStage()!.countries[0].points).toBe(0);

      for (const last of [false, true]) {
        if (board().getCurrentStage()!.isJuryVoting) {
          board().finishJuryVotingRandomly();
        }
        giveOneByOne();
        if (!last) await goOn();
      }

      expect(results()).toEqual(played.results);
      expect(board().winnerCountry?.code).toBe(played.winner);
    });

    it('comes back with All at random and with Quick result', async () => {
      const played = await playAndSave(mode);

      await load(played.snapshot, SimulationLoadOptions.PRESENTATION);
      await runQuickResult('contest');

      expect(results()).toEqual(played.results);
      expect(board().winnerCountry?.code).toBe(played.winner);
    });

    it('comes back from the lowest to the highest', async () => {
      const played = await playAndSave(mode);

      await load(played.snapshot, SimulationLoadOptions.PRESENTATION);
      if (board().getCurrentStage()!.isJuryVoting) {
        board().finishJuryVotingRandomly();
      }

      const next = board().getNextLowestTelevoteCountry()!;
      const typed = stageOf('SF1').countries.map(
        (c) => played.results.SF1[c.code][1],
      );

      expect(next.points).toBe(Math.min(...typed));
    });
  });

  it('survives a save and a switch in the middle of the replay', async () => {
    const played = await playAndSave(JURY_AND_TELEVOTE);

    await load(played.snapshot, SimulationLoadOptions.PRESENTATION);
    board().finishJuryVotingRandomly();
    board().givePredefinedTelevotePoints();

    const midway = buildContestSnapshotFromStores();

    await startShow(JURY_AND_TELEVOTE);
    expect(board().typedTelevote).toEqual({});

    await load(midway, SimulationLoadOptions.RESUME);
    await runQuickResult('contest');
    expect(results()).toEqual(played.results);

    await load(midway, SimulationLoadOptions.PRESENTATION);
    await runQuickResult('contest');
    expect(results()).toEqual(played.results);
  });

  it('swaps the typed totals when another country is tapped', async () => {
    const played = await playAndSave(TELEVOTE_ONLY);

    await load(played.snapshot, SimulationLoadOptions.PRESENTATION);
    const low = board().getNextLowestTelevoteCountry()!;
    const other = stageOf('SF1').countries.find(
      (c) => c.code !== low.country!.code,
    )!;
    const [, otherPoints] = played.results.SF1[other.code];

    board().setCurrentRevealTelevotePoints(low.points);
    board().giveManualTelevotePointsInRevealMode(other.code);
    giveOneByOne();

    const end = results().SF1;

    expect(end[other.code][1]).toBe(low.points);
    expect(end[low.country!.code][1]).toBe(otherPoints);
  });

  it('gives way to votes set by hand for the replay, not to the same ones', async () => {
    const { snapshot } = await playAndSave(TELEVOTE_ONLY);

    await load(snapshot, SimulationLoadOptions.PRESENTATION);
    const votes = JSON.parse(JSON.stringify(board().predefinedVotes.SF1));

    board().setPredefinedVotesForStage(stageOf('SF1'), votes);
    expect(board().typedTelevote.SF1).toBeDefined();

    board().setPredefinedVotesForStage(stageOf('SF1'), {
      televote: { ...votes.televote, SE: votes.televote.NO },
    });
    expect(board().typedTelevote.SF1).toBeUndefined();
    expect(board().typedTelevote.GF).toBeDefined();
  });

  it('leaves a televote given by its ballots alone', async () => {
    await startShow(JURY_AND_TELEVOTE);
    board().finishJuryVotingRandomly();
    board().finishTelevoteVotingRandomly();
    const stage = stageOf('SF1');
    const votes = board().predefinedVotes.SF1;

    expect(readTypedTelevote(stage, stage.countries, votes)).toBeNull();

    await load(
      buildContestSnapshotFromStores(),
      SimulationLoadOptions.PRESENTATION,
    );
    expect(board().typedTelevote).toEqual({});
  });

  it("shows only the jury's votes in the stats", async () => {
    await startShow(JURY_AND_TELEVOTE);
    typeTheTelevote();
    const stage = stageOf('SF1');
    const votes = board().predefinedVotes.SF1;
    const { getCellPoints, getPoints, rankedCountries } = buildStatsAccessors(
      stage,
      'Total',
      votes,
    );
    const data = buildVotesStageData({
      stage,
      stages: board().eventStages,
      ranked: rankedCountries,
      voters: stage.votingCountries!,
      votes,
      getPoints,
    });

    expect(data.televoteTotalsOnly).toBe(true);
    for (const country of stage.countries) {
      const fromCells = stage.votingCountries!.reduce(
        (sum, voter) => sum + Number(getCellPoints(country.code, voter.code)),
        0,
      );
      const links = data.received(country.code);

      expect(fromCells).toBe(country.juryPoints);
      expect(links.every((link) => link.televote === 0)).toBe(true);
      // The totals stay the board's.
      expect(getPoints(country)).toBe(country.points);
    }
  });
});
