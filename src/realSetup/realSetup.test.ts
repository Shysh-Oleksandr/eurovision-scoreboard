import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { adoptRealSetup } from './adopt';
import { editionAssignments, editionStages, getSetupKind } from './compare';
import { restoreRealSetup } from './restore';

import { applyNextYear } from '@/components/nextYear/applyNextYear';
import { getDefaultStageVoters } from '@/components/setup/post-setup/defaultStageVoters';
import {
  needsStageSetup,
  readyStage,
} from '@/components/setup/utils/readyStage';
import { startEventFromSetup } from '@/components/setup/utils/startEventFromSetup';
import { Year } from '@/config';
import { HISTORY_YEARS } from '@/data/history/editionHistory';
import { startFromScratch } from '@/firstVisit/startFromScratch';
import { useFirstVisitStore } from '@/firstVisit/store';
import {
  applyContestSnapshotToStores,
  buildContestSnapshotFromStores,
} from '@/helpers/contestSnapshot';
import {
  CountryAssignmentGroup,
  EventStage,
  StageId,
  StageVotingMode,
} from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { getVoterChannelMode } from '@/state/scoreboard/voterChannels';
import { useScoreboardStore } from '@/state/scoreboardStore';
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
 * An edition picked in the setup, unchanged, runs like the real show: its
 * voters, orders and voting systems. Changing something makes it the fan's.
 */

const countries = () => useCountriesStore.getState();
const board = () => useScoreboardStore.getState();
const historyOf = (year: number) =>
  JSON.parse(
    fs.readFileSync(
      path.join(process.cwd(), `public/data/history/esc-${year}.json`),
      'utf8',
    ),
  );
const byId = (stages: EventStage[], id: string) =>
  stages.find((stage) => stage.id === id)!;

/** As the setup's hooks fill it (`useInitialLineup`, `useCountryAssignments`). */
const settle = () => {
  const { lineupReal, usesRealSetup } = countries();
  const stages = editionStages(usesRealSetup ? lineupReal.setup : null);

  useCountriesStore.setState({
    configuredEventStages: stages,
    eventAssignments: editionAssignments(stages),
  });
};

const pick = async (year: number | string, isGfOnly = false) => {
  useGeneralStore.getState().setIsGfOnly(isGfOnly);
  useGeneralStore.getState().setSettings({
    contestName: 'Eurovision',
    contestType: 'esc',
  });
  await useGeneralStore.getState().setYear(String(year) as Year);
  settle();
};

const move = (code: string, group: string) =>
  countries().setEventAssignments({
    ...countries().eventAssignments,
    [code]: group,
  });

const changeStage = (id: string, change: Partial<EventStage>) =>
  countries().setConfiguredEventStages(
    countries().configuredEventStages.map((stage) =>
      stage.id === id ? { ...stage, ...change } : stage,
    ),
  );

/** Finishes the stage and goes on, as Continue does. */
const playOn = async () => {
  const stage = board().getCurrentStage()!;

  if (stage.votingMode !== StageVotingMode.TELEVOTE_ONLY) {
    board().finishJuryVotingRandomly();
  }
  if (!board().getCurrentStage()!.isOver) {
    board().finishTelevoteVotingRandomly();
  }

  const next = board().getNextStage();

  if (!next) return;
  board().prepareForNextStage();
  board().setEventStages(
    board().eventStages.map((s) => (s.id === next.id ? readyStage(s) : s)),
  );
  await board().continueToNextPhase();
};

beforeEach(async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    const file = url.split('?')[0].replace(/^https?:\/\/[^/]+/, '');

    return new Response(
      fs.readFileSync(path.join(process.cwd(), 'public', file), 'utf8'),
    );
  });
  await ensureScoreboardEngine();
  useGeneralStore.setState({ activeContest: null });
  useFirstVisitStore.setState({ realSetupAdopted: false });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('an unchanged edition', () => {
  it.each(HISTORY_YEARS)('%i runs like the real show', async (year) => {
    await pick(year);
    expect(getSetupKind()).toBe('real');

    const history = historyOf(year);

    expect(
      needsStageSetup(
        readyStage(
          board().eventStages[0] ?? {
            ...countries().configuredEventStages[0],
            countries: countries()
              .getAllCountries()
              .filter(
                (c) =>
                  countries().eventAssignments[c.code] ===
                  countries().configuredEventStages[0].id,
              )
              .map((c) => ({
                ...c,
                juryPoints: 0,
                televotePoints: 0,
                points: 0,
                lastReceivedPoints: null,
              })),
          },
        ),
      ),
    ).toBe(false);
    await startEventFromSetup();

    for (const round of history.rounds) {
      const stage = board().getCurrentStage()!;
      const real = byId(editionStages(countries().lineupReal.setup), stage.id);
      const voters = new Set(
        Object.values(round.ballots).flatMap((b) => Object.keys(b as object)),
      );

      expect(stage.id).toBe(round.stage);
      expect(stage.votingMode).toBe(real.votingMode);
      expect(new Set(stage.votingCountries!.map((v) => v.code))).toEqual(
        voters,
      );
      if (round.stage !== StageId.GF) {
        expect(stage.runningOrder).toEqual(real.runningOrder);
      }
      // Everyone in the stage has a place, once.
      expect([...stage.runningOrder!].sort()).toEqual(
        stage.countries.map((c) => c.code).sort(),
      );
      await playOn();
    }

    expect(board().winnerCountry).toBeTruthy();
    // The show leaves the setup as it was.
    expect(getSetupKind()).toBe('real');
    expect(board().realShow).toBeNull();
    expect(board().holdsRealShowVotes).toBe(false);
  });

  it('puts surprise finalists in the places of those they knocked out', async () => {
    await pick(2024);
    await startEventFromSetup();
    await playOn();
    await playOn();

    const final = board().getCurrentStage()!;
    const real = byId(countries().configuredEventStages, 'GF').runningOrder!;

    final.runningOrder!.forEach((code, i) => {
      if (real.includes(code) && final.countries.length === real.length) {
        expect(real[i]).toBe(code);
      }
    });
  });

  it('reads out the televote country by country in 2004–2008', async () => {
    await pick(2008, true);
    await startEventFromSetup();

    const final = board().getCurrentStage()!;

    expect(final.votingMode).toBe(StageVotingMode.COMBINED);
    final.votingCountries!.forEach(({ code }) =>
      expect(getVoterChannelMode(code, final.voterChannels)).toBe('televote'),
    );
  });

  it('calls the final’s voters in the real order, the Rest of the World last', async () => {
    await pick(2024, true);
    await startEventFromSetup();

    const codes = board()
      .getCurrentStage()!
      .votingCountries!.map((v) => v.code);

    expect(codes).toEqual(countries().lineupReal.setup!.stages[2].voters);
    expect(codes[codes.length - 1]).toBe('WW');
  });

  it('leaves nothing behind in the next edition', async () => {
    await pick(2012);
    await pick(2020);
    expect(getSetupKind()).toBeNull();
    expect(countries().usesRealSetup).toBe(false);
    countries().configuredEventStages.forEach((stage) => {
      expect(stage.runningOrder).toBeUndefined();
      expect(stage.combineBy).toBeUndefined();
    });
  });
});

describe('the fan’s own version', () => {
  beforeEach(() => pick(2026));

  it('starts with a moved country and ends when it’s back', () => {
    move('IS', StageId.SF1);
    expect(getSetupKind()).toBe('own');
    move('IS', CountryAssignmentGroup.NOT_PARTICIPATING);
    expect(getSetupKind()).toBe('real');
  });

  it('lets an added country vote, and a removed one not', () => {
    move('IS', StageId.SF1);
    move('SE', CountryAssignmentGroup.NOT_PARTICIPATING);

    const voters = getDefaultStageVoters({
      ...byId(countries().configuredEventStages, 'GF'),
      countries: [],
    }).map((v) => v.code);

    expect(voters).toContain('IS');
    expect(voters).toContain('WW');
    expect(voters).not.toContain('SE');
  });

  it.each<[string, () => void]>([
    [
      'voting system',
      () => changeStage('SF1', { votingMode: StageVotingMode.TELEVOTE_ONLY }),
    ],
    ['running order', () => changeStage('SF1', { runningOrder: ['SE', 'MD'] })],
    [
      'voters',
      () =>
        changeStage('GF', {
          votingCountries: [{ code: 'SE', name: 'Sweden' }],
        }),
    ],
    [
      'stages',
      () =>
        countries().setConfiguredEventStages(
          countries().configuredEventStages.slice(1),
        ),
    ],
    [
      'points in Settings',
      () =>
        useGeneralStore.setState({
          settingsPointsSystem: [{ value: 5, showDouzePoints: false, id: 0 }],
        }),
    ],
  ])('counts a change of %s, and goes back', (_, change) => {
    const { settingsPointsSystem } = useGeneralStore.getState();

    try {
      change();
      expect(getSetupKind()).toBe('own');

      const before = {
        stages: countries().configuredEventStages,
        groups: countries().eventAssignments,
      };
      const undo = restoreRealSetup()!;

      expect(getSetupKind()).toBe('real');
      undo();
      expect(countries().configuredEventStages).toBe(before.stages);
      expect(countries().eventAssignments).toBe(before.groups);
      expect(getSetupKind()).toBe('own');
    } finally {
      useGeneralStore.setState({ settingsPointsSystem });
    }
  });

  it('isn’t made by odds, names or songs', () => {
    countries().updateCountryOdds('SE', { juryOdds: 99 });
    countries().setEntryOverride('SE', { name: 'Sverige' });
    countries().setContestSongs({ SE: { artist: 'A', song: 'B' } });
    expect(getSetupKind()).toBe('real');
    move('IS', StageId.SF1);
    restoreRealSetup();
    expect(countries().countryOdds.SE.juryOdds).toBe(99);
    expect(countries().entryOverrides.SE.name).toBe('Sverige');
    expect(countries().contestSongs.SE).toBeTruthy();
  });

  it('is never said of a saved contest', () => {
    useGeneralStore.setState({ activeContest: { _id: 'x' } as Contest });
    expect(getSetupKind()).toBeNull();
  });
});

describe('saving and Next year', () => {
  const save = () =>
    JSON.parse(JSON.stringify(buildContestSnapshotFromStores()));

  it('a saved contest starts from the real setup again', async () => {
    await pick(2024);
    await startEventFromSetup();
    await playOn();
    await playOn();
    await playOn();

    const snapshot = save();

    expect(snapshot.setup.realSetup).toBe(true);
    await pick(2010);
    await applyContestSnapshotToStores(
      snapshot,
      { _id: 'saved', name: 'Mine', year: 2024 } as unknown as Contest,
      false,
      { generalInfo: true, theme: false, setup: true, simulation: true },
    );
    expect(countries().usesRealSetup).toBe(true);
    expect(byId(countries().configuredEventStages, 'GF').runningOrder).toEqual(
      countries().lineupReal.setup!.stages[2].runningOrder,
    );
  });

  it('Next year keeps the format, not the order or the voters', async () => {
    await pick(2024);
    applyNextYear({
      plan: {
        assignments: { ...countries().eventAssignments },
        usesDraw: false,
        waitingCount: 0,
        waitingFrom: {},
      } as unknown as Parameters<typeof applyNextYear>[0]['plan'],
      year: '2025',
      hostingCountryCode: 'CH',
      openDraw: false,
      songs: {},
    });
    expect(countries().usesRealSetup).toBe(false);
    expect(getSetupKind()).toBeNull();
    countries().configuredEventStages.forEach((stage) =>
      expect(stage.runningOrder).toBeUndefined(),
    );
    expect(
      getDefaultStageVoters({
        ...byId(countries().configuredEventStages, 'GF'),
        countries: [],
      }).map((v) => v.code),
    ).not.toContain('WW');
  });

  it('a contest started empty belongs to no edition', async () => {
    await startFromScratch('  Song Night ');

    const { settings } = useGeneralStore.getState();

    expect([settings.contestName, settings.contestYear]).toEqual([
      'Song Night',
      '',
    ]);
    expect(getSetupKind()).toBeNull();
    ['SE', 'NO', 'FI', 'DK', 'IS', 'EE'].forEach((code) =>
      move(code, StageId.GF),
    );
    countries().updateCountryOdds('SE', { juryOdds: 80, televoteOdds: 70 });
    await startEventFromSetup();
    expect(board().getCurrentStage()!.votingCountries).toHaveLength(6);

    const snapshot = save();

    expect(snapshot.setup.baseYear).toBeUndefined();
    expect(snapshot.setup.fromScratch).toBe(true);
    expect(snapshot.setup.countryOdds).toEqual([['SE', 80, 70]]);
    await pick(2010);
    await applyContestSnapshotToStores(
      snapshot,
      { _id: 'own', name: 'Song Night' } as unknown as Contest,
      false,
      { generalInfo: true, theme: false, setup: true, simulation: false },
    );
    expect(countries().isFromScratch).toBe(true);
    expect(countries().configuredEventStages).toHaveLength(1);
    expect(countries().countryOdds.SE).toEqual({
      juryOdds: 80,
      televoteOdds: 70,
    });
  });
});

describe('setups from before the real setup (adoptRealSetup)', () => {
  const openOld = async (change: () => void = () => {}) => {
    await pick(2012);
    useCountriesStore.setState({ usesRealSetup: false });
    settle();
    change();
    adoptRealSetup();

    return countries().usesRealSetup;
  };

  it('adopts an untouched one, also with the A–Z order Start saved', async () => {
    expect(await openOld()).toBe(true);
    expect(getSetupKind()).toBe('real');

    useFirstVisitStore.setState({ realSetupAdopted: false });
    expect(
      await openOld(() =>
        changeStage('SF1', { runningOrder: ['AL', 'AT', 'BE', 'CY'] }),
      ),
    ).toBe(true);
  });

  it.each<[string, () => void]>([
    ['a moved country', () => move('SE', StageId.SF1)],
    [
      'own voters',
      () =>
        changeStage('GF', {
          votingCountries: [{ code: 'SE', name: 'Sweden' }],
        }),
    ],
    ['an own order', () => changeStage('SF1', { runningOrder: ['CY', 'AL'] })],
    [
      'a saved contest',
      () =>
        useGeneralStore.setState({ activeContest: { _id: 'x' } as Contest }),
    ],
    [
      'another year',
      () => useGeneralStore.getState().setSettings({ contestYear: '2030' }),
    ],
  ])('leaves %s alone', async (_, change) => {
    expect(await openOld(change)).toBe(false);
  });

  it('waits while a show is up', async () => {
    await openOld(() =>
      useScoreboardStore.setState({
        eventStages: countries().configuredEventStages,
      }),
    );
    expect(countries().usesRealSetup).toBe(false);
    expect(useFirstVisitStore.getState().realSetupAdopted).toBe(false);
  });

  it('gives INITIAL_YEAR its host back, once', async () => {
    await pick(2026);
    useCountriesStore.setState({ usesRealSetup: false });
    settle();
    useGeneralStore.getState().setSettings({ hostingCountryCode: 'CH' });
    adoptRealSetup();
    expect(useGeneralStore.getState().settings.hostingCountryCode).toBe('AT');
    useGeneralStore.getState().setSettings({ hostingCountryCode: 'CH' });
    adoptRealSetup();
    expect(useGeneralStore.getState().settings.hostingCountryCode).toBe('CH');
  });
});
