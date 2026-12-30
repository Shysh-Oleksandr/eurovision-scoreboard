'use client';
import React from 'react';

import { RecordListElement as RecordListElementModel } from '../model/design';

import { RowLook, ThemeFlag, useRowLook } from './CountryRow';

import { BoardCap } from '@/components/setup/hub/lineup/CountryTile';
import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import {
  getFlagPathForImageGeneration,
  handleFlagError,
} from '@/helpers/getFlagPath';

/**
 * One of History's records on its share image (docs/history.md §12): the
 * theme's board rows (its flag, name and points box, scaled whole) with the
 * record in the box and the years or the song under each, in one or two
 * columns; or a grid of flags with the year and the country (nul points).
 */

/** The board row is laid out at this height, then scaled to the list's. */
const NATURAL = 36;
const MAX_PITCH = 74;
const COLUMN_GAP = 40;
const RANK_WIDTH = 42;

type Row = RecordListElementModel['rows'][number];

const BoardRow: React.FC<{
  row: Row;
  width: number;
  height: number;
  look: RowLook;
}> = ({ row, width, height, look }) => {
  const boardLook = useBoardRowLook();
  const scale = height / NATURAL;

  return (
    <div style={{ width, height }}>
      <div
        className={`dp-scoreboard-font flex items-center overflow-hidden bg-countryItem-juryBg text-countryItem-juryCountryText ${
          look.rounded ? 'rounded-full' : 'rounded-[3px]'
        }`}
        style={{
          width: width / scale,
          height: NATURAL,
          gap: 8,
          transform: `scale(${scale})`,
          transformOrigin: '0 0',
          ...boardLook.rowStyle,
        }}
      >
        <ThemeFlag country={row} rh={NATURAL} look={look} />
        <span
          className={`min-w-0 flex-1 truncate font-bold ${
            look.uppercase ? 'uppercase' : ''
          } ${look.flagShape === 'none' ? 'pl-3' : ''}`}
          style={{ fontSize: 14, lineHeight: 1.2 }}
        >
          {row.name}
        </span>
        <BoardCap look={boardLook} tone={row.tone} widthClassName="w-[58px]">
          <span className="text-[15px] font-bold tabular-nums">
            {row.value}
          </span>
        </BoardCap>
      </div>
    </div>
  );
};

const RecordListElement: React.FC<{ el: RecordListElementModel }> = ({
  el,
}) => {
  const look = useRowLook();
  const width = el.w ?? 1000;
  const height = el.h ?? 400;
  const { rows, columns } = el;
  const lines = Math.ceil(rows.length / columns);

  if (el.layout === 'grid') {
    const gap = 13;
    const cell = (width - gap * (columns - 1)) / columns;
    const pitch = Math.min(height / lines, cell * 0.72 + 50);
    const text = 36;

    return (
      <div
        className="flex flex-wrap content-start"
        style={{ width, height, columnGap: gap }}
      >
        {rows.map((row) => (
          <div
            key={`${row.code}-${row.line}`}
            style={{ width: cell, height: pitch }}
          >
            <img
              src={getFlagPathForImageGeneration(
                row.flag ? row : row.code,
                'big-rectangle',
              )}
              onError={(e) =>
                handleFlagError(e.currentTarget, row.code, 'big-rectangle')
              }
              alt=""
              draggable={false}
              className="block object-cover"
              style={{
                width: cell,
                height: pitch - text - 14,
                borderRadius: 6,
              }}
            />
            <div
              className="font-bold tabular-nums text-white"
              style={{ fontSize: 15, lineHeight: 1.2, marginTop: 5 }}
            >
              {row.line}
            </div>
            <div
              className="whitespace-nowrap font-semibold text-white/85"
              style={{
                // The longest names shrink instead of touching the next cell.
                fontSize: Math.min(12.5, (cell * 1.75) / row.name.length),
                lineHeight: 1.2,
              }}
            >
              {row.name}
            </div>
          </div>
        ))}
      </div>
    );
  }

  const ranked = rows.some((row) => row.rank !== undefined);
  const lead = ranked ? RANK_WIDTH : 0;
  const column = (width - COLUMN_GAP * (columns - 1)) / columns;
  const pitch = Math.min(MAX_PITCH, height / lines);
  const rowHeight = pitch * 0.56;
  // The longest line sets the size, down to 12.5 px; past that it's cut (songs).
  const longest = Math.max(...rows.map((row) => row.line.length));
  const lineFont = Math.max(
    12.5,
    Math.min(
      17,
      pitch * 0.26,
      (column - lead - rowHeight * 0.45) / (longest * 0.56),
    ),
  );

  return (
    <div className="flex" style={{ width, height, columnGap: COLUMN_GAP }}>
      {Array.from({ length: columns }, (_, c) => (
        <div key={c} className="flex-none" style={{ width: column }}>
          {rows.slice(c * lines, (c + 1) * lines).map((row) => (
            <div
              key={`${row.code}-${row.line}`}
              className="flex"
              style={{ height: pitch }}
            >
              {ranked && (
                <span
                  className="flex-none text-right font-extrabold tabular-nums text-white/75"
                  style={{
                    width: lead - 12,
                    marginRight: 12,
                    fontSize: Math.min(20, rowHeight * 0.55),
                    lineHeight: `${rowHeight}px`,
                  }}
                >
                  {row.rank}
                </span>
              )}
              <div style={{ width: column - lead }}>
                <BoardRow
                  row={row}
                  width={column - lead}
                  height={rowHeight}
                  look={look}
                />
                <div
                  className="truncate font-semibold text-white/85"
                  style={{
                    fontSize: lineFont,
                    lineHeight: 1.25,
                    marginTop: pitch * 0.05,
                    paddingLeft: rowHeight * 0.45,
                  }}
                >
                  {row.line}
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};

export default RecordListElement;
