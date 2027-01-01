'use client';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import EntryFlagImage from '@/history/yours/components/EntryFlagImage';
import type { BaseCountry } from '@/models';
import type { PublicLeaderboardRow } from '@/types/publicLeaderboard';

export type CountryTableColumn<Row> = {
  key: string;
  label: string;
  /** Null: it says nothing about the country, and goes last in any order. */
  value: (row: Row) => number | null;
  format: (value: number) => string;
};

export type CountryTableRow<Row> = { row: Row; entry: BaseCountry };

type Sort = { key: string; up: boolean };

const NAME = 'name';

/** Wins first, then who came close more often, then the name. */
const compareRows = (
  a: CountryTableRow<PublicLeaderboardRow>,
  b: CountryTableRow<PublicLeaderboardRow>,
) =>
  b.row.wins - a.row.wins ||
  b.row.podiums - a.row.podiums ||
  b.row.top10 - a.row.top10 ||
  a.entry.name.localeCompare(b.entry.name);

/**
 * Countries and their numbers over many contests, sorted by any column: the
 * Country leaderboard and the table of a fan's contests in History. The place
 * and the name stay in sight while the numbers scroll sideways. It brings no
 * scroll box: the caller's may scroll both ways (`stickyHeader`).
 */
function CountryTable<Row extends PublicLeaderboardRow>({
  rows,
  columns,
  hrefOf,
  onOpen,
  onSort,
  background,
  pinned = 'always',
  stickyHeader = false,
}: {
  rows: CountryTableRow<Row>[];
  columns: CountryTableColumn<Row>[];
  /** A country's page; null when it has none. */
  hrefOf: (code: string) => string | null;
  onOpen: (href: string) => void;
  /** The column it's now sorted by. */
  onSort?: (key: string) => void;
  /** What's behind it: pinned cells cover the numbers with it. */
  background: string;
  /** `phones`: from 1024px nothing scrolls sideways, so nothing is pinned. */
  pinned?: 'always' | 'phones';
  stickyHeader?: boolean;
}) {
  const t = useTranslations('widgets.contests.leaderboard');
  const [sort, setSort] = useState<Sort>({ key: 'wins', up: false });
  const sorted = useMemo(() => {
    const direction = sort.up ? 1 : -1;
    const column = columns.find(({ key }) => key === sort.key);

    return [...rows].sort((a, b) => {
      if (!column) return direction * a.entry.name.localeCompare(b.entry.name);
      const [x, y] = [column.value(a.row), column.value(b.row)];

      if (x === null || y === null) {
        return x === y ? compareRows(a, b) : x === null ? 1 : -1;
      }

      return direction * (x - y) || compareRows(a, b);
    });
  }, [rows, columns, sort]);

  const sortBy = (key: string) => {
    setSort((now) =>
      now.key === key ? { key, up: !now.up } : { key, up: key === NAME },
    );
    onSort?.(key);
  };

  const pin = `sticky z-[2] bg-[var(--table-bg)] ${
    pinned === 'phones' ? 'lg:static lg:bg-transparent' : ''
  }`;
  const top = stickyHeader ? 'sticky top-0 bg-[var(--table-bg)]' : '';
  // Over a pinned cell's own colour, so the numbers under it stay hidden.
  const LIT =
    'group-hover:bg-[image:linear-gradient(rgb(255_255_255/6%),rgb(255_255_255/6%))]';

  const header = (key: string, label: string, className: string) => (
    <th
      key={key}
      scope="col"
      aria-sort={
        sort.key === key ? (sort.up ? 'ascending' : 'descending') : 'none'
      }
      className={`h-[44px] whitespace-nowrap border-b border-white/15 text-[12.5px] font-bold ${
        sort.key === key ? 'text-white' : 'text-white/70'
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => sortBy(key)}
        className="relative h-full rounded-md hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        {sort.key === key && (
          <ChevronDown
            className={`absolute top-1/2 size-3.5 -translate-y-1/2 text-[var(--accent)] ${
              key === NAME ? 'left-full ml-1' : 'right-full mr-0.5'
            } ${sort.up ? 'rotate-180' : ''}`}
            aria-hidden
          />
        )}
        {label}
      </button>
    </th>
  );

  return (
    <table
      className="w-full border-separate border-spacing-0 text-[13.5px] tabular-nums"
      style={{ '--table-bg': background } as React.CSSProperties}
    >
      <thead>
        <tr>
          <th
            scope="col"
            aria-label={t('rank')}
            className={`${pin} ${top} left-0 !z-[3] w-[42px] min-w-[42px] border-b border-white/15`}
          />
          {header(
            NAME,
            t('country'),
            `${pin} ${top} left-[42px] !z-[3] min-w-[154px] max-w-[154px] border-r border-white/15 pl-2.5 text-left lg:max-w-none lg:border-r-0`,
          )}
          {columns.map(({ key, label }) =>
            header(key, label, `${top} z-[1] pl-5 pr-2.5 text-right`),
          )}
        </tr>
      </thead>
      <tbody>
        {sorted.map(({ row, entry }, i) => {
          const href = hrefOf(row.code);
          const lit = href ? LIT : '';
          const name = (
            <>
              <EntryFlagImage
                entry={entry}
                className="h-[15px] w-[22px] max-w-none flex-none rounded-[3px] object-cover"
              />
              <span className="truncate" title={entry.name}>
                {entry.name}
              </span>
            </>
          );

          return (
            <tr
              key={row.code}
              onClick={href ? () => onOpen(href) : undefined}
              className={`group ${href ? 'cursor-pointer' : ''}`}
            >
              <td
                className={`${pin} ${lit} left-0 h-[42px] border-b border-white/10 pr-1.5 text-right font-semibold text-white/55`}
              >
                {/* By name, a number would only say where the alphabet is. */}
                {sort.key === NAME ? '' : i + 1}
              </td>
              <th
                scope="row"
                className={`${pin} ${lit} left-[42px] max-w-[154px] border-b border-r border-white/10 border-r-white/15 pl-2.5 text-left font-extrabold lg:max-w-none lg:border-r-0`}
              >
                {href ? (
                  <a
                    href={href}
                    onClick={(event) => {
                      event.stopPropagation();
                      // A modifier key opens it in a new tab, as any link.
                      if (
                        event.metaKey ||
                        event.ctrlKey ||
                        event.shiftKey ||
                        event.altKey
                      ) {
                        return;
                      }
                      event.preventDefault();
                      onOpen(href);
                    }}
                    className="flex h-[42px] min-w-0 items-center gap-2.5 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                  >
                    {name}
                  </a>
                ) : (
                  <span className="flex min-w-0 items-center gap-2.5">
                    {name}
                  </span>
                )}
              </th>
              {columns.map(({ key, value, format }) => {
                const number = value(row);

                return (
                  <td
                    key={key}
                    className={`${lit} border-b border-white/10 pl-5 pr-2.5 text-right ${
                      sort.key === key
                        ? 'font-extrabold text-white'
                        : 'font-semibold text-white/70'
                    }`}
                  >
                    {number === null ? '–' : format(number)}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default CountryTable;
