'use client';
import { Globe } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import {
  BallotChannel,
  EditionFile,
  EditionRound,
  entrySegmentOf,
} from '../editionsData';
import { countryNameIn } from '../names';
import { historyPath } from '../route';

import HistoryLink from './HistoryLink';
import { HistoryRow, PlaceBadge } from './HistoryRow';

import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { getFlagPath } from '@/helpers/getFlagPath';

/** The ballots the grid can show, in the switch's order. */
export const GRID_CHANNELS: BallotChannel[] = ['jury', 'televote', 'total'];

/** The place badge's column (the badge and its space). */
const BADGE = 36;
/** The board row's column (the row and its space). */
const ROW = 232;
/** Between the cells. */
const GAP = 3;
/** A cell narrower than this can't hold "12" legibly. */
const MIN_CELL = 22;

const votersOf = (round: EditionRound, channel: BallotChannel) =>
  Object.keys(round.ballots[channel] ?? {});

/** Whether the whole grid fits `width` (no sideways scrolling). */
export const gridFits = (round: EditionRound, width: number) => {
  const voters = Math.max(
    0,
    ...GRID_CHANNELS.map((channel) => votersOf(round, channel).length),
  );

  return (
    voters > 0 && width >= BADGE + ROW + GAP * (voters + 1) + voters * MIN_CELL
  );
};

/**
 * The classic scoreboard grid (.scratch/history/spec.md §6, mock state 4):
 * the theme's board rows as the first column, ordered by the channel's
 * points, and every voter's points in its cell; 12s in the douze colours, a
 * country's own column hatched. Hover lights a row and a column.
 */
const EditionGrid: React.FC<{
  edition: EditionFile;
  round: EditionRound;
  channel: BallotChannel;
  entry?: string;
  editionPath: string;
}> = ({ edition, round, channel, entry, editionPath }) => {
  const t = useTranslations('history');
  const look = useBoardRowLook();
  const [column, setColumn] = useState<string | null>(null);
  const { year } = edition;
  const ballots = round.ballots[channel] ?? {};
  const voters = useMemo(
    () =>
      votersOf(round, channel).sort((a, b) =>
        countryNameIn(a, year).localeCompare(countryNameIn(b, year)),
      ),
    [round, channel, year],
  );
  const entryById = useMemo(
    () => new Map(edition.entries.map((e) => [e.id, e])),
    [edition],
  );
  const rows = useMemo(() => {
    const pointsOf = (id: string) => {
      const result = round.results.find((r) => r.id === id);

      return channel === 'total' ? result?.points ?? 0 : result?.[channel] ?? 0;
    };
    const sorted = [...round.results]
      .map((result) => ({ result, points: pointsOf(result.id) }))
      .sort(
        (a, b) =>
          b.points - a.points ||
          (a.result.place ?? 99) - (b.result.place ?? 99),
      );

    // Ranks by the channel's points; equal points share one.
    return sorted.map((row, i) => ({
      ...row,
      rank:
        i > 0 && sorted[i - 1].points === row.points
          ? sorted.findIndex((r) => r.points === row.points) + 1
          : i + 1,
    }));
  }, [round, channel]);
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
          const look = `flex flex-col items-center gap-1 rounded-md py-1 text-[10px] font-bold text-white/55 ${
            column === voter ? 'bg-white/[0.08] text-white' : ''
          }`;

          return voter === 'WW' ? (
            <span
              key={voter}
              role="columnheader"
              title={countryNameIn(voter, year)}
              className={look}
            >
              <Globe className="size-3.5" aria-hidden />
              <span aria-label={countryNameIn(voter, year)}>{voter}</span>
            </span>
          ) : (
            // The voter's own page.
            <span key={voter} role="columnheader">
              <HistoryLink
                to={historyPath({ kind: 'country', code: voter })}
                title={countryNameIn(voter, year)}
                className={`${look} transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
              >
                <img
                  src={getFlagPath(voter)}
                  alt=""
                  className="h-3.5 w-5 rounded-[2px] object-cover"
                />
                <span aria-label={countryNameIn(voter, year)}>{voter}</span>
              </HistoryLink>
            </span>
          );
        })}
      </div>
      <div className="flex flex-col gap-[5px]">
        {rows.map(({ result, points, rank }, index) => {
          const item = entryById.get(result.id);

          if (!item) return null;
          const segment = entrySegmentOf(result.id);

          return (
            <div
              key={result.id}
              role="row"
              className="group grid items-center gap-x-[3px]"
              style={template}
            >
              <span role="cell">
                <PlaceBadge look={look}>{rank}</PlaceBadge>
              </span>
              <HistoryLink
                role="cell"
                to={historyPath({
                  kind: 'edition',
                  series: edition.series,
                  year,
                  entry: segment,
                })}
                replace={!!entry}
                over={editionPath}
                className="mr-2 min-w-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                <HistoryRow
                  code={item.code}
                  name={countryNameIn(item.code, year)}
                  cap={points}
                  tone={index === 0 ? 'douze' : 'jury'}
                  selected={entry === segment}
                  look={look}
                />
              </HistoryLink>
              {voters.map((voter) => {
                const given = ballots[voter]?.[item.code];
                const own = voter === item.code;

                return (
                  <span
                    key={voter}
                    role="cell"
                    onMouseEnter={() => setColumn(voter)}
                    aria-label={
                      given
                        ? t('grid.cell', {
                            voter: countryNameIn(voter, year),
                            points: given,
                          })
                        : undefined
                    }
                    className={`dp-scoreboard-font grid h-8 place-items-center rounded-md text-[12px] font-bold tabular-nums transition-colors md:h-9 ${
                      given === 12
                        ? 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText'
                        : own
                        ? 'bg-[repeating-linear-gradient(135deg,transparent_0_4px,rgb(255_255_255/10%)_4px_5px)]'
                        : column === voter
                        ? 'bg-white/[0.08] text-white'
                        : 'bg-white/[0.03] text-white/70 group-hover:bg-white/[0.07]'
                    }`}
                  >
                    {given ?? ''}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default EditionGrid;
