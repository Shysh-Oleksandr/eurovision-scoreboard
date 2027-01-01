'use client';
import { LayoutGrid, List, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import HistoryLink from '../../components/HistoryLink';
import { pushHistoryPath } from '../../navigation';
import { foldText } from '../../search';
import { leaderboardRows } from '../stats';
import { useYours, useYoursPath, useYoursText } from '../yoursContext';
import { useYoursStore } from '../yoursStore';

import EntryFlagImage from './EntryFlagImage';
import YoursFilter from './YoursFilter';

import { Checkbox } from '@/components/common/Checkbox';
import CountryTable, {
  CountryTableColumn,
  CountryTableRow,
} from '@/components/leaderboard/CountryTable';
import { EUROVISION_COUNTRIES } from '@/data/countries/common-countries';
import { useNumberFormat } from '@/hooks/useNumberFormat';
import type { MyLeaderboardRow } from '@/types/publicLeaderboard';

const EUROVISION = new Set(EUROVISION_COUNTRIES.map((c) => c.code));

type ColumnKey =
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
const COLUMNS: [ColumnKey, string][] = [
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
const valueOf = (row: MyLeaderboardRow, key: ColumnKey): number | null =>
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
  const yoursPath = useYoursPath();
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

const Table: React.FC<{
  rows: CountryTableRow<MyLeaderboardRow>[];
}> = ({ rows }) => {
  const tLb = useTranslations('widgets.contests.leaderboard');
  const yoursPath = useYoursPath();
  const { percent, decimal, whole } = useNumberFormat();
  const columns = useMemo(
    () =>
      COLUMNS.map(
        ([key, label]): CountryTableColumn<MyLeaderboardRow> => ({
          key,
          label: tLb(label as never),
          value: (row) => valueOf(row, key),
          format:
            key === 'winRate' || key === 'qualRate'
              ? percent
              : key === 'avgGrandFinalPoints'
              ? decimal
              : whole,
        }),
      ),
    [tLb, percent, decimal, whole],
  );

  return (
    <div className="narrow-scrollbar -mx-4 mt-3 overflow-x-auto overscroll-x-contain 2cols:-mx-6 lg:mx-0">
      <CountryTable
        rows={rows}
        columns={columns}
        hrefOf={(code) => yoursPath({ page: 'country', code })}
        onOpen={(href) => pushHistoryPath(href)}
        background="var(--p-900)"
        pinned="phones"
      />
    </div>
  );
};

export default YoursCountries;
