import { describe, expect, it } from 'vitest';

import { buildSeasonDesign, seasonShareRows } from './season';

import type { SeasonCountries } from '@/seasons/types';
import { ShareImageAspectRatio } from '@/state/generalStore';

/*
 * The season share image, "My Eurovision 2027" (spec §7 Phase 4): every
 * country of the main contest with its flag and entry, in the main
 * contest's order, withdrawn countries left out.
 */

const countries: SeasonCountries = {
  SE: {
    selection: 'national-final',
    contestId: 'mf',
    entry: { artist: 'Alva', song: 'Glasögon' },
    entrySource: 'season',
  },
  NO: { selection: 'internal', entrySource: 'made-up' },
  PL: {
    selection: 'withdrawn',
    entry: { artist: 'X', song: 'Y' },
    entrySource: 'season',
  },
  'custom-abc': {
    selection: 'internal',
    entry: { artist: 'Floptropica', song: 'Ice' },
    entrySource: 'season',
  },
};

describe('the season share image', () => {
  it('lists the main contest’s countries in its order with their entries', () => {
    const { rows, songs } = seasonShareRows(
      [
        { code: 'NO', name: 'Norway' },
        {
          code: 'custom-abc',
          name: 'Floptropica',
          flag: '/flags/floptropica.svg',
        },
        { code: 'PL', name: 'Poland' },
        { code: 'SE', name: 'Sweden' },
      ],
      countries,
    );

    expect(rows.map((r) => r.code)).toEqual(['NO', 'custom-abc', 'SE']);
    expect(rows[1]).toMatchObject({
      name: 'Floptropica',
      flag: '/flags/floptropica.svg',
    });
    expect(songs).toEqual({
      SE: { artist: 'Alva', song: 'Glasögon' },
      'custom-abc': { artist: 'Floptropica', song: 'Ice' },
    });
  });

  it('is a scoreboard of flags and songs, no points or places, fitted to the space', () => {
    const design = buildSeasonDesign({
      aspectRatio: ShareImageAspectRatio.PORTRAIT,
      title: 'My Eurovision 2027',
      subtitle: 'Every country’s entry',
    });
    const layout = design.elements[0] as { children: Array<any> };
    const board = layout.children.find((el) => el.type === 'scoreboard');

    expect(design.data).toEqual({ source: 'provided' });
    expect(board).toMatchObject({
      showPoints: false,
      showRankings: false,
      showSongs: true,
      statusMode: 'uniform',
      fit: 'auto',
    });
    expect(layout.children.map((el) => el.id)).toEqual([
      'title',
      'subtitle',
      'scoreboard',
      'branding',
    ]);
  });
});
