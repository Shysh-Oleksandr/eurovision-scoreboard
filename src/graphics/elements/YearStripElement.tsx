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

const YearStripElement: React.FC<{ el: YearStripElementModel }> = ({ el }) => {
  const look = useRowLook();
  const width = el.w ?? 1000;
  const height = el.h ?? 380;
  const { cells } = el;

  if (el.layout === 'line') {
    const radius = look.rounded ? 4 : 2;
    const bars = height - LEGEND_SPACE - 28;
    const anyWin = cells.some((cell) => cell.kind === 'won');
    const cellWidth = (width - GAP * (cells.length - 1)) / cells.length;
    const yearFont = Math.min(cellWidth - 1, 16);

    return (
      <div style={{ width, height }}>
        <div className="flex items-end" style={{ gap: GAP, height: bars }}>
          {cells.map((cell) => {
            const won = cell.kind === 'won';

            return (
              <span
                key={cell.year}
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
                    {cell.year}
                  </span>
                )}
                {cell.kind === 'nq' && <Dash size={cellWidth * 0.55} />}
              </span>
            );
          })}
        </div>
        <div className="relative" style={{ height: 28 }}>
          {cells.map((cell, i) =>
            i === 0 || (cell.year % 10 === 0 && i > 2) ? (
              <span
                key={cell.year}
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
