import { describe, expect, it } from 'vitest';

import { officialFormatWithMadeUpEntries } from './nationalFinalSetups';

import type { OfficialLineup } from '@/types/lineupLibrary';

/*
 * Spec §4/§6: last year's official lineup is next year's format. "The
 * official format with made-up entries" keeps its stages, qualification and
 * voters and replaces every entry with a made-up one from the country's
 * name pools.
 */

const lastYear = {
  _id: 'mgp-2026',
  countryCode: 'NO',
  year: 2026,
  name: 'Melodi Grand Prix 2026',
  complete: true,
  version: 2,
  stagesCount: 2,
  entriesCount: 4,
  contributors: [],
  updatedAt: '2026-02-01T00:00:00.000Z',
  setup: {
    baseYear: 2026,
    stages: [
      {
        id: 'semi',
        name: 'Semi-final',
        order: 0,
        votingMode: 'TELEVOTE_ONLY',
        participants: ['custom-a', 'custom-b', 'custom-c'],
        qualifiesTo: [{ targetStageId: 'final', amount: 2 }],
        voters: ['NO'],
      },
      {
        id: 'final',
        name: 'Final',
        order: 1,
        participants: ['custom-d'],
        voters: ['SE', 'DK', 'NO'],
        voterChannels: { NO: 'televote' },
        overrides: {
          odds: { countryOdds: [['custom-d', 80, 70]] },
        },
      },
    ],
    entrySongs: {
      'custom-a': { song: 'Fjell' },
      'custom-d': { song: 'Vinter' },
    },
  },
  customEntriesUsed: [
    { code: 'custom-a', name: 'Ingrid Vold', flag: '/flags/no.svg' },
    { code: 'custom-b', name: 'Kaja', flag: 'https://example.com/b.png' },
    { code: 'custom-c', name: 'Olav', flag: '/flags/no.svg' },
    { code: 'custom-d', name: 'Mira', flag: '/flags/no.svg' },
  ],
} as unknown as OfficialLineup;

const make = (seed = 'seed') =>
  officialFormatWithMadeUpEntries(lastYear, {
    year: 2027,
    seed,
    theme: { standardThemeId: '2027' },
  });

describe('the official format with made-up entries', () => {
  it('keeps the stages, qualification and voters', async () => {
    const { snapshot, meta } = await make();
    const [semi, final] = snapshot.setup.stages;

    expect(meta).toMatchObject({
      name: 'Melodi Grand Prix',
      year: 2027,
      hostingCountryCode: 'NO',
      standardThemeId: '2027',
    });
    expect(semi).toMatchObject({
      id: 'semi',
      name: 'Semi-final',
      votingMode: 'TELEVOTE_ONLY',
      qualifiesTo: [{ targetStageId: 'final', amount: 2 }],
      voters: ['NO'],
    });
    expect(semi.participants).toHaveLength(3);
    expect(final).toMatchObject({
      voters: ['SE', 'DK', 'NO'],
      voterChannels: { NO: 'televote' },
    });
    expect(final.participants).toHaveLength(1);
  });

  it('replaces every entry, everywhere, with a made-up one', async () => {
    const { snapshot } = await make();
    const text = JSON.stringify(snapshot);

    for (const old of ['custom-a', 'custom-b', 'custom-c', 'custom-d']) {
      expect(text).not.toContain(`"${old}"`);
    }
    for (const name of ['Ingrid Vold', 'Kaja', 'Olav', 'Mira', 'Fjell']) {
      expect(text).not.toContain(name);
    }

    const entries = snapshot.customEntriesUsed;
    const used = snapshot.setup.stages.flatMap((s) => s.participants);

    expect(entries.map((e) => e.code).sort()).toEqual([...used].sort());
    for (const entry of entries) {
      expect(entry.name).toBeTruthy();
      expect(entry.flag).toBe('/flags/no.svg');
      expect(snapshot.setup.entrySongs?.[entry.code]?.song).toBeTruthy();
    }
    expect(snapshot.setup.stages[1].overrides?.odds?.countryOdds?.[0][0]).toBe(
      snapshot.setup.stages[1].participants[0],
    );
  });

  it('makes the same entries from the same seed', async () => {
    const names = async (seed: string) =>
      (await make(seed)).snapshot.customEntriesUsed.map((e) => e.name);

    expect(await names('one')).toEqual(await names('one'));
    expect(await names('one')).not.toEqual(await names('two'));
  });

  it('keeps the jurors and their role names (docs/jurors.md)', async () => {
    const withJurors = {
      ...lastYear,
      setup: {
        ...lastYear.setup,
        stages: lastYear.setup.stages.map((stage) =>
          stage.id === 'final'
            ? { ...stage, voters: ['juror-1', 'juror-2', 'NO'] }
            : stage,
        ),
        jurors: [
          { code: 'juror-1', name: 'National jury' },
          { code: 'juror-2', name: 'International jury' },
        ],
      },
    } as unknown as OfficialLineup;
    const { snapshot } = await officialFormatWithMadeUpEntries(withJurors, {
      year: 2027,
      seed: 'seed',
      theme: { standardThemeId: '2027' },
    });

    expect(snapshot.setup.jurors).toEqual(withJurors.setup.jurors);
    expect(snapshot.setup.stages[1].voters).toEqual([
      'juror-1',
      'juror-2',
      'NO',
    ]);
  });
});
