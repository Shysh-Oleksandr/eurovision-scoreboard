import { areRowsTogether } from './themeSpecifics';
import type { ThemeSpecifics } from './types';

/*
 * Straight rows without gaps (`areRowsTogether`): the distances the layouts
 * count with. The look itself is `.rows-together` in styles.css, which has the
 * same numbers.
 */

/** On a container of `CountryItemBase` rows: rows without gaps. */
export const ROWS_TOGETHER_CLASS = 'rows-together';

/** The class a container of board rows takes from the theme's row shape. */
export const rowShapeClass = (
  specifics: Pick<ThemeSpecifics, 'rowsTogether' | 'roundedCountryContainer'>,
) => {
  if (specifics.roundedCountryContainer) return 'rounded-design';

  return areRowsTogether(specifics) ? ROWS_TOGETHER_CLASS : '';
};

/** A board row with the gap under it, against one without, from 1024px up. */
const ROW_WITH_GAP = 41;
const ROW_ALONE = 35;

/** How much more the board may be scaled: what its rows lost. */
export const TOGETHER_ZOOM = ROW_WITH_GAP / ROW_ALONE;

/** The gap under a board row below 1024px: the row takes it over. */
export const PHONE_ROW_MARGIN = 3.5;

/** Between a place number and its row (`lg:ml-2`), which touch here. */
export const PLACE_GAP = 7;

/**
 * Between two columns, in the rows' own px. Wider with place numbers: a total
 * must not stand right beside the next column's place.
 */
export const togetherColumnGap = (hasPlaces: boolean, phone = false) => {
  if (!hasPlaces) return 4;

  return phone ? 7 : 10;
};

/**
 * Marks the last row of a column in a list that fills its columns one by one
 * (`data-column-end`): no line under it.
 */
export const isColumnEnd = (
  index: number,
  count: number,
  rowsPerColumn: number | null | undefined,
) =>
  index === count - 1 || (!!rowsPerColumn && (index + 1) % rowsPerColumn === 0)
    ? ''
    : undefined;
