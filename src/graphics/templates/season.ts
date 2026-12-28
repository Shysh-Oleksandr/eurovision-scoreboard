import { Design } from '../model/design';

import type { EntrySong } from '@/data/countries/entrySongs';
import type { Country } from '@/models';
import type { SeasonCountries } from '@/seasons/types';
import {
  ASPECT_RATIO_PRESETS,
  ShareImageAspectRatio,
} from '@/state/generalStore';

/*
 * The season share image, "My Eurovision 2027" (seasons spec §7, Phase 4):
 * every country of the main contest with its flag and entry, in the main
 * contest's order. A scoreboard of provided rows with the songs under them;
 * no points or places, since nothing has been voted on yet.
 */

export interface SeasonTemplateInput {
  aspectRatio: ShareImageAspectRatio;
  title: string;
  subtitle: string;
}

const LAYOUTS: Record<
  ShareImageAspectRatio,
  { title: number; subtitle: number; branding: number; paddingX: number }
> = {
  [ShareImageAspectRatio.LANDSCAPE]: {
    title: 38,
    subtitle: 22,
    branding: 18,
    paddingX: 44,
  },
  [ShareImageAspectRatio.SQUARE]: {
    title: 38,
    subtitle: 22,
    branding: 18,
    paddingX: 36,
  },
  [ShareImageAspectRatio.PORTRAIT]: {
    title: 42,
    subtitle: 24,
    branding: 20,
    paddingX: 32,
  },
};

const base = {
  x: 0,
  y: 0,
  rotation: 0,
  opacity: 1,
  locked: false,
  hidden: false,
};

/** The rows and their songs, in the main contest's order, withdrawn left out. */
export const seasonShareRows = (
  lineup: ReadonlyArray<{ code: string; name: string; flag?: string }>,
  countries: SeasonCountries,
): { rows: Country[]; songs: Record<string, EntrySong> } => {
  const rows: Country[] = [];
  const songs: Record<string, EntrySong> = {};

  for (const { code, name, flag } of lineup) {
    const country = countries[code];

    if (!country || country.selection === 'withdrawn') continue;
    rows.push({
      code,
      name,
      ...(flag ? { flag } : {}),
      juryPoints: 0,
      televotePoints: 0,
      points: 0,
      lastReceivedPoints: null,
    });
    const { artist, song } = country.entry ?? {};

    if (artist || song) {
      songs[code] = {
        ...(artist ? { artist } : {}),
        ...(song ? { song } : {}),
      };
    }
  }

  return { rows, songs };
};

export function buildSeasonDesign(input: SeasonTemplateInput): Design {
  const preset = ASPECT_RATIO_PRESETS[input.aspectRatio];
  const layout = LAYOUTS[input.aspectRatio];

  return {
    id: 'template-season',
    name: 'Season',
    version: 1,
    canvas: {
      width: preset.width,
      height: preset.height,
      autoSize: false,
      background: [{ kind: 'theme-bg', opacity: 1 }],
    },
    data: { source: 'provided' },
    elements: [
      {
        ...base,
        id: 'layout',
        type: 'stack',
        fillCanvas: true,
        direction: 'column',
        align: 'center',
        justify: 'center',
        gap: 0,
        paddingX: layout.paddingX,
        paddingY: 24,
        locked: true,
        children: [
          ...(input.title
            ? [
                {
                  ...base,
                  id: 'title',
                  type: 'text' as const,
                  text: input.title,
                  fontSize: layout.title,
                  fontWeight: 700,
                  color: '#ffffff',
                  align: 'center' as const,
                  uppercase: false,
                  shadow: '0 0 10px rgba(0, 0, 0, 0.2)',
                  lineHeight: 1.1,
                  fontSlot: 'ui' as const,
                  marginTop: 0,
                },
              ]
            : []),
          ...(input.subtitle
            ? [
                {
                  ...base,
                  id: 'subtitle',
                  type: 'text' as const,
                  text: input.subtitle,
                  fontSize: layout.subtitle,
                  fontWeight: 400,
                  color: '#ffffff',
                  align: 'center' as const,
                  uppercase: false,
                  shadow: '0 0 10px rgba(0, 0, 0, 0.2)',
                  lineHeight: 1.1,
                  fontSlot: 'ui' as const,
                  marginTop: input.title ? layout.subtitle / 3 : 0,
                },
              ]
            : []),
          {
            ...base,
            id: 'scoreboard',
            type: 'scoreboard' as const,
            columns: 3,
            itemSize: 'md' as const,
            showPoints: false,
            showRankings: false,
            shortNames: false,
            showSongs: true,
            showNextStage: false,
            limit: 0,
            statusMode: 'uniform' as const,
            rowOrder: 'ranked' as const,
            paddingY: 16,
            fit: 'auto' as const,
          },
          {
            ...base,
            id: 'branding',
            type: 'branding' as const,
            fontSize: layout.branding,
          },
        ],
      },
    ],
  };
}
