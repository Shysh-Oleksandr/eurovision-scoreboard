import type { ItemState } from '@/theme/types';

/**
 * The rows of the theme editor's preview board. A real board shows several
 * row states at once, so a view holds one of each that go together: Jury
 * (points received, none yet, the country giving them), Televote (finished,
 * active, waiting) and Unqualified (through, not through).
 */
export type PreviewView = 'jury' | 'televote' | 'unqualified';

export const PREVIEW_VIEWS: readonly PreviewView[] = [
  'jury',
  'televote',
  'unqualified',
];

export interface PreviewBoardRow {
  state: ItemState;
  /** Country code. */
  code: string;
  points: number;
  lastPoints: number | null;
  /** The place number in the leader's colours. */
  isLeader?: boolean;
  /** The country giving its jury points. */
  isVotingCountry?: boolean;
  /** The viewer's own country: the row that is given points. */
  isMine?: boolean;
}

type RowSpec = Omit<PreviewBoardRow, 'code'> & { code?: string };

/** `code` left out: the viewer's country. A long name on purpose: BA. */
const VIEWS: Record<PreviewView, readonly RowSpec[]> = {
  jury: [
    {
      state: 'jury',
      points: 387,
      lastPoints: 12,
      isLeader: true,
      isMine: true,
    },
    { state: 'jury', code: 'BA', points: 342, lastPoints: 10 },
    { state: 'jury', code: 'TR', points: 298, lastPoints: null },
    {
      state: 'jury',
      code: 'GB',
      points: 265,
      lastPoints: null,
      isVotingCountry: true,
    },
    { state: 'jury', code: 'NO', points: 190, lastPoints: null },
  ],
  televote: [
    {
      state: 'televoteFinished',
      code: 'BA',
      points: 490,
      lastPoints: 148,
      isLeader: true,
    },
    { state: 'televoteFinished', code: 'TR', points: 480, lastPoints: 182 },
    { state: 'televoteActive', points: 387, lastPoints: null, isMine: true },
    { state: 'televoteUnfinished', code: 'GB', points: 265, lastPoints: null },
    { state: 'televoteUnfinished', code: 'NO', points: 190, lastPoints: null },
  ],
  unqualified: [
    {
      state: 'televoteFinished',
      points: 212,
      lastPoints: null,
      isLeader: true,
      isMine: true,
    },
    { state: 'televoteFinished', code: 'TR', points: 187, lastPoints: null },
    { state: 'televoteFinished', code: 'BA', points: 164, lastPoints: null },
    { state: 'unqualified', code: 'GB', points: 38, lastPoints: null },
    { state: 'unqualified', code: 'NO', points: 21, lastPoints: null },
  ],
};

/** Which rows stay when there's room for fewer: one of each kind. */
const FEWER: Record<PreviewView, Record<2 | 3, readonly number[]>> = {
  jury: { 2: [0, 2], 3: [0, 2, 3] },
  televote: { 2: [0, 2], 3: [0, 2, 3] },
  unqualified: { 2: [0, 3], 3: [0, 3, 4] },
};

/** Stands in for a country of the board that is the viewer's own. */
const STAND_IN = 'SE';

export type PreviewRowCount = 2 | 3 | 5;

export const previewBoardRows = (
  view: PreviewView,
  myCountry: string,
  count: PreviewRowCount = 5,
): PreviewBoardRow[] => {
  const mine = myCountry.toUpperCase();
  const specs =
    count === 5 ? VIEWS[view] : FEWER[view][count].map((i) => VIEWS[view][i]);

  return specs.map(({ code, ...row }) => ({
    ...row,
    code: code === undefined ? mine : code === mine ? STAND_IN : code,
  }));
};

/** The Colors tab's groups and the view that shows each. */
export const PREVIEW_VIEW_OF_COLOR_GROUP = {
  jury: 'jury',
  votingCountry: 'jury',
  leader: 'jury',
  jurypanel: 'jury',
  televote: 'televote',
  tvactive: 'televote',
  finished: 'televote',
  unqual: 'unqualified',
} as const satisfies Record<string, PreviewView>;

/** `ColorOverridesSection` types its groups with it, so none is forgotten. */
export type ColorGroupId = keyof typeof PREVIEW_VIEW_OF_COLOR_GROUP;
