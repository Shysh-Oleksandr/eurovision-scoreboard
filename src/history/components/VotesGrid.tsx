'use client';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import HistoryLink from './HistoryLink';
import { HistoryRow, PlaceBadge } from './HistoryRow';

import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';

/** The place badge's column (the badge and its space). */
const BADGE = 36;
/** The board row's column (the row and its space). */
const ROW = 232;
/** Between the cells. */
const GAP = 3;
/** A cell narrower than this can't hold "12" legibly. */
const MIN_CELL = 22;

/** Whether a grid of `voters` columns fits `width` (no sideways scrolling). */
export const votersFit = (voters: number, width: number) =>
  voters > 0 && width >= BADGE + ROW + GAP * (voters + 1) + voters * MIN_CELL;

export type GridVoter = {
  code: string;
  name: string;
  /** Under the flag. */
  short: string;
  /** The flag, or what stands for it. */
  mark: React.ReactNode;
  /** The page it opens. */
  to?: string;
};

export type GridRow = {
  code: string;
  name: string;
  flag?: string;
  points: number;
  rank: number;
  to: string;
  selected: boolean;
};

/**
 * The classic scoreboard grid (.scratch/history/spec.md §6, mock state 4):
 * the theme's board rows as the first column and every voter's points in
 * its cell; the top mark in the douze colours, a country's own column
 * hatched. Hover lights a row and a column.
 */
const VotesGrid: React.FC<{
  /** Most points first. */
  rows: GridRow[];
  voters: GridVoter[];
  pointsFrom: (voter: string, entry: string) => number | undefined;
  /** An entry is open: another one takes its place. */
  replace: boolean;
  /** The page the entries open over. */
  over: string;
  /** The points drawn in the douze colours. */
  douze?: number;
}> = ({ rows, voters, pointsFrom, replace, over, douze = 12 }) => {
  const t = useTranslations('history');
  const look = useBoardRowLook();
  const [column, setColumn] = useState<string | null>(null);
  const template = {
    gridTemplateColumns: `${BADGE}px ${ROW}px repeat(${voters.length}, minmax(${MIN_CELL}px, 1fr))`,
  };

  return (
    <div
      className="mt-3.5"
      role="table"
      aria-label={t('grid.label')}
      onMouseLeave={() => setColumn(null)}
    >
      <div
        role="row"
        className="grid items-end gap-x-[3px] pb-1.5"
        style={template}
      >
        <span role="columnheader" />
        <span role="columnheader">
          <span className="sr-only">{t('edition.columns.country')}</span>
        </span>
        {voters.map((voter) => {
          const className = `flex flex-col items-center gap-1 rounded-md py-1 text-[10px] font-bold text-white/55 ${
            column === voter.code ? 'bg-white/[0.08] text-white' : ''
          }`;
          const content = (
            <>
              {voter.mark}
              <span aria-label={voter.name}>{voter.short}</span>
            </>
          );

          return voter.to ? (
            // The voter's own page.
            <span key={voter.code} role="columnheader">
              <HistoryLink
                to={voter.to}
                title={voter.name}
                className={`${className} transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
              >
                {content}
              </HistoryLink>
            </span>
          ) : (
            <span
              key={voter.code}
              role="columnheader"
              title={voter.name}
              className={className}
            >
              {content}
            </span>
          );
        })}
      </div>
      <div className="flex flex-col gap-[5px]">
        {rows.map((row, index) => (
          <div
            key={row.code}
            role="row"
            className="group grid items-center gap-x-[3px]"
            style={template}
          >
            <span role="cell">
              <PlaceBadge look={look}>{row.rank}</PlaceBadge>
            </span>
            <HistoryLink
              role="cell"
              to={row.to}
              replace={replace}
              over={over}
              className="mr-2 min-w-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              <HistoryRow
                code={row.code}
                name={row.name}
                flag={row.flag}
                cap={row.points}
                tone={index === 0 ? 'douze' : 'jury'}
                selected={row.selected}
                look={look}
              />
            </HistoryLink>
            {voters.map((voter) => {
              const given = pointsFrom(voter.code, row.code);
              const own = voter.code === row.code;

              return (
                <span
                  key={voter.code}
                  role="cell"
                  onMouseEnter={() => setColumn(voter.code)}
                  aria-label={
                    given
                      ? t('grid.cell', {
                          voter: voter.name,
                          points: given,
                        })
                      : undefined
                  }
                  className={`dp-scoreboard-font grid h-8 place-items-center rounded-md text-[12px] font-bold tabular-nums transition-colors md:h-9 ${
                    given === douze
                      ? 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText'
                      : own
                      ? 'bg-[repeating-linear-gradient(135deg,transparent_0_4px,rgb(255_255_255/10%)_4px_5px)]'
                      : column === voter.code
                      ? 'bg-white/[0.08] text-white'
                      : 'bg-white/[0.03] text-white/70 group-hover:bg-white/[0.07]'
                  }`}
                >
                  {given ?? ''}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

export default VotesGrid;
