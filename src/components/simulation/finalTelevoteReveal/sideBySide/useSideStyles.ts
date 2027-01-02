import { CSSProperties, useMemo } from 'react';

import {
  buildBackgroundColorLookup,
  getSpecialBackgroundStyle,
} from '../../../countryItem/utils/gradientUtils';
import { solidToken } from '../solidToken';

import { useGeneralStore } from '@/state/generalStore';

/** As the board draws the row: waiting, getting its televote, with it. */
export type RowState = 'Unfinished' | 'Active' | 'Finished';

export interface SideColours {
  row: CSSProperties;
  total: CSSProperties;
  televote: CSSProperties;
  /** The board's ring around the row that is getting its televote. */
  ring?: string;
}

export interface SideStyles {
  states: Record<RowState, SideColours>;
  winner: CSSProperties;
  /** The light around the winner's box: its colour, then what runs ahead. */
  light: [string, string, string];
}

/**
 * Every colour comes from the theme's board rows (DESIGN.md: the Board Colour
 * Rule), so a theme needs nothing of its own for this.
 */
export const useSideStyles = (): SideStyles => {
  const overrides = useGeneralStore((s) => s.customTheme?.overrides || null);
  const themeYear = useGeneralStore(
    (s) => s.customTheme?.baseThemeYear ?? s.themeYear,
  );

  return useMemo(() => {
    const lookup = buildBackgroundColorLookup(overrides, themeYear);
    const pair = (token: string): CSSProperties => ({
      background: solidToken(lookup, `${token}Bg`),
      ...getSpecialBackgroundStyle(
        `bg-countryItem-${token}Bg`,
        overrides,
        themeYear,
      ),
      color: solidToken(lookup, `${token}Text`),
    });

    return {
      states: {
        Unfinished: {
          row: pair('televoteUnfinished'),
          total: pair('televoteUnfinishedPoints'),
          // A country that fell short goes back to these all over.
          televote: pair('televoteUnfinishedPoints'),
        },
        Active: {
          row: pair('televoteActive'),
          total: pair('televoteActivePoints'),
          televote: pair('televoteActiveLastPoints'),
          ring: solidToken(lookup, 'televoteOutline'),
        },
        Finished: {
          row: pair('televoteFinished'),
          total: pair('televoteFinishedPoints'),
          televote: pair('televoteFinishedLastPoints'),
        },
      },
      winner: pair('douzePoints'),
      light: [
        solidToken(lookup, 'douzePointsBg'),
        solidToken(lookup, 'douzePointsBlock1'),
        solidToken(lookup, 'douzePointsBlock2'),
      ],
    };
  }, [overrides, themeYear]);
};
