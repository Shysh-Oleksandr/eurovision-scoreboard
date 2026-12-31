import type { PreviewBoardRow } from '../preview/previewBoardRows';
import { PREVIEW_POINTS } from '../preview/usePreviewVote';

import {
  COLOR_STATES,
  type ColorPart,
  type ColorStateId,
  type ColorTarget,
  getColorState,
} from './boardColors';

/*
 * The Colors section on the preview: which part of the board was pressed,
 * and where on it the picked part is.
 */

const PART_OF_ANCHOR: Record<string, ColorPart> = {
  row: 'row',
  strip: 'row',
  flag: 'row',
  name: 'row',
  total: 'points',
  lastPoints: 'last',
};

/** Left of the row itself there's only its place number. */
const partAt = (element: Element): ColorPart =>
  PART_OF_ANCHOR[
    element.closest<HTMLElement>('[data-douze-anchor]')?.dataset.douzeAnchor ??
      ''
  ] ?? 'place';

export const colorStateOf = (
  row: Pick<PreviewBoardRow, 'state' | 'isVotingCountry' | 'lastPoints'>,
): ColorStateId => {
  if (row.state === 'jury') {
    if (row.isVotingCountry) return 'giving';

    return row.lastPoints ? 'received' : 'waiting';
  }

  return (
    {
      televoteUnfinished: 'televoteWaiting',
      televoteActive: 'televoteActive',
      televoteFinished: 'televoteDone',
      unqualified: 'notQualified',
    } as const
  )[row.state];
};

/** The state a row takes a part's colours from: another one's, for some. */
const ownerOf = (state: ColorStateId, part: ColorPart): ColorStateId => {
  const { group, parts } = getColorState(state);

  return parts[part]
    ? state
    : COLOR_STATES.find((other) => other.group === group && other.parts[part])!
        .id;
};

export const targetAt = (
  element: Element,
  row: PreviewBoardRow,
  /** First place, where the theme has colours of its own for it. */
  isFirst: boolean,
): ColorTarget => {
  const part = partAt(element);

  if (part === 'place' && isFirst) {
    return { kind: 'extra', id: 'first', channel: 0 };
  }

  return {
    kind: 'cell',
    state: ownerOf(colorStateOf(row), part),
    part,
    channel: 0,
    code: row.code,
  };
};

const SELECTOR: Record<Exclude<ColorPart, 'place'>, string> = {
  row: '[data-douze-anchor="strip"]',
  points: '[data-douze-anchor="total"]',
  last: '[data-douze-anchor="lastPoints"]',
};

/** The place number: what stands before the row. */
const numberOf = (row: Element) =>
  row.querySelector('[data-douze-anchor="row"]')?.previousElementSibling ??
  null;

interface PartOnBoard {
  element: Element;
  /** The row's or the strip's part it comes out from under (rounded rows). */
  after?: Element | null;
}

/**
 * Where the picked part is on the preview: on the row (or the value) that was
 * pressed, else, picked in the table, on the first that has it.
 */
export const findPart = (
  board: Element,
  target: ColorTarget,
  rows: readonly PreviewBoardRow[],
  {
    firstCode,
    hasFirstColors,
    nextValue,
  }: {
    firstCode: string;
    /** First place has colours of its own for its number. */
    hasFirstColors: boolean;
    /** Which value of the strip is lit. */
    nextValue: number;
  },
): PartOnBoard | null => {
  const rowOf = (code: string) => board.querySelector(`[data-code="${code}"]`);

  if (target.kind === 'palette') return null;

  if (target.kind === 'extra') {
    if (target.id === 'first') {
      const row = rowOf(firstCode);
      const element = row && numberOf(row);

      return element ? { element } : null;
    }
    if (target.id === 'outline') {
      const active = rows.find((row) => row.state === 'televoteActive');
      const element =
        active &&
        rowOf(active.code)?.querySelector('[data-douze-anchor="row"]');

      return element ? { element } : null;
    }

    const values = board.querySelectorAll('[data-strip] > div > div');
    const pressed = PREVIEW_POINTS.indexOf(target.points ?? 0);
    // Not pressed: the middle of the others, clear of the lit one.
    const other = pressed >= 0 && pressed !== nextValue ? pressed : 4;
    const element = values[target.id === 'stripNext' ? nextValue : other];

    return element ? { element } : null;
  }

  const { state, part, code: pressed } = target;
  const candidates = rows
    .filter(
      (row) =>
        ownerOf(colorStateOf(row), part) === state &&
        !(part === 'place' && hasFirstColors && row.code === firstCode),
    )
    .sort((a, b) => Number(b.code === pressed) - Number(a.code === pressed));

  for (const { code } of candidates) {
    const row = rowOf(code);
    const element =
      row &&
      (part === 'place' ? numberOf(row) : row.querySelector(SELECTOR[part]));

    if (row && element && (part !== 'last' || element.textContent)) {
      const isRounded = !!row.querySelector('[data-douze-layout="rounded"]');

      return {
        element,
        after:
          isRounded && part === 'points'
            ? row.querySelector(SELECTOR.row)
            : isRounded && part === 'last'
            ? row.querySelector(SELECTOR.points)
            : null,
      };
    }
  }

  return null;
};
