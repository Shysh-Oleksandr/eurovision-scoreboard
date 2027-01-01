import { useMemo } from 'react';

import {
  buildBackgroundColorLookup,
  getSpecialBackgroundStyle,
} from '../../countryItem/utils/gradientUtils';

import { solidToken } from './solidToken';
import { RevealBarStyles } from './types';

import { useGeneralStore } from '@/state/generalStore';

/**
 * Every colour comes from the theme's board rows (DESIGN.md: the Board Colour
 * Rule): the leader's from a row that has its televote, the last country's
 * from one that still waits for it. The two always differ, so the bar can't
 * disappear into itself or into the theme's background.
 */
export const useRevealBarStyles = (): RevealBarStyles => {
  const overrides = useGeneralStore((s) => s.customTheme?.overrides || null);
  const themeYear = useGeneralStore(
    (s) => s.customTheme?.baseThemeYear ?? s.themeYear,
  );

  return useMemo(() => {
    const lookup = buildBackgroundColorLookup(overrides, themeYear);
    const special = (token: string) =>
      getSpecialBackgroundStyle(
        `bg-countryItem-${token}`,
        overrides,
        themeYear,
      );
    const level = solidToken(lookup, 'televoteFinishedBg');
    const fill = solidToken(lookup, 'televoteUnfinishedBg');
    const leaderText = solidToken(lookup, 'televoteFinishedText');
    const lastText = solidToken(lookup, 'televoteUnfinishedText');

    return {
      level,
      fill,
      fillEdge: lastText,
      leaderCard: special('televoteFinishedBg'),
      lastCard: special('televoteUnfinishedBg'),
      leaderBadge: special('televoteFinishedPointsBg'),
      lastBadge: special('televoteUnfinishedPointsBg'),
      gold: special('douzePointsBg'),
      leaderChip: { background: leaderText, color: level },
      lastChip: { background: lastText, color: fill },
    };
  }, [overrides, themeYear]);
};
