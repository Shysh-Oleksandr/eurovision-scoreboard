'use client';
import { ChevronDown, LayoutGrid, List, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import HistoryLink from '../../components/HistoryLink';
import { pushHistoryPath } from '../../navigation';
import { yoursPath } from '../../route';
import { foldText } from '../../search';
import { leaderboardRows } from '../stats';
import { useYours, useYoursText } from '../yoursContext';
import { useYoursStore } from '../yoursStore';

import EntryFlagImage from './EntryFlagImage';
import { useYoursFormat } from './format';
import YoursFilter from './YoursFilter';

import { Checkbox } from '@/components/common/Checkbox';
import { EUROVISION_COUNTRIES } from '@/data/countries/common-countries';
import type { MyLeaderboardRow } from '@/types/publicLeaderboard';

const EUROVISION = new Set(EUROVISION_COUNTRIES.map((c) => c.code));

type SortKey =
  | 'name'
  | 'wins'
  | 'finals'
  | 'participations'
  | 'winRate'
  | 'podiums'
  | 'top5'
  | 'top10'
  | 'avgGrandFinalPoints'
  | 'totalGrandFinalPoints'
  | 'qualRate'
  | 'qualifyingStreak';

/** The table's columns with the leaderboard's labels (`widgets.contests.leaderboard`). */
const COLUMNS: [Exclude<SortKey, 'name'>, string][] = [
  ['wins', 'wins'],
  ['finals', 'finals'],
  ['participations', 'participations'],
  ['winRate', 'winRate'],
  ['podiums', 'top3'],
  ['top5', 'top5'],
  ['top10', 'top10'],
  ['avgGrandFinalPoints', 'avgGfPoints'],
  ['totalGrandFinalPoints', 'totalGfPoints'],
  ['qualRate', 'qualRate'],
  ['qualifyingStreak', 'qualStreak'],
];

/** Null: it says nothing about the entry, and goes last whatever the order. */
const valueOf = (
  row: MyLeaderboardRow,
  key: Exclude<SortKey, 'name'>,
): number | null =>
  key === 'qualRate'
    ? row.semiFinals > 0
      ? row.qualifiedFromSemis / row.semiFinals
      : null
    : key === 'qualifyingStreak' && row.semiFinals === 0
    ? null
    : row[key];

/**
 * Everyone in the fan's contests (docs/history.md §13): cards A to Z, or
 * the leaderboard this page replaced as a table, sorted by any column.
 */
const YoursCountries: React.FC = () => {
  const t = useYoursText();
  const th = useTranslations('history');
  const tLb = useTranslations('widgets.contests.leaderboard');
  const { entries, entryOf, namesOf } = useYours();
  const view = useYoursStore((state) => state.countriesView);
  const setView = useYoursStore((state) => state.setCountriesView);
  const [query, setQuery] = useState('');
  const [onlyEurovision, setOnlyEurovision] = useState(false);

  const rows = useMemo(
    () =>
      leaderboardRows(entries)
        .map((row) => ({ row, entry: entryOf(row.code) }))
        .sort((a, b) => a.entry.name.localeCompare(b.entry.name)),
    [entries, entryOf],
  );
  const needle = foldText(query);
  const shown = rows.filter(
    ({ row }) =>
      (!onlyEurovision || EUROVISION.has(row.code)) &&
      (!needle ||
        namesOf(row.code).some((name) => foldText(name).includes(needle))),
  );

  return (
    <article>
      <header className="flex flex-col gap-3 2cols:flex-row 2cols:items-start 2cols:gap-[18px]">
        <div className="min-w-0 flex-1">
          <h2 className="text-[24px] font-extrabold leading-[1.1] tracking-[-0.03em] 2cols:text-[32px]">
            {th('countries.title')}
          </h2>
          <p className="mt-1.5 text-[12.5px] font-semibold leading-[1.45] text-white/70 2cols:text-[13.5px]">
            {t(
              rows.some(({ row }) => row.code.startsWith('custom-'))
                ? 'countries.summaryOwn'
                : 'countries.summary',
              { count: rows.length, contests: entries.contests.length },
            )}
          </p>
        </div>
        <YoursFilter className="w-full 2cols:w-auto" />
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <label className="dp-lib-search flex h-[44px] w-full items-center rounded-xl 2cols:h-[38px] 2cols:w-[320px]">
          <Search
            className="ml-3.5 size-[18px] flex-none text-[var(--accent)]"
            aria-hidden="true"
          />
          <input
            type="text"
            role="searchbox"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={th('countries.filter')}
            aria-label={th('countries.filter')}
            className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[16px] font-semibold text-white outline-none placeholder:text-white/55 2cols:text-[14px]"
          />
        </label>
        <div
          role="tablist"
          aria-label={t('countries.view')}
          className="dp-sim-seg inline-flex flex-none gap-0.5 rounded-xl p-[3px]"
        >
          {(['cards', 'table'] as const).map((value) => {
            const Icon = value === 'cards' ? LayoutGrid : List;

            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={value === view}
                onClick={() => setView(value)}
                className={`${
                  value === view ? 'is-on' : 'text-white/70 hover:text-white'
                } inline-flex h-[32px] items-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
              >
                <Icon className="size-[15px]" aria-hidden />
                {t(`countries.${value}`)}
              </button>
            );
          })}
        </div>
        <Checkbox
          id="yours-only-eurovision"
          label={tLb('onlyEurovisionCountries')}
          checked={onlyEurovision}
          onChange={(event) => setOnlyEurovision(event.target.checked)}
        />
      </div>

      {!shown.length ? (
        <p className="py-8 text-[14px] font-semibold text-white/70">
          {needle
            ? th('countries.nothing', { query: query.trim() })
            : t('country.nothingHere', {
                name: tLb('onlyEurovisionCountries'),
                filter: t('all'),
              })}
        </p>
      ) : view === 'table' ? (
        <Table rows={shown} />
      ) : (
        <ul className="mt-4 grid gap-1.5 2cols:grid-cols-2 lg:grid-cols-4 lg:gap-2">
          {shown.map(({ row, entry }) => (
            <li key={row.code} className="min-w-0">
              <HistoryLink
                to={yoursPath({ page: 'country', code: row.code })}
                className="flex min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5 transition-colors hover:bg-white/[0.11] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                <EntryFlagImage
                  entry={entry}
                  className="h-[23px] w-[34px] flex-none rounded-[4px] object-cover"
                />
                <span className="min-w-0">
                  <b className="block truncate text-[14px] font-extrabold">
                    {entry.name}
                  </b>
                  <span className="block truncate text-[12px] font-semibold text-white/70">
                    {t('entryLine', {
                      contests: row.participations,
                      wins: row.wins,
                    })}
                  </span>
                </span>
              </HistoryLink>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
};

/** Phones: the rank and the name stay while the rest scrolls. */
const STICKY = 'sticky z-[2] bg-[var(--p-900)] lg:static lg:bg-transparent';

const Table: React.FC<{
  rows: {
    row: MyLeaderboardRow;
    entry: { code: string; name: string; flag?: string };
  }[];
}> = ({ rows }) => {
  const tLb = useTranslations('widgets.contests.leaderboard');
  const format = useYoursFormat();
  const [sort, setSort] = useState<{ key: SortKey; up: boolean }>({
    key: 'wins',
    up: false,
  });
  const sorted = useMemo(() => {
    const direction = sort.up ? 1 : -1;
    const { key } = sort;

    return [...rows].sort((a, b) => {
      if (key === 'name') {
        return direction * a.entry.name.localeCompare(b.entry.name);
      }
      const [x, y] = [valueOf(a.row, key), valueOf(b.row, key)];

      if (x === null || y === null) {
        return x === y ? 0 : x === null ? 1 : -1;
      }

      return (
        direction * (x - y) ||
        b.row.podiums - a.row.podiums ||
        b.row.top10 - a.row.top10
      );
    });
  }, [rows, sort]);
  const sortBy = (key: SortKey) =>
    setSort((now) =>
      now.key === key ? { key, up: !now.up } : { key, up: key === 'name' },
    );
  const show = (row: MyLeaderboardRow, key: Exclude<SortKey, 'name'>) => {
    const value = valueOf(row, key);

    if (value === null) return '–';
    if (key === 'winRate' || key === 'qualRate') return format.percent(value);
    if (key === 'avgGrandFinalPoints') return format.decimal(value);

    return format.whole(value);
  };
  const header = (key: SortKey, label: string, className: string) => (
    <th
      key={key}
      scope="col"
      aria-sort={
        sort.key === key ? (sort.up ? 'ascending' : 'descending') : 'none'
      }
      className={`h-[38px] whitespace-nowrap border-b border-white/15 text-[12px] font-bold ${
        sort.key === key ? 'text-white' : 'text-white/55'
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => sortBy(key)}
        className="relative rounded-md hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        {sort.key === key && (
          <ChevronDown
            className={`absolute top-0.5 size-3.5 text-[var(--accent)] ${
              key === 'name' ? 'left-full ml-1' : 'right-full mr-0.5'
            } ${sort.up ? 'rotate-180' : ''}`}
            aria-hidden
          />
        )}
        {label}
      </button>
    </th>
  );

  return (
    <div className="narrow-scrollbar -mx-4 mt-3 overflow-x-auto overscroll-x-contain 2cols:-mx-6 lg:mx-0">
      <table className="w-full border-separate border-spacing-0 text-[13.5px] tabular-nums">
        <thead>
          <tr>
            <th
              scope="col"
              aria-label={tLb('rank')}
              className={`${STICKY} left-0 w-[42px] min-w-[42px] border-b border-white/15`}
            />
            {header(
              'name',
              tLb('country'),
              `${STICKY} left-[42px] min-w-[154px] max-w-[154px] border-r border-white/15 pl-2.5 text-left lg:max-w-none lg:border-r-0`,
            )}
            {COLUMNS.map(([key, label]) =>
              header(key, tLb(label as never), 'pl-5 pr-2.5 text-right'),
            )}
          </tr>
        </thead>
        <tbody>
          {sorted.map(({ row, entry }, i) => {
            const to = yoursPath({ page: 'country', code: row.code });

            return (
              <tr
                key={row.code}
                onClick={() => pushHistoryPath(to)}
                className="group cursor-pointer"
              >
                <td
                  className={`${STICKY} left-0 h-[42px] border-b border-white/10 pr-1.5 text-right font-semibold text-white/55 lg:group-hover:bg-white/[0.06]`}
                >
                  {i + 1}
                </td>
                <th
                  scope="row"
                  className={`${STICKY} left-[42px] max-w-[154px] border-b border-r border-white/10 border-r-white/15 pl-2.5 text-left lg:max-w-none lg:border-r-0 lg:group-hover:bg-white/[0.06]`}
                >
                  <HistoryLink
                    to={to}
                    onClick={(event) => event.stopPropagation()}
                    className="flex min-w-0 items-center gap-2.5 rounded-md font-extrabold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <EntryFlagImage
                      entry={entry}
                      className="h-[15px] w-[22px] max-w-none flex-none rounded-[3px] object-cover"
                    />
                    <span className="truncate">{entry.name}</span>
                  </HistoryLink>
                </th>
                {COLUMNS.map(([key]) => (
                  <td
                    key={key}
                    className={`border-b border-white/10 pl-5 pr-2.5 text-right group-hover:bg-white/[0.06] ${
                      sort.key === key
                        ? 'font-extrabold text-white'
                        : 'font-semibold text-white/70'
                    }`}
                  >
                    {show(row, key)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default YoursCountries;
