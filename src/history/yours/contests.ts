import type { ContestType } from '@/data/contestTypes';
import type { MyContestResult } from '@/types/myResults';

/**
 * The fan's finished contests as lists (docs/history.md §13): their order,
 * their titles, the one filter every page of Yours shares, the decades. Pure.
 */

/** "Afrivision 2025": the year follows the name, unless it's in there already. */
export const contestTitle = ({
  name,
  year,
}: Pick<MyContestResult, 'name' | 'year'>): string =>
  year === undefined || new RegExp(`(^|\\D)${year}(\\D|$)`).test(name)
    ? name
    : `${name} ${year}`;

const createdAt = (contest: MyContestResult) =>
  contest.createdAt ? Date.parse(contest.createdAt) : -Infinity;

/** By year, then when it was created, then name; no year goes last. */
export const newestFirst = (
  contests: readonly MyContestResult[],
): MyContestResult[] =>
  [...contests].sort((a, b) => {
    const years = (b.year ?? -Infinity) - (a.year ?? -Infinity);

    // -Infinity - -Infinity is NaN: two contests without a year.
    if (years) return years;
    const created = createdAt(b) - createdAt(a);

    if (created) return created;

    return a.name.localeCompare(b.name);
  });

/* ------------------------------ the filter ------------------------------ */

/** `all`, `group:<id>` or `type:<contest type>`. */
export type YoursFilter = string;

export const ALL_CONTESTS: YoursFilter = 'all';

export type YoursFilterOption = {
  value: YoursFilter;
  kind: 'all' | 'group' | 'type';
  /** A group's name; the others are worded by the page. */
  name?: string;
  type?: ContestType;
  count: number;
};

const TYPES: ContestType[] = ['esc', 'jesc', 'asia'];
const typeOf = (contest: MyContestResult): ContestType =>
  contest.contestType ?? 'esc';

export const groupFilter = (id: string): YoursFilter => `group:${id}`;

/**
 * All contests, the groups by name, then the series when there's more than
 * one. A group without finished contests isn't offered.
 */
export const filterOptions = (
  contests: readonly MyContestResult[],
  groups: readonly { _id: string; name: string }[],
): YoursFilterOption[] => {
  const types = TYPES.map((type) => ({
    value: `type:${type}`,
    kind: 'type' as const,
    type,
    count: contests.filter((c) => typeOf(c) === type).length,
  })).filter((option) => option.count > 0);

  return [
    { value: ALL_CONTESTS, kind: 'all', count: contests.length },
    ...groups
      .map((group) => ({
        value: groupFilter(group._id),
        kind: 'group' as const,
        name: group.name,
        count: contests.filter((c) => c.groupId === group._id).length,
      }))
      .filter((option) => option.count > 0)
      .sort((a, b) => a.name.localeCompare(b.name)),
    ...(types.length > 1 ? types : []),
  ];
};

/** The filter that applies: one that's no longer offered means all contests. */
export const activeFilter = (
  filter: YoursFilter,
  options: readonly YoursFilterOption[],
): YoursFilter =>
  options.some((option) => option.value === filter) ? filter : ALL_CONTESTS;

export const applyFilter = (
  contests: readonly MyContestResult[],
  filter: YoursFilter,
): MyContestResult[] => {
  const [kind, value] = [
    filter.slice(0, filter.indexOf(':')),
    filter.slice(filter.indexOf(':') + 1),
  ];

  if (kind === 'group') return contests.filter((c) => c.groupId === value);
  if (kind === 'type') return contests.filter((c) => typeOf(c) === value);

  return [...contests];
};

/* ------------------------------ lists ------------------------------ */

/** The contests by decade, in the order given; `null`: no year. */
export const byDecade = (
  contests: readonly MyContestResult[],
): [number | null, MyContestResult[]][] => {
  const decades = new Map<number | null, MyContestResult[]>();

  contests.forEach((contest) => {
    const decade =
      contest.year === undefined ? null : Math.floor(contest.year / 10) * 10;

    decades.set(decade, [...(decades.get(decade) ?? []), contest]);
  });

  return [...decades.entries()];
};

/** The first and last year, or null when no contest has one. */
export const yearSpan = (
  contests: readonly MyContestResult[],
): { first: number; last: number } | null => {
  const years = contests.flatMap((c) => (c.year === undefined ? [] : [c.year]));

  return years.length
    ? {
        first: years.reduce((a, b) => Math.min(a, b)),
        last: years.reduce((a, b) => Math.max(a, b)),
      }
    : null;
};
