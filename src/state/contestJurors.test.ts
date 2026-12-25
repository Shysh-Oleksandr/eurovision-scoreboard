import fs from 'node:fs';
import path from 'node:path';

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { addJuror, removeJuror, updateJuror } from './contestJurors';
import { useCountriesStore } from './countriesStore';
import { useGeneralStore } from './generalStore';
import { ensureScoreboardEngine } from './scoreboard/engineLoader';
import { useScoreboardStore } from './scoreboardStore';

import { startEventFromSetup } from '@/components/setup/utils/startEventFromSetup';
import { runQuickResult } from '@/components/simulation/quickResult/runQuickResult';
import { computeCurrentSetupFingerprint } from '@/helpers/contestFingerprint';
import {
  applyContestSnapshotToStores,
  buildContestSnapshotFromStores,
} from '@/helpers/contestSnapshot';
import { nationalFinalFromFormat } from '@/seasons/nationalFinalSetups';
import type { ContestSeason } from '@/seasons/types';
import type { Contest } from '@/types/contest';
import type { ContestSnapshot } from '@/types/contestSnapshot';

/*
 * Jurors (docs/jurors.md, issue 01): a national final whose final is voted
 * by five jurors and the country's televote loads, runs to a winner, saves
 * and loads again with every juror's name; edits and removals reach every
 * copy.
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

const season = {
  _id: 'season',
  name: 'Eurovision 2026 season',
  year: 2026,
  mainContestId: 'main',
  countries: Object.fromEntries(
    ['SE', 'NO', 'FI', 'DK', 'IS', 'EE', 'LV', 'LT', 'PL', 'DE'].map((code) => [
      code,
      { selection: 'internal', entrySource: 'made-up' },
    ]),
  ),
  contests: [],
} as unknown as ContestSeason;

const JURORS = [
  { code: 'juror-1', name: 'Juror 1' },
  { code: 'juror-2', name: 'Ana Sánchez', picture: 'https://img.test/a.png' },
  { code: 'juror-3', name: 'Juror 3' },
  { code: 'juror-4', name: 'Juror 4' },
  { code: 'juror-5', name: 'Juror 5' },
];
const JUROR_CODES = JURORS.map((j) => j.code);

/** One final of ten made-up entries, voted by five jurors and Sweden's televote. */
const finalWithJurors = async (): Promise<ContestSnapshot> => {
  const { snapshot } = await nationalFinalFromFormat({
    format: 'one-final',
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
    seed: 'jurors',
  });

  return {
    ...snapshot,
    setup: {
      ...snapshot.setup,
      jurors: JURORS,
      stages: snapshot.setup.stages.map((stage) => ({
        ...stage,
        voters: [...JUROR_CODES, 'SE'],
        voterChannels: { SE: 'televote' },
      })),
    },
  } as ContestSnapshot;
};

const load = (snapshot: ContestSnapshot, simulation = false) =>
  applyContestSnapshotToStores(snapshot, { _id: 'nf' } as Contest, false, {
    generalInfo: false,
    theme: false,
    setup: true,
    simulation,
  });

const configuredVoters = () =>
  useCountriesStore.getState().configuredEventStages[0].votingCountries ?? [];

describe('jurors', () => {
  beforeAll(async () => {
    useGeneralStore.setState((s) => ({
      settings: { ...s.settings, enablePredefinedVotes: false },
    }));
    await ensureScoreboardEngine();
  });

  beforeEach(async () => {
    serveLineupFiles();
    useScoreboardStore.setState({ eventStages: [], predefinedVotes: {} });
    await load(await finalWithJurors());
  });

  it('load with their names and pictures, and nothing else', () => {
    expect(useCountriesStore.getState().jurors).toEqual(JURORS);
    expect(configuredVoters()).toEqual([
      { code: 'juror-1', name: 'Juror 1' },
      { code: 'juror-2', name: 'Ana Sánchez', flag: 'https://img.test/a.png' },
      { code: 'juror-3', name: 'Juror 3' },
      { code: 'juror-4', name: 'Juror 4' },
      { code: 'juror-5', name: 'Juror 5' },
      expect.objectContaining({ code: 'SE', name: 'Sweden' }),
    ]);
    // Jurors are voters, never entries.
    expect(
      useCountriesStore
        .getState()
        .getAllCountries()
        .some((c) => c.code.startsWith('juror-')),
    ).toBe(false);
  });

  it('vote with the jury only and the final runs to a winner', async () => {
    await startEventFromSetup();
    await runQuickResult('contest');
    const { winnerCountry, eventStages, predefinedVotes } =
      useScoreboardStore.getState();
    const [final] = eventStages;
    const votes = predefinedVotes[final.id];

    expect(winnerCountry).not.toBeNull();
    expect(Object.keys(votes.jury ?? {}).sort()).toEqual(JUROR_CODES);
    expect(Object.keys(votes.televote ?? {})).toEqual(['SE']);
    // Each juror gives a full ballot to the entries.
    const entries = new Set(final.countries.map((c) => c.code));

    for (const code of JUROR_CODES) {
      const ballot = votes.jury![code];

      expect(ballot.length).toBeGreaterThan(0);
      expect(ballot.every((v) => entries.has(v.countryCode))).toBe(true);
    }
  });

  it('save and load again with the show, names intact', async () => {
    await startEventFromSetup();
    await runQuickResult('contest');
    const saved =
      buildContestSnapshotFromStores() as unknown as ContestSnapshot;

    expect(saved.setup.jurors).toEqual(JURORS);

    // Another contest without jurors clears them...
    await load({
      ...saved,
      setup: { ...saved.setup, jurors: undefined },
    } as ContestSnapshot);
    expect(useCountriesStore.getState().jurors).toEqual([]);

    // ...and this one brings them back, in the setup and the show.
    await load(saved, true);
    expect(useCountriesStore.getState().jurors).toEqual(JURORS);
    const shown = useScoreboardStore.getState().eventStages[0].votingCountries;

    expect(shown?.find((v) => v.code === 'juror-2')).toEqual({
      code: 'juror-2',
      name: 'Ana Sánchez',
      flag: 'https://img.test/a.png',
    });
  });

  it('a rename reaches the setup, the running show and the save', async () => {
    await startEventFromSetup();
    updateJuror('juror-1', { name: 'Zagreb jury' });

    expect(configuredVoters()[0]).toEqual({
      code: 'juror-1',
      name: 'Zagreb jury',
    });
    expect(
      useScoreboardStore.getState().eventStages[0].votingCountries?.[0],
    ).toEqual({ code: 'juror-1', name: 'Zagreb jury' });
    expect(buildContestSnapshotFromStores().setup.jurors?.[0]).toEqual({
      code: 'juror-1',
      name: 'Zagreb jury',
    });
  });

  it('a removal takes the juror out of every setup stage, with an undo', () => {
    useScoreboardStore.setState({
      predefinedVotes: {
        [useCountriesStore.getState().configuredEventStages[0].id]: {
          jury: { 'juror-3': [], 'juror-4': [] },
        },
      },
    });
    const before = computeCurrentSetupFingerprint();
    const undo = removeJuror('juror-3');

    expect(useCountriesStore.getState().jurors.map((j) => j.code)).toEqual([
      'juror-1',
      'juror-2',
      'juror-4',
      'juror-5',
    ]);
    expect(configuredVoters().map((v) => v.code)).not.toContain('juror-3');
    expect(
      Object.keys(
        Object.values(useScoreboardStore.getState().predefinedVotes)[0].jury ??
          {},
      ),
    ).toEqual(['juror-4']);
    expect(computeCurrentSetupFingerprint()).not.toBe(before);

    undo();
    expect(useCountriesStore.getState().jurors).toEqual(JURORS);
    expect(configuredVoters().map((v) => v.code)).toContain('juror-3');
    expect(computeCurrentSetupFingerprint()).toBe(before);
  });

  it('a new juror takes the next code and the fan’s words', () => {
    const juror = addJuror((n) => `Jurado ${n}`);

    expect(juror).toEqual({ code: 'juror-6', name: 'Jurado 6' });
    expect(useCountriesStore.getState().jurors).toHaveLength(6);
  });

  describe('all at once (issue 09)', () => {
    const together = (snapshot: ContestSnapshot): ContestSnapshot => ({
      ...snapshot,
      setup: {
        ...snapshot.setup,
        stages: snapshot.setup.stages.map((stage) => ({
          ...stage,
          overrides: { ...stage.overrides, juryAnnouncement: 'together' },
        })),
      },
    });

    it('is saved and loaded with the stage', async () => {
      await load(together(await finalWithJurors()));
      const [stage] = useCountriesStore.getState().configuredEventStages;

      expect(stage.overrides?.juryAnnouncement).toBe('together');
      expect(
        buildContestSnapshotFromStores().setup.stages[0].overrides
          ?.juryAnnouncement,
      ).toBe('together');
    });

    it('gives every jury ballot at once, each row its jury total, with one undo', async () => {
      await load(together(await finalWithJurors()));
      await startEventFromSetup();
      const board = useScoreboardStore.getState();
      const [stage] = board.eventStages;
      const jury = board.predefinedVotes[stage.id]?.jury ?? {};
      const expected = new Map<string, number>();

      Object.values(jury).forEach((ballot) =>
        ballot.forEach((vote) =>
          expected.set(
            vote.countryCode,
            (expected.get(vote.countryCode) ?? 0) + vote.points,
          ),
        ),
      );
      expect(stage.isJuryVoting).toBe(true);

      const history = useScoreboardStore.temporal.getState();
      const stepsBefore = history.pastStates.length;

      useScoreboardStore
        .getState()
        .finishJuryVotingRandomly({ together: true });
      const [after] = useScoreboardStore.getState().eventStages;

      expect(after.isJuryVoting).toBe(false);
      after.countries.forEach((country) => {
        expect(country.juryPoints).toBe(expected.get(country.code) ?? 0);
        expect(country.lastReceivedPoints).toBe(
          expected.get(country.code) ?? null,
        );
        expect(country.showDouzePointsAnimation).toBeFalsy();
      });

      // One undo puts the board back before the jury.
      expect(
        useScoreboardStore.temporal.getState().pastStates.length - stepsBefore,
      ).toBe(1);
      useScoreboardStore.temporal.getState().undo();
      const [undone] = useScoreboardStore.getState().eventStages;

      expect(undone.isJuryVoting).toBe(true);
      expect(undone.countries.every((c) => c.juryPoints === 0)).toBe(true);
    });
  });
});
