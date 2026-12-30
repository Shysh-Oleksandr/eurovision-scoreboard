import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { editionAssignments, editionStages, getSetupKind } from './compare';
import { restoreRealSetup } from './restore';

import { applyNextYear } from '@/components/nextYear/applyNextYear';
import { getDefaultStageVoters } from '@/components/setup/post-setup/defaultStageVoters';
import { startEventFromSetup } from '@/components/setup/utils/startEventFromSetup';
import { Year } from '@/config';
import type { ContestType } from '@/data/contestTypes';
import {
  applyContestSnapshotToStores,
  buildContestSnapshotFromStores,
} from '@/helpers/contestSnapshot';
import { getFlagPath } from '@/helpers/getFlagPath';
import { CountriesPreset, EventStage, StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { resolveStagePointsSystem } from '@/state/scoreboard/stageOverrides';
import { getVoterChannelMode } from '@/state/scoreboard/voterChannels';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { getHostingCountryLogo } from '@/theme/hosting';
import type { Contest } from '@/types/contest';

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', () => ({
  playThemeSound: vi.fn(),
  notifyThemeSoundStageFinished: vi.fn(),
  isVotingPointsValueDouzeTier: vi.fn(() => false),
  playThemeSoundPointsAwardedIfNonDouze: vi.fn(),
  playThemeSoundTelevoteRevealIfNonDouze: vi.fn(),
}));

/*
 * The editions before 2004 (Junior's before 2016), picked in the setup and
 * played to a winner: the block's newer fields (docs/first-visit.md §1).
 */

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
const countries = () => useCountriesStore.getState();
const board = () => useScoreboardStore.getState();
const lineupOf = (type: ContestType, year: number): CountriesPreset =>
  JSON.parse(
    fs.readFileSync(
      path.join(
        process.cwd(),
        'public/data/countries',
        `${type === 'jesc' ? 'junior-' : ''}countries-${year}.json`,
      ),
      'utf8',
    ),
  );

const pick = async (type: ContestType, year: number) => {
  useGeneralStore.getState().setIsGfOnly(false);
  useGeneralStore.getState().setSettings({
    contestName: type === 'jesc' ? 'Junior Eurovision' : 'Eurovision',
    contestType: type,
  });
  await useGeneralStore.getState().setYear(String(year) as Year);

  const { lineupReal, usesRealSetup } = countries();
  const stages = editionStages(usesRealSetup ? lineupReal.setup : null);

  useCountriesStore.setState({
    configuredEventStages: stages,
    eventAssignments: editionAssignments(stages),
  });
};
const setupFinal = () => countries().configuredEventStages[0];
const changeFinal = (change: Partial<EventStage>) =>
  countries().setConfiguredEventStages([{ ...setupFinal(), ...change }]);
const pointsOf = (stage: EventStage | undefined) =>
  resolveStagePointsSystem(stage, useGeneralStore.getState());
const votersOf = (stage: EventStage) =>
  getDefaultStageVoters({
    ...stage,
    countries: [],
  }).map((voter) => voter.code);

/** Next year, as its dialog applies it when nothing in it is changed. */
const goToNextYear = (
  year: string,
  assignments = countries().eventAssignments,
) =>
  applyNextYear({
    plan: {
      assignments,
      waitingFrom: {},
      drawAvailable: false,
      usesDraw: false,
      canChooseWinner: false,
      preQualified: [],
      canMovePreviousHost: false,
      previousHostTo: null,
      waitingCount: 0,
    },
    year,
    hostingCountryCode: 'NL',
    openDraw: false,
    songs: {},
  });

beforeEach(async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    const file = url.split('?')[0].replace(/^https?:\/\/[^/]+/, '');

    return new Response(
      fs.readFileSync(path.join(process.cwd(), 'public', file), 'utf8'),
    );
  });
  await ensureScoreboardEngine();
  useGeneralStore.setState({ activeContest: null });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('an older edition nobody changed', () => {
  it.each([
    ...range(1957, 2003).map((year) => ['esc', year] as const),
    ...range(2003, 2015).map((year) => ['jesc', year] as const),
  ])('%s %i runs like the real show', async (type, year) => {
    await pick(type, year);
    expect(getSetupKind()).toBe('real');

    const [real] = lineupOf(type, year).realSetup!.stages;

    await startEventFromSetup();

    const stage = board().getCurrentStage()!;
    const { pointsSystem, allowMultiplePointsToSameEntry } = pointsOf(stage);
    const ballot = real.points ?? [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];

    expect(stage.votingMode).toBe(real.votingMode);
    expect(stage.votingCountries!.map((v) => v.code)).toEqual(real.voters);
    expect(stage.runningOrder).toEqual(real.runningOrder);
    expect(pointsSystem.map((p) => p.value).reverse()).toEqual(ballot);
    expect(allowMultiplePointsToSameEntry).toBe(!!real.severalToOne);
    expect(stage.votingCountries!.every((voter) => !!voter.name)).toBe(true);

    board().finishJuryVotingRandomly();
    expect(board().getCurrentStage()!.isOver).toBe(true);
    expect(board().winnerCountry).toBeTruthy();

    // Every voter gave its whole ballot.
    const given = board()
      .getCurrentStage()!
      .countries.reduce((sum, country) => sum + country.points, 0);
    const perVoter = ballot.reduce((sum, value) => sum + value, 0);

    expect(given).toBe(perVoter * real.voters!.length);
    // The show leaves the setup, and Settings, as they were.
    expect(getSetupKind()).toBe('real');
    expect(useGeneralStore.getState().pointsSystem.map((p) => p.value)).toEqual(
      [1, 2, 3, 4, 5, 6, 7, 8, 10, 12],
    );
  });
});

describe('the newer fields', () => {
  it('let one song get several of the ten points', async () => {
    await pick('esc', 1957);
    await startEventFromSetup();
    board().finishJuryVotingRandomly();

    const ballots = Object.values(
      board().predefinedVotes[board().currentStageId!].jury ?? {},
    );

    expect(ballots).toHaveLength(10);
    ballots.forEach((ballot) => expect(ballot).toHaveLength(10));
    expect(
      ballots.some(
        (ballot) => new Set(ballot.map((v) => v.countryCode)).size < 10,
      ),
    ).toBe(true);
  });

  it('animate the highest of 5, 3 and 1, and nothing in 1957 or 1972', async () => {
    const special = async (year: number) => {
      await pick('esc', year);

      return pointsOf(setupFinal())
        .pointsSystem.filter((p) => p.showDouzePoints)
        .map((p) => p.value);
    };

    expect(await special(1962)).toEqual([3]);
    expect(await special(1965)).toEqual([5]);
    expect(await special(1957)).toEqual([]);
    expect(await special(1972)).toEqual([]);
    expect(await special(1984)).toEqual([12]);
  });

  it('keep 1998’s few juries apart from the televote', async () => {
    await pick('esc', 1998);
    await startEventFromSetup();

    const { voterChannels, votingCountries } = board().getCurrentStage()!;
    const juries = votingCountries!
      .map((voter) => voter.code)
      .filter((code) => getVoterChannelMode(code, voterChannels) === 'jury');

    expect(juries.sort()).toEqual(['HU', 'RO', 'TR']);
    expect(getVoterChannelMode('GB', voterChannels)).toBe('televote');
  });

  it('bring the Kids Jury, which votes first', async () => {
    await pick('jesc', 2012);
    expect(countries().jurors).toEqual([
      { code: 'juror-1', name: 'Kids Jury' },
    ]);
    await startEventFromSetup();

    expect(board().getCurrentStage()!.votingCountries![0]).toMatchObject({
      code: 'juror-1',
      name: 'Kids Jury',
    });
  });

  it('bring Cyprus, which voted in 2005 without a song', async () => {
    await pick('jesc', 2005);
    await startEventFromSetup();

    const stage = board().getCurrentStage()!;

    expect(stage.votingCountries![0].code).toBe('CY');
    expect(stage.countries.map((c) => c.code)).not.toContain('CY');
  });
});

describe('a changed older edition', () => {
  it.each([
    ['points', 1962, () => changeFinal({ overrides: undefined })],
    [
      'several to one',
      1957,
      () => {
        const system = setupFinal().overrides!.pointsSystem!;

        changeFinal({
          overrides: {
            pointsSystem: { ...system, allowMultiplePointsToSameEntry: false },
          },
        });
      },
    ],
    [
      'a jury that televotes',
      1998,
      () =>
        changeFinal({
          voterChannels: { ...setupFinal().voterChannels, HU: 'televote' },
        }),
    ],
    [
      'voting mode',
      1974,
      () => changeFinal({ votingMode: StageVotingMode.JURY_AND_TELEVOTE }),
    ],
  ] as const)('%s: is the fan’s, and goes back', async (_, year, change) => {
    await pick('esc', year);

    const before = setupFinal();

    change();
    expect(getSetupKind()).toBe('own');

    const undo = restoreRealSetup()!;

    expect(getSetupKind()).toBe('real');
    expect(setupFinal().overrides).toEqual(before.overrides);
    expect(setupFinal().voterChannels).toEqual(before.voterChannels);
    undo();
    expect(getSetupKind()).toBe('own');
  });

  it('without the Kids Jury: the same', async () => {
    await pick('jesc', 2013);
    countries().setJurors([]);

    expect(getSetupKind()).toBe('own');
    expect(votersOf(setupFinal())).not.toContain('juror-1');

    const undo = restoreRealSetup()!;

    expect(getSetupKind()).toBe('real');
    expect(votersOf(setupFinal())[0]).toBe('juror-1');
    undo();
    expect(countries().jurors).toEqual([]);
  });
});

describe('after an older edition', () => {
  it('nothing of it stays in the next one picked', async () => {
    await pick('jesc', 2012);
    await pick('esc', 1962);
    expect(countries().jurors).toEqual([]);
    await pick('esc', 2026);

    expect(getSetupKind()).toBe('real');
    countries().configuredEventStages.forEach((stage) => {
      expect(stage.overrides?.pointsSystem).toBeUndefined();
      expect(pointsOf(stage).pointsSystem.map((p) => p.value)).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8, 10, 12,
      ]);
    });
  });

  it('Next year keeps its points, for the new countries too', async () => {
    await pick('esc', 1957);
    await startEventFromSetup();
    board().finishJuryVotingRandomly();
    goToNextYear('1958', { ...countries().eventAssignments, SE: 'GF' });

    expect(pointsOf(setupFinal())).toMatchObject({
      allowMultiplePointsToSameEntry: true,
      pointsSystem: Array(10).fill(expect.objectContaining({ value: 1 })),
    });
    expect(votersOf(setupFinal())).toContain('SE');
    expect(getSetupKind()).toBeNull();
  });

  it('Next year keeps the Kids Jury in the contest, not among its voters', async () => {
    await pick('jesc', 2013);
    await startEventFromSetup();
    board().finishJuryVotingRandomly();
    goToNextYear('2014');

    expect(countries().jurors).toHaveLength(1);
    expect(votersOf(setupFinal())).not.toContain('juror-1');
    expect(votersOf(setupFinal())).toHaveLength(12);
  });

  it('Next year after 1956 goes on with all 14 entries', async () => {
    await pick('esc', 1956);
    await startEventFromSetup();
    board().finishJuryVotingRandomly();
    goToNextYear('1957');

    expect(votersOf(setupFinal())).toHaveLength(14);
    expect(
      countries()
        .getContestParticipants()
        .map((c) => c.name),
    ).toContain('Switzerland 2');
  });

  it.each([
    ['esc', 1957],
    ['esc', 1998],
    ['jesc', 2012],
  ] as const)('%s %i saves and loads the same', async (type, year) => {
    await pick(type, year);
    await startEventFromSetup();
    board().finishJuryVotingRandomly();

    const played = board().getCurrentStage()!;
    const snapshot = JSON.parse(
      JSON.stringify(buildContestSnapshotFromStores()),
    );

    await pick('esc', 2026);
    await applyContestSnapshotToStores(
      snapshot,
      { _id: 'saved', name: 'Saved', year } as unknown as Contest,
      false,
      { generalInfo: true, theme: false, setup: true, simulation: true },
    );

    const [loaded] = board().eventStages;

    expect(loaded.votingCountries!.map((v) => [v.code, v.name])).toEqual(
      played.votingCountries!.map((v) => [v.code, v.name]),
    );
    expect(loaded.voterChannels).toEqual(played.voterChannels);
    expect(pointsOf(loaded)).toEqual(pointsOf(played));
    expect(
      Object.fromEntries(loaded.countries.map((c) => [c.code, c.points])),
    ).toEqual(
      Object.fromEntries(played.countries.map((c) => [c.code, c.points])),
    );
  });
});

describe('1956, with two songs a country', () => {
  const secondSongs = () =>
    countries().customCountries.filter((c) => c.isImported);
  const start = async () => {
    await pick('esc', 1956);
    await startEventFromSetup();
  };

  it('has 14 songs, seven voters and nothing to claim', async () => {
    await start();

    const stage = board().getCurrentStage()!;
    const [real] = countries().lineupReal.setup!.stages;

    expect(stage.countries).toHaveLength(14);
    expect(stage.runningOrder).toEqual(real.runningOrder);
    expect(stage.votingCountries!.map((v) => v.code)).toEqual([
      'NL',
      'CH',
      'BE',
      'DE',
      'FR',
      'LU',
      'IT',
    ]);
    expect(pointsOf(stage).pointsSystem.slice(-1)[0]).toMatchObject({
      value: 10,
      showDouzePoints: true,
    });
    // Its points are ours: the card says neither "real" nor "your version".
    expect(getSetupKind()).toBeNull();

    board().finishJuryVotingRandomly();
    expect(board().winnerCountry).toBeTruthy();
    expect(
      board()
        .getCurrentStage()!
        .countries.reduce((sum, country) => sum + country.points, 0),
    ).toBe(7 * 55);
  });

  it('has nobody’s turn once the last jury has voted', async () => {
    const isTurn = () => countries().getVotingCountry()?.code;

    // All at once, at random jury by jury, and all together.
    await start();
    expect(isTurn()).toBe('NL');
    board().finishJuryVotingRandomly();
    expect(board().getCurrentStage()!.isOver).toBe(true);
    expect(isTurn()).toBeUndefined();

    await start();
    for (let i = 0; i < 7; i += 1) board().giveRandomJuryPoints();
    expect(board().getCurrentStage()!.isOver).toBe(true);
    expect(isTurn()).toBeUndefined();

    await start();
    board().finishJuryVotingRandomly({ together: true });
    expect(board().getCurrentStage()!.isOver).toBe(true);
    expect(isTurn()).toBeUndefined();
  });

  it('knows both of a country’s songs', async () => {
    await start();

    const { lineupSongs } = countries();
    const swiss = board()
      .getCurrentStage()!
      .countries.filter((c) => c.name.startsWith('Switzerland'));

    expect(swiss.map((c) => [c.name, lineupSongs.songs[c.code]?.song])).toEqual(
      [
        ['Switzerland', 'Das alte Karussell'],
        ['Switzerland 2', 'Refrain'],
      ],
    );
    expect(swiss[1].flag).toBe('/flags/ch.svg');
    expect(swiss[1].shortCode).toBe('SU2');
    // The country's own flag shapes and heart.
    expect(getFlagPath(swiss[1], 'round')).toBe(getFlagPath('CH', 'round'));
    expect(getHostingCountryLogo(swiss[1]).logo).toBe(
      getHostingCountryLogo('CH').logo,
    );
  });

  it('saves and loads with all 14, and votes as before', async () => {
    await start();
    board().finishJuryVotingRandomly();

    const played = board().getCurrentStage()!;
    const snapshot = JSON.parse(
      JSON.stringify(buildContestSnapshotFromStores()),
    );

    expect(snapshot.customEntriesUsed).toHaveLength(7);
    await pick('esc', 2026);
    expect(secondSongs()).toEqual([]);
    await applyContestSnapshotToStores(
      snapshot,
      { _id: 'saved', name: 'Saved', year: 1956 } as unknown as Contest,
      false,
      { generalInfo: true, theme: false, setup: true, simulation: true },
    );

    const [loaded] = board().eventStages;
    const totals = (stage: EventStage) =>
      Object.fromEntries(stage.countries.map((c) => [c.name, c.points]));

    expect(totals(loaded)).toEqual(totals(played));
    expect(loaded.votingCountries).toHaveLength(7);
    expect(secondSongs()).toHaveLength(7);
  });

  it('leaves none of them in 1957', async () => {
    await start();
    await pick('esc', 1957);

    expect(secondSongs()).toEqual([]);
    expect(useGeneralStore.getState().importedCustomEntries).toEqual([]);
    expect(getSetupKind()).toBe('real');
  });

  it('keeps the fan’s own entries', async () => {
    const own = {
      code: 'custom-65f0c0ffee',
      name: 'Atlantis',
      category: 'Custom',
      flag: '/flags/ww.svg',
    };

    useCountriesStore.setState({ customCountries: [own] });
    await start();
    expect(countries().customCountries).toHaveLength(8);
    await pick('esc', 1957);
    expect(countries().customCountries).toEqual([own]);
    useCountriesStore.setState({ customCountries: [] });
  });
});
