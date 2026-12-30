import type { ItemState } from '@/theme/types';

/**
 * The rows of the theme editor's preview board. A real board shows several
 * row states at once, so a view holds one of each that go together: Jury
 * (points received, none yet, the country giving them), Televote (done,
 * getting points now, waiting) and Unqualified (through, not through).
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
  /** The country giving its jury points. */
  isVotingCountry?: boolean;
  /** The viewer's own country: the row that is given points. */
  isMine?: boolean;
}

type RowSpec = Omit<PreviewBoardRow, 'code' | 'lastPoints'> & {
  code?: string;
  lastPoints?: number;
};

/**
 * By points. `code` left out: the viewer's country. Close enough in Jury
 * that a 12 takes the lead; a long name on purpose: BA.
 */
const VIEWS: Record<PreviewView, readonly RowSpec[]> = {
  jury: [
    { state: 'jury', code: 'BA', points: 296, lastPoints: 10 },
    { state: 'jury', code: 'TR', points: 291 },
    { state: 'jury', points: 287, isMine: true },
    { state: 'jury', code: 'GB', points: 265, isVotingCountry: true },
    { state: 'jury', code: 'NO', points: 190, lastPoints: 8 },
    { state: 'jury', code: 'IT', points: 174 },
    { state: 'jury', code: 'SE', points: 161 },
    { state: 'jury', code: 'FR', points: 120 },
  ],
  televote: [
    { state: 'televoteFinished', code: 'BA', points: 490, lastPoints: 148 },
    { state: 'televoteFinished', code: 'TR', points: 480, lastPoints: 182 },
    { state: 'televoteFinished', code: 'FR', points: 402, lastPoints: 95 },
    { state: 'televoteActive', points: 387, isMine: true },
    { state: 'televoteUnfinished', code: 'GB', points: 265 },
    { state: 'televoteUnfinished', code: 'NO', points: 190 },
    { state: 'televoteUnfinished', code: 'IT', points: 174 },
    { state: 'televoteUnfinished', code: 'SE', points: 161 },
  ],
  unqualified: [
    { state: 'televoteFinished', code: 'BA', points: 212 },
    { state: 'televoteFinished', points: 187, isMine: true },
    { state: 'televoteFinished', code: 'TR', points: 164 },
    { state: 'televoteFinished', code: 'NO', points: 151 },
    { state: 'televoteFinished', code: 'IT', points: 140 },
    { state: 'unqualified', code: 'GB', points: 38 },
    { state: 'unqualified', code: 'SE', points: 29 },
    { state: 'unqualified', code: 'FR', points: 21 },
  ],
};

export const PREVIEW_ROW_COUNT = VIEWS.jury.length;

/**
 * Which rows stay when there's room for fewer, the first ones first: one of
 * each kind, yours among them.
 */
const FEWER: Record<PreviewView, readonly number[]> = {
  jury: [0, 2, 3, 1, 4, 5, 6, 7],
  televote: [0, 3, 4, 1, 5, 2, 6, 7],
  unqualified: [0, 1, 5, 2, 6, 3, 7, 4],
};

/** Stands in for a country of the board that is the viewer's own. */
const STAND_IN = 'ES';

export const previewBoardRows = (
  view: PreviewView,
  myCountry: string,
): PreviewBoardRow[] => {
  const mine = myCountry.toUpperCase();

  return VIEWS[view].map(({ code, lastPoints = null, ...row }) => ({
    ...row,
    lastPoints,
    code: code === undefined ? mine : code === mine ? STAND_IN : code,
  }));
};

/** The codes of the rows shown when only `count` fit. */
export const shownCodes = (
  view: PreviewView,
  rows: readonly PreviewBoardRow[],
  count: number,
): ReadonlySet<string> =>
  new Set(FEWER[view].slice(0, count).map((index) => rows[index].code));

/** The board's order once your row was given `given` points. */
export const previewOrder = (
  rows: readonly PreviewBoardRow[],
  given: number,
): string[] => {
  const total = (row: PreviewBoardRow) => row.points + (row.isMine ? given : 0);

  return [...rows].sort((a, b) => total(b) - total(a)).map((row) => row.code);
};

/** The Colors section's groups and the view that shows each. */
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
