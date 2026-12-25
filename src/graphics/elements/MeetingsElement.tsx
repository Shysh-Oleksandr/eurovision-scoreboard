'use client';
import React from 'react';

import { MeetingsElement as MeetingsElementModel } from '../model/design';

import { useRowLook } from './CountryRow';

/**
 * Two countries' last meetings on History's share image (docs/history.md
 * §12), drawn like their page's: bars growing out from the year, 12s in the
 * douze colour, a 0 outlined, "–" where a country gave nothing because it
 * wasn't voting or the other wasn't in the show.
 */

const MAX_ROW = 60;
const YEAR_WIDTH = 104;

const MeetingsElement: React.FC<{ el: MeetingsElementModel }> = ({ el }) => {
  const look = useRowLook();
  const width = el.w ?? 512;
  const height = el.h ?? 460;
  const row = Math.min(MAX_ROW, height / Math.max(1, el.rows.length));
  const bar = Math.round(row * 0.64);
  const half = (width - YEAR_WIDTH) / 2;
  const radius = look.rounded ? 6 : 2;

  const side = (points: number[] | null, at: 'left' | 'right') => {
    const outwards = points?.map((p, i) => ({ p, at: i })) ?? [];
    const drawn = at === 'left' ? [...outwards].reverse() : outwards;

    return (
      <div
        className={`flex flex-none items-center ${
          at === 'left' ? 'justify-end' : 'justify-start'
        }`}
        style={{ width: half, gap: 3 }}
      >
        {!points && <span className="font-semibold text-white/50">–</span>}
        {drawn.map(({ p, at: key }) => (
          <span
            key={key}
            className={`dp-scoreboard-font flex flex-none items-center font-extrabold tabular-nums ${
              p === 0
                ? 'justify-center text-white/70 shadow-[inset_0_0_0_1.5px_rgb(255_255_255/30%)]'
                : at === 'left'
                ? 'justify-start'
                : 'justify-end'
            } ${
              p === 12
                ? 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText'
                : p > 0
                ? 'bg-p-700 text-white'
                : ''
            }`}
            style={{
              width: p === 0 ? bar : Math.max(bar, (p / el.scale) * half),
              height: bar,
              padding: p === 0 ? 0 : '0 8px',
              borderRadius: radius,
              fontSize: bar * 0.52,
              lineHeight: 1,
            }}
          >
            {p}
          </span>
        ))}
      </div>
    );
  };

  return (
    <div style={{ width, height }}>
      {el.rows.map((meeting) => (
        <div
          key={`${meeting.year}-${meeting.stage}`}
          className="flex items-center border-b border-white/15"
          style={{ height: row }}
        >
          {side(meeting.left, 'left')}
          <div
            className="flex flex-none flex-col items-center"
            style={{ width: YEAR_WIDTH }}
          >
            <span
              className="font-extrabold tabular-nums text-white"
              style={{ fontSize: row * 0.37, lineHeight: 1.1 }}
            >
              {meeting.year}
            </span>
            <span
              className="whitespace-nowrap font-semibold text-white/75"
              style={{ fontSize: row * 0.265, lineHeight: 1.15 }}
            >
              {meeting.stage}
            </span>
          </div>
          {side(meeting.right, 'right')}
        </div>
      ))}
    </div>
  );
};

export default MeetingsElement;
