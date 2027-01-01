import {
  CONTEST_TYPE_NAMES,
  CONTEST_TYPE_SHORT_NAMES,
  CONTEST_TYPE_TAB_NAMES,
  ContestType,
} from '@/data/contestTypes';
import type { EditionLogo } from '@/editionLogos/editionLogos';

/** The series in the order the picker shows them. */
export const PICKER_SERIES: readonly ContestType[] = ['esc', 'jesc', 'asia'];

/** One choice in the header's contest or theme picker. */
export interface PickerItem {
  /** The value the field stores: a contest / theme key (`2026`, `JESC-2025`) or a saved id. */
  value: string;
  /** An official edition's series; none for a quick select entry. */
  series?: ContestType;
  year?: number;
  /** "Eurovision 2026", or a quick select entry's own name. */
  name: string;
  /** Contests: the host country ("Austria"), read out and searched. */
  host?: string;
  /** Contests: the host heart, or a saved contest's heart or flag. */
  imageUrl?: string;
  /** An edition's own logo, before `imageUrl` (docs/edition-logos.md). */
  logo?: EditionLogo | null;
  /** False when `imageUrl` is a rectangular flag rather than a heart. */
  isHeart?: boolean;
  /** Themes: the swatch colour. */
  color?: string;
  /** Built-in themes: a small copy of the background. */
  thumbnailUrl?: string;
  /** Quick select: a quiet line under the name (a season's progress). */
  caption?: string;
}

/** Quick select first, then the series, then the national finals (contests only). */
export type PickerTab = ContestType | 'pinned' | 'finals';

/** The value a national final carries in the contest picker (`nf:<id>`). */
export const NATIONAL_FINAL_PREFIX = 'nf:';
/** A season in the quick select (seasons sit beside saved contests). */
export const SEASON_PREFIX = 'season:';

const seriesIndex = (item: PickerItem) =>
  item.series ? PICKER_SERIES.indexOf(item.series) : -1;

/** Newest year first; within a year, in series order. */
export const sortNewestFirst = (items: readonly PickerItem[]) =>
  [...items].sort(
    (a, b) => (b.year ?? 0) - (a.year ?? 0) || seriesIndex(a) - seriesIndex(b),
  );

/**
 * How many of a series' newest editions Latest shows. Eurovision has two: the
 * next one is added long before its show, and the last one that took place
 * should stay at hand until then.
 */
const LATEST_COUNT: Record<ContestType, number> = { esc: 2, jesc: 1, asia: 1 };

/**
 * The Latest row: the two newest Eurovisions and the newest edition of every
 * other series, newest first. Worked out from the data, never the date, so a
 * new edition shows up on its own and nothing drops out on 1 January.
 */
export const getLatestEditions = (
  editions: readonly PickerItem[],
): PickerItem[] =>
  sortNewestFirst(
    PICKER_SERIES.flatMap((series) =>
      sortNewestFirst(editions.filter((item) => item.series === series)).slice(
        0,
        LATEST_COUNT[series],
      ),
    ),
  );

/**
 * The tabs: Quick select when it has entries, then each series, leaving out
 * a series whose editions all show in Latest anyway (ESC Asia while it has
 * one edition).
 */
export const getPickerTabs = (
  pinned: readonly PickerItem[],
  editions: readonly PickerItem[],
  latest: readonly PickerItem[],
): PickerTab[] => {
  const inLatest = new Set(latest.map((item) => item.value));
  const tabs: PickerTab[] = pinned.length ? ['pinned'] : [];

  PICKER_SERIES.forEach((series) => {
    const ofSeries = editions.filter((item) => item.series === series);

    if (ofSeries.some((item) => !inLatest.has(item.value))) tabs.push(series);
  });

  return tabs;
};

export const getTabItems = (
  tab: PickerTab,
  pinned: readonly PickerItem[],
  editions: readonly PickerItem[],
): PickerItem[] => {
  if (tab === 'pinned') return [...pinned];
  // The national finals tab draws its own list.
  if (tab === 'finals') return [];

  return sortNewestFirst(editions.filter((item) => item.series === tab));
};

/** Tiles in a row of the grid of years. */
export const PICKER_COLUMNS = 4;
/** A longer grid gets a heading per decade (Eurovision, since 1956). */
const DECADES_OVER = 36;

export interface PickerGroup {
  /** The heading's decade, 1970; none when the grid is short. */
  decade?: number;
  items: PickerItem[];
}

/** A tab's years as the grid shows them: by decade, or all in one. */
export const groupByDecade = (items: readonly PickerItem[]): PickerGroup[] => {
  if (items.length <= DECADES_OVER) return [{ items: [...items] }];

  const groups: PickerGroup[] = [];

  items.forEach((item) => {
    const decade = Math.floor((item.year ?? 0) / 10) * 10;
    const last = groups[groups.length - 1];

    if (last?.decade === decade) last.items.push(item);
    else groups.push({ decade, items: [item] });
  });

  return groups;
};

/**
 * The option an arrow key goes to from `index`, counted through the groups:
 * up and down keep the column, across headings; a shorter row gives its last
 * tile. Undefined at the edges and for other keys.
 */
export const nextInGrid = (
  groups: readonly PickerGroup[],
  index: number,
  key: string,
): number | undefined => {
  const total = groups.reduce((sum, { items }) => sum + items.length, 0);

  if (key === 'Home') return 0;
  if (key === 'End') return total - 1;
  if (key === 'ArrowRight') return index + 1 < total ? index + 1 : undefined;
  if (key === 'ArrowLeft') return index > 0 ? index - 1 : undefined;
  if (key !== 'ArrowDown' && key !== 'ArrowUp') return undefined;

  const rows: { start: number; length: number }[] = [];
  let start = 0;

  groups.forEach(({ items }) => {
    for (let i = 0; i < items.length; i += PICKER_COLUMNS) {
      const length = Math.min(PICKER_COLUMNS, items.length - i);

      rows.push({ start, length });
      start += length;
    }
  });

  const from = rows.findIndex(
    (row) => index >= row.start && index < row.start + row.length,
  );
  const to = rows[from + (key === 'ArrowDown' ? 1 : -1)];

  if (from < 0 || !to) return undefined;

  return to.start + Math.min(index - rows[from].start, to.length - 1);
};

/**
 * The tab the picker opens on: the one holding `value` (Quick select before
 * its series), else `fallbackSeries`'s, else the first series.
 */
export const getInitialTab = (
  tabs: readonly PickerTab[],
  value: string,
  pinned: readonly PickerItem[],
  editions: readonly PickerItem[],
  fallbackSeries?: ContestType,
): PickerTab | undefined => {
  if (tabs.includes('pinned') && pinned.some((item) => item.value === value)) {
    return 'pinned';
  }

  const series =
    editions.find((item) => item.value === value)?.series ?? fallbackSeries;

  if (series && tabs.includes(series)) return series;

  return tabs.find((tab) => tab !== 'pinned') ?? tabs[0];
};

const SERIES_SEARCH_TERMS: Record<ContestType, string> = Object.fromEntries(
  PICKER_SERIES.map((series) => [
    series,
    [
      CONTEST_TYPE_NAMES[series],
      CONTEST_TYPE_SHORT_NAMES[series],
      CONTEST_TYPE_TAB_NAMES[series],
    ].join(' '),
  ]),
) as Record<ContestType, string>;

/** Lowercase words without accents; "jesc2025" splits into "jesc" "2025". */
const toWords = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/(\p{L})(\p{N})|(\p{N})(\p{L})/gu, '$1$3 $2$4')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

const searchWords = (item: PickerItem) =>
  toWords(
    [
      item.series ? SERIES_SEARCH_TERMS[item.series] : '',
      item.year ?? '',
      item.name,
      item.host ?? '',
    ].join(' '),
  );

/**
 * Every query word starts a word of the item's series names (Eurovision,
 * Junior, JESC, Asia…), year, name or host. Quick select entries first,
 * then editions newest first.
 */
export const searchPickerItems = (
  pinned: readonly PickerItem[],
  editions: readonly PickerItem[],
  query: string,
): PickerItem[] => {
  const terms = toWords(query);

  if (!terms.length) return [];

  const matches = (item: PickerItem) => {
    const words = searchWords(item);

    return terms.every((term) => words.some((word) => word.startsWith(term)));
  };

  return [
    ...pinned.filter(matches),
    ...sortNewestFirst(editions).filter(matches),
  ];
};
