'use client';
import React from 'react';

import { YearStripElement as YearStripElementModel } from '../model/design';

import { useRowLook } from './CountryRow';

import { CELL_LOOK } from '@/history/stripLook';

/**
 * A country's year strip on History's share image (docs/history.md §12), in
 * the page's own cell colours. `line`: wins stand taller, their year written
 * down the bar (places don't fit there). `decades`: a row per decade with
 * the place in each cell. Sized from the element's box alone, so an export
 * is the same everywhere.
 */

const GAP = 3;
/** The other years' share of a win's height. */
const LINE_REST = 0.57;
const LEGEND_FONT = 15;
const LEGEND_SPACE = 44;
const MAX_ROW = { square: 92, tall: 136 };

type Cell = YearStripElementModel['cells'][number];

const Dash: React.FC<{ size: number }> = ({ size }) => (
  <span
    className="block rounded-[1px] bg-current opacity-70"
    style={{ width: size, height: Math.max(2, size * 0.22) }}
  />
);

const Legend: React.FC<{
  el: YearStripElementModel;
  radius: number;
}> = ({ el, radius }) => (
  <div
    className="flex flex-wrap font-semibold text-white/85"
    style={{ gap: '6px 20px', fontSize: LEGEND_FONT, lineHeight: 1.2 }}
  >
    {el.legend.map(({ kind, label }) => (
      <span key={kind} className="flex items-center" style={{ gap: 8 }}>
        <span
          className={`grid flex-none place-items-center ${CELL_LOOK[kind]}`}
          style={{ width: 16, height: 16, borderRadius: Math.min(radius, 4) }}
        >
          {kind === 'nq' && <Dash size={7} />}
        </span>
        {label}
      </span>
    ))}
  </div>
);

/** More contests than this are too thin on one line for their colours to read. */
const MAX_LINE_CONTESTS = 80;
/** The decades' column at least; longer labels ("Δεκ. 2010") widen it. */
const CONTEST_LABEL = 72;
const CONTEST_GAP = 4;
const MAX_CONTEST_CELL = 84;

/** The number of cells a row holds that lets every row fit, cells as large as they get. */
const fitContests = (
  counts: number[],
  /** For the cells, without the labels. */
  width: number,
  height: number,
) => {
  let best = { perRow: 10, size: 0 };

  for (let perRow = 6; perRow <= 90; perRow += 1) {
    const lines = counts.reduce((sum, n) => sum + Math.ceil(n / perRow), 0);
    const size = Math.min(
      MAX_CONTEST_CELL,
      width / perRow - CONTEST_GAP,
      // A little air between the decades.
      (height - counts.length * 6) / lines - CONTEST_GAP,
    );

    if (size > best.size) best = { perRow, size };
  }

  return best;
};

/** A fan's contests, a wrapping row per decade (docs/history.md §13). */
const ContestRows: React.FC<{
  el: YearStripElementModel;
  rows: NonNullable<YearStripElementModel['rows']>;
  width: number;
  height: number;
  rounded: boolean;
}> = ({ el, rows, width, height, rounded }) => {
  const label = Math.max(
    CONTEST_LABEL,
    ...rows.map((row) => row.label.length * 10 + 12),
  );
  const { perRow, size } = fitContests(
    rows.map((row) => row.count),
    width - label,
    height - LEGEND_SPACE,
  );
  const radius = rounded ? Math.min(7, size * 0.2) : Math.min(3, size * 0.1);
  let from = 0;

  return (
    <div style={{ width, height }}>
      {rows.map((row) => {
        const cells = el.cells.slice(from, from + row.count);

        from += row.count;

        return (
          <div key={row.label} className="flex" style={{ marginBottom: 6 }}>
            <span
              className="flex-none font-bold text-white/75"
              style={{
                width: label,
                fontSize: 17,
                lineHeight: `${Math.max(size, 20)}px`,
              }}
            >
              {row.label}
            </span>
            <div
              className="flex flex-wrap"
              style={{ gap: CONTEST_GAP, width: perRow * (size + CONTEST_GAP) }}
            >
              {cells.map((cell, i) => (
                <span
                  // eslint-disable-next-line react/no-array-index-key -- contests can share a year; the list never changes
                  key={i}
                  className={`dp-scoreboard-font flex flex-none items-center justify-center font-extrabold tabular-nums ${
                    CELL_LOOK[cell.kind]
                  }`}
                  style={{
                    width: size,
                    height: size,
                    borderRadius: radius,
                    fontSize: size * 0.42,
                    lineHeight: 1,
                  }}
                >
                  {cell.kind === 'nq' ? (
                    <Dash size={size * 0.3} />
                  ) : size >= 16 ? (
                    cell.place ?? ''
                  ) : (
                    ''
                  )}
                </span>
              ))}
            </div>
          </div>
        );
      })}
      <div className="flex items-end" style={{ height: LEGEND_SPACE - 10 }}>
        <Legend el={el} radius={radius} />
      </div>
    </div>
  );
};

const YearStripElement: React.FC<{ el: YearStripElementModel }> = ({ el }) => {
  const look = useRowLook();
  const width = el.w ?? 1000;
  const height = el.h ?? 380;
  const { cells } = el;

  if (
    el.rows &&
    (el.layout === 'decades' || cells.length > MAX_LINE_CONTESTS)
  ) {
    return (
      <ContestRows
        el={el}
        rows={el.rows}
        width={width}
        height={height}
        rounded={look.rounded}
      />
    );
  }

  if (el.layout === 'line') {
    const radius = look.rounded ? 4 : 2;
    const bars = height - LEGEND_SPACE - 28;
    const anyWin = cells.some((cell) => cell.kind === 'won');
    const cellWidth = (width - GAP * (cells.length - 1)) / cells.length;
    const yearFont = Math.min(cellWidth - 1, 16);
    // The first year and each decade's; contests: where a decade starts.
    const decadeOf = (i: number) => Math.floor((cells[i]?.year ?? 0) / 10);
    const labelled = (i: number) =>
      el.rows
        ? cells[i].year > 0 &&
          (i === 0 ||
            (decadeOf(i) !== decadeOf(i - 1) && i * (cellWidth + GAP) > 60))
        : i === 0 || (cells[i].year % 10 === 0 && i > 2);

    return (
      <div style={{ width, height }}>
        <div className="flex items-end" style={{ gap: GAP, height: bars }}>
          {cells.map((cell, i) => {
            const won = cell.kind === 'won';

            return (
              <span
                // eslint-disable-next-line react/no-array-index-key -- as above
                key={i}
                className={`dp-scoreboard-font flex justify-center font-extrabold ${
                  CELL_LOOK[cell.kind]
                } ${won ? 'items-start' : 'items-center'}`}
                style={{
                  width: cellWidth,
                  height: won || !anyWin ? bars : bars * LINE_REST,
                  borderRadius: radius,
                }}
              >
                {won && (
                  <span
                    style={{
                      writingMode: 'vertical-rl',
                      fontSize: yearFont,
                      lineHeight: 1,
                      letterSpacing: '0.03em',
                      marginTop: 10,
                    }}
                  >
                    {cell.year || ''}
                  </span>
                )}
                {cell.kind === 'nq' && (
                  <Dash size={Math.min(14, cellWidth * 0.55)} />
                )}
              </span>
            );
          })}
        </div>
        <div className="relative" style={{ height: 28 }}>
          {cells.map((cell, i) =>
            labelled(i) ? (
              <span
                // eslint-disable-next-line react/no-array-index-key -- as above
                key={i}
                className="absolute font-bold text-white/75"
                style={{
                  left: i * (cellWidth + GAP),
                  top: 9,
                  fontSize: LEGEND_FONT,
                  lineHeight: 1.2,
                }}
              >
                {cell.year}
              </span>
            ) : null,
          )}
        </div>
        <div className="flex items-end" style={{ height: LEGEND_SPACE }}>
          <Legend el={el} radius={radius} />
        </div>
      </div>
    );
  }

  const first = Math.floor(cells[0].year / 10) * 10;
  const last = cells[cells.length - 1].year;
  const decades = Array.from(
    { length: Math.floor((last - first) / 10) + 1 },
    (_, i) => first + i * 10,
  );
  const byYear = new Map(cells.map((cell) => [cell.year, cell]));
  const labelWidth = 80;
  const gap = 5;
  const row = Math.min(
    height > width ? MAX_ROW.tall : MAX_ROW.square,
    (height - LEGEND_SPACE) / decades.length,
  );
  const cellWidth = (width - labelWidth - gap * 9) / 10;
  const radius = look.rounded ? 7 : 3;
  const text = (cell: Cell) =>
    cell.kind === 'dq'
      ? el.dqLabel
      : cell.kind === 'nq' || cell.kind === 'cancelled'
      ? ''
      : cell.place ?? '';

  return (
    <div style={{ width, height }}>
      {decades.map((decade, i) => (
        <div key={decade} className="flex items-center" style={{ height: row }}>
          <span
            className="flex-none font-bold text-white/75"
            style={{ width: labelWidth, fontSize: 18, lineHeight: 1.2 }}
          >
            {el.decadeLabels[i] ?? decade}
          </span>
          {Array.from({ length: 10 }, (_, year) => {
            const cell = byYear.get(decade + year);
            const won = cell?.kind === 'won';

            return (
              <span
                key={year}
                className={`dp-scoreboard-font flex flex-none items-center justify-center font-extrabold tabular-nums ${
                  cell ? CELL_LOOK[cell.kind] : ''
                }`}
                style={{
                  width: cellWidth,
                  height: row * (won ? 0.93 : 0.75),
                  marginRight: year < 9 ? gap : 0,
                  borderRadius: radius,
                  fontSize:
                    Math.min(cellWidth * 0.42, row * 0.32) * (won ? 1.2 : 1),
                  lineHeight: 1,
                }}
              >
                {cell && text(cell)}
                {cell?.kind === 'nq' && <Dash size={14} />}
              </span>
            );
          })}
        </div>
      ))}
      <div className="flex items-end" style={{ height: LEGEND_SPACE - 10 }}>
        <Legend el={el} radius={radius} />
      </div>
    </div>
  );
};

export default YearStripElement;
