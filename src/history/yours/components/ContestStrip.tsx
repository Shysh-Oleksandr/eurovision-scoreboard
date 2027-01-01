'use client';
import { useTranslations } from 'next-intl';
import React, { useMemo, useRef, useState } from 'react';

import HistoryLink from '../../components/HistoryLink';
import { useElementWidth } from '../../components/useElementWidth';
import type { StripKind } from '../../stats/country';
import { CELL_LOOK, LEGEND } from '../../stripLook';
import { byDecade, contestTitle } from '../contests';
import type { Participation } from '../stats';
import { useYours, useYoursPath, useYoursText } from '../yoursContext';

import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import type { MyContestResult } from '@/types/myResults';

/** One contest's cell. */
export type ContestCell = {
  contest: MyContestResult;
  kind: StripKind;
  place?: number;
  participation?: Participation;
};

export const kindOf = (participation: Participation | undefined): StripKind => {
  if (!participation) return 'absent';
  const place = participation.gfRank;

  if (place === undefined) return 'nq';
  if (participation.winnerCode && place === 1) return 'won';
  if (place <= 5) return 'top5';
  if (place <= 10) return 'top10';

  return 'final';
};

/** Every contest in the filter as a cell, oldest first. */
export const useStripCells = (
  participations: readonly Participation[],
): ContestCell[] => {
  const { entries } = useYours();

  return useMemo(() => {
    const byContest = new Map(participations.map((p) => [p.contestId, p]));

    return [...entries.contests].reverse().map((contest) => {
      const participation = byContest.get(contest.id);

      return {
        contest,
        participation,
        kind: kindOf(participation),
        place: participation?.gfRank,
      };
    });
  }, [entries.contests, participations]);
};

/** "19th in the final, 104 points", "11th of 18 in Semi-final 2, didn’t qualify". */
export const useResultText = () => {
  const t = useYoursText();
  const th = useTranslations('history');

  return (participation: Participation | undefined): string => {
    if (!participation) return t('country.absent');
    const { gfRank, gfPoints, semi } = participation;

    if (gfRank !== undefined) {
      return th('country.strip.resultPoints', {
        place: th('country.place', { place: gfRank }),
        points: gfPoints ?? 0,
      });
    }

    return semi
      ? t('country.outOf', {
          place: th('country.place', { place: semi.rank }),
          count: semi.size,
          stage: semi.stageName,
        })
      : t('country.out');
  };
};

/** One line while each cell has room for a place and its year. */
const MIN_CELL = 24;
const GAP = 3;

/**
 * An entry's results at a glance (docs/history.md §13): the year strip's
 * cells, one per contest instead of one per year. One line with the years
 * under it while there's room, else a wrapping row per decade.
 */
const ContestStrip: React.FC<{ code: string; cells: ContestCell[] }> = ({
  code,
  cells,
}) => {
  const yoursPath = useYoursPath();
  const t = useYoursText();
  const th = useTranslations('history');
  const look = useBoardRowLook();
  const resultText = useResultText();
  const ref = useRef<HTMLDivElement>(null);
  const width = useElementWidth(ref);
  const [shown, setShown] = useState<ContestCell | null>(null);
  const oneLine = width >= 540 && width >= cells.length * (MIN_CELL + GAP);
  const radius = look.rounded ? 'rounded-[5px]' : 'rounded-[2px]';
  const readout = (cell: ContestCell) =>
    t('country.readout', {
      contest: contestTitle(cell.contest),
      result: resultText(cell.participation),
    });

  const cellOf = (cell: ContestCell, line: boolean) => {
    const className = `${
      line
        ? `${cell.kind === 'won' ? 'h-14' : 'h-[42px]'} max-w-[40px] flex-1`
        : 'h-7 w-full'
    } ${radius} ${
      CELL_LOOK[cell.kind]
    } dp-scoreboard-font relative grid min-w-0 place-items-center text-[10.5px] font-extrabold tabular-nums tracking-[-0.02em]`;

    return cell.participation ? (
      <HistoryLink
        key={cell.contest.id}
        to={yoursPath({ page: 'contest', id: cell.contest.id, entry: code })}
        aria-label={readout(cell)}
        onMouseEnter={() => setShown(cell)}
        onMouseLeave={() => setShown(null)}
        onFocus={() => setShown(cell)}
        onBlur={() => setShown(null)}
        className={`${className} transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent`}
      >
        {cell.kind === 'nq' ? (
          <span className="h-[2px] w-2 rounded-[1px] bg-current opacity-70" />
        ) : (
          cell.place
        )}
      </HistoryLink>
    ) : (
      <span
        key={cell.contest.id}
        className={className}
        title={readout(cell)}
        aria-hidden
      />
    );
  };

  const decades = useMemo(() => {
    const byId = new Map(cells.map((cell) => [cell.contest.id, cell]));

    return byDecade(cells.map((cell) => cell.contest)).map(
      ([decade, contests]) =>
        [
          decade,
          contests.map((contest) => byId.get(contest.id) as ContestCell),
        ] as const,
    );
  }, [cells]);

  return (
    <section className="mt-6" aria-label={t('country.strip')}>
      <div ref={ref}>
        {width === 0 ? (
          <div className="h-[72px]" />
        ) : oneLine ? (
          <>
            <div className="flex h-14 items-end gap-[3px]">
              {cells.map((cell) => cellOf(cell, true))}
            </div>
            <div className="mt-1.5 flex gap-[3px]" aria-hidden>
              {cells.map(({ contest }, i) => (
                <span
                  key={contest.id}
                  className="min-w-0 max-w-[40px] flex-1 overflow-visible whitespace-nowrap text-[11px] font-bold tabular-nums tracking-[-0.03em] text-white/55"
                >
                  {contest.year !== undefined &&
                  contest.year !== cells[i - 1]?.contest.year
                    ? contest.year
                    : ''}
                </span>
              ))}
            </div>
          </>
        ) : (
          // One column for every label: "Δεκ. 2010" is wider than "2010s".
          <div className="grid grid-cols-[minmax(48px,auto)_minmax(0,1fr)] items-start gap-x-[3px] gap-y-2">
            {decades.map(([decade, list]) => (
              <React.Fragment key={decade ?? 'none'}>
                <span
                  className="whitespace-nowrap pr-1.5 text-[11.5px] font-bold leading-7 text-white/55"
                  aria-hidden
                >
                  {decade === null
                    ? '–'
                    : th('country.strip.decade', { decade: String(decade) })}
                </span>
                <div className="grid grid-cols-10 gap-[3px] 2cols:grid-cols-[repeat(auto-fill,30px)]">
                  {list.map((cell) => cellOf(cell, false))}
                </div>
              </React.Fragment>
            ))}
          </div>
        )}
      </div>
      <p
        className="mt-2 min-h-[19px] truncate text-[12.5px] font-semibold text-white/80"
        aria-hidden
      >
        {shown ? readout(shown) : ''}
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] font-semibold text-white/70">
        {LEGEND.filter((kind) => cells.some((cell) => cell.kind === kind)).map(
          (kind) => (
            <li key={kind} className="inline-flex items-center gap-[7px]">
              <span
                className={`grid h-3.5 w-3.5 flex-none place-items-center ${
                  look.rounded ? 'rounded-[4px]' : 'rounded-[2px]'
                } ${CELL_LOOK[kind]}`}
              >
                {kind === 'nq' && (
                  <span className="h-[1.5px] w-1.5 rounded-[1px] bg-current opacity-70" />
                )}
              </span>
              {th(`country.strip.${kind}`)}
            </li>
          ),
        )}
      </ul>
    </section>
  );
};

export default ContestStrip;
