import type { PreviewView } from '../preview/previewBoardRows';

import type { ThemeColors } from '@/theme/types';

/*
 * Every colour of the scoreboard a theme can set, as the Colors section's
 * table: a line per state of a row, a column per part of it. The names of
 * states and parts live here and in `widgets.themes.editor.colors`, nowhere
 * else.
 */

type Key =
  | `countryItem.${keyof ThemeColors['countryItem'] & string}`
  | `panelInfo.${keyof ThemeColors['panelInfo'] & string}`;

/** A part's background and text, by override key. */
export type ColorPair = readonly [background: Key, text?: Key];

export const COLOR_PARTS = ['row', 'points', 'last', 'place'] as const;
export type ColorPart = (typeof COLOR_PARTS)[number];

export type ColorStateId =
  | 'waiting'
  | 'received'
  | 'giving'
  | 'televoteWaiting'
  | 'televoteActive'
  | 'televoteDone'
  | 'notQualified';

export type ColorStateGroup = 'jury' | 'televote' | 'after';

export interface ColorState {
  id: ColorStateId;
  group: ColorStateGroup;
  /** The preview's view that has such a row. */
  view: PreviewView;
  /** A part left out has no colours of its own in this state. */
  parts: Partial<Record<ColorPart, ColorPair>>;
}

export const COLOR_STATES: readonly ColorState[] = [
  {
    id: 'waiting',
    group: 'jury',
    view: 'jury',
    parts: {
      row: ['countryItem.juryBg', 'countryItem.juryCountryText'],
      points: ['countryItem.juryPointsBg', 'countryItem.juryPointsText'],
      place: ['countryItem.juryPlaceContainerBg', 'countryItem.juryPlaceText'],
    },
  },
  {
    id: 'received',
    group: 'jury',
    view: 'jury',
    parts: {
      row: ['countryItem.juryReceivedBg', 'countryItem.juryReceivedText'],
      points: [
        'countryItem.juryReceivedPointsBg',
        'countryItem.juryReceivedPointsText',
      ],
      last: ['countryItem.juryLastPointsBg', 'countryItem.juryLastPointsText'],
    },
  },
  {
    id: 'giving',
    group: 'jury',
    view: 'jury',
    parts: {
      row: ['countryItem.juryVotingBg', 'countryItem.juryVotingText'],
      points: [
        'countryItem.juryVotingPointsBg',
        'countryItem.juryVotingPointsText',
      ],
    },
  },
  {
    id: 'televoteWaiting',
    group: 'televote',
    view: 'televote',
    parts: {
      row: [
        'countryItem.televoteUnfinishedBg',
        'countryItem.televoteUnfinishedText',
      ],
      points: [
        'countryItem.televoteUnfinishedPointsBg',
        'countryItem.televoteUnfinishedPointsText',
      ],
      last: [
        'countryItem.televoteLastPointsBg',
        'countryItem.televoteLastPointsText',
      ],
      place: [
        'countryItem.televoteUnfinishedPlaceContainerBg',
        'countryItem.televoteUnfinishedPlaceText',
      ],
    },
  },
  {
    id: 'televoteActive',
    group: 'televote',
    view: 'televote',
    parts: {
      row: ['countryItem.televoteActiveBg', 'countryItem.televoteActiveText'],
      points: [
        'countryItem.televoteActivePointsBg',
        'countryItem.televoteActivePointsText',
      ],
      last: [
        'countryItem.televoteActiveLastPointsBg',
        'countryItem.televoteActiveLastPointsText',
      ],
      place: [
        'countryItem.televoteActivePlaceContainerBg',
        'countryItem.televoteActivePlaceText',
      ],
    },
  },
  {
    id: 'televoteDone',
    group: 'televote',
    view: 'televote',
    parts: {
      row: [
        'countryItem.televoteFinishedBg',
        'countryItem.televoteFinishedText',
      ],
      points: [
        'countryItem.televoteFinishedPointsBg',
        'countryItem.televoteFinishedPointsText',
      ],
      last: [
        'countryItem.televoteFinishedLastPointsBg',
        'countryItem.televoteFinishedLastPointsText',
      ],
      place: [
        'countryItem.televoteFinishedPlaceContainerBg',
        'countryItem.televoteFinishedPlaceText',
      ],
    },
  },
  {
    id: 'notQualified',
    group: 'after',
    view: 'unqualified',
    parts: {
      row: ['countryItem.unqualifiedBg', 'countryItem.unqualifiedText'],
      points: [
        'countryItem.unqualifiedPointsBg',
        'countryItem.unqualifiedPointsText',
      ],
      last: [
        'countryItem.unqualifiedLastPointsBg',
        'countryItem.unqualifiedLastPointsText',
      ],
      place: [
        'countryItem.unqualifiedPlaceContainerBg',
        'countryItem.unqualifiedPlaceText',
      ],
    },
  },
];

export type ColorExtraId = 'first' | 'outline' | 'stripNext' | 'stripOthers';

export interface ColorExtra {
  id: ColorExtraId;
  view: PreviewView;
  pair: ColorPair;
}

/** On their own under the table. */
export const COLOR_EXTRAS: readonly ColorExtra[] = [
  {
    id: 'first',
    view: 'jury',
    pair: ['countryItem.leaderPlaceContainerBg', 'countryItem.leaderPlaceText'],
  },
  { id: 'outline', view: 'televote', pair: ['countryItem.televoteOutline'] },
  {
    id: 'stripNext',
    view: 'jury',
    pair: ['panelInfo.activeBg', 'panelInfo.activeText'],
  },
  {
    id: 'stripOthers',
    view: 'jury',
    pair: ['panelInfo.inactiveBg', 'panelInfo.inactiveText'],
  },
];

export const getColorState = (id: ColorStateId): ColorState =>
  COLOR_STATES.find((state) => state.id === id)!;

export const getColorExtra = (id: ColorExtraId): ColorExtra =>
  COLOR_EXTRAS.find((extra) => extra.id === id)!;

/** Every colour of the table, once each. */
export const TABLE_KEYS: readonly Key[] = [
  ...COLOR_STATES.flatMap(({ parts }) =>
    COLOR_PARTS.flatMap((part) => parts[part] ?? []),
  ),
  ...COLOR_EXTRAS.flatMap(({ pair }) => pair),
].filter((key): key is Key => !!key);

/**
 * Whether the board can draw a gradient, or a see-through colour, there: the
 * backgrounds of rows, place numbers and the strip (`gradientUtils.ts`). The
 * rest are solid colours in CSS variables.
 */
export const isRichColorKey = (key: string): boolean =>
  /^(?:countryItem\.(?!.*(?:Last)?PointsBg$)\w+Bg|panelInfo\.\w+Bg)$/.test(key);

/** What's picked in the Colors section: one part, or a colour everywhere. */
export type ColorTarget =
  | {
      kind: 'cell';
      state: ColorStateId;
      part: ColorPart;
      /** 0: the background, 1: the text. */
      channel: 0 | 1;
      /** The row it was pressed on; none from the table. */
      code?: string;
    }
  | {
      kind: 'extra';
      id: ColorExtraId;
      channel: 0 | 1;
      /** The strip's value it was pressed on. */
      points?: number;
    }
  /** A colour of the palette, with everything that had it when it was picked. */
  | { kind: 'palette'; refs: readonly string[] };

export const pairOf = (target: ColorTarget): ColorPair | null => {
  if (target.kind === 'cell') {
    return getColorState(target.state).parts[target.part] ?? null;
  }

  return target.kind === 'extra' ? getColorExtra(target.id).pair : null;
};

/** The view that shows the target; none for a colour used all over. */
export const viewOf = (target: ColorTarget): PreviewView | null => {
  if (target.kind === 'cell') return getColorState(target.state).view;

  return target.kind === 'extra' ? getColorExtra(target.id).view : null;
};
