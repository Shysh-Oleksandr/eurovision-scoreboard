import React from 'react';

import EntrySongText from '@/components/common/EntrySongText';
import { BoardCap, BoardFlag } from '@/components/setup/hub/lineup/CountryTile';
import type { BoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import type { EntrySong } from '@/data/countries/entrySongs';
import type { BaseCountry } from '@/models';

interface BoardRowProps {
  country: BaseCountry;
  look: BoardRowLook;
  /** Its place in the running order, in the board's place badge. */
  place?: number;
  /** Shown after the name from the `2cols` width. */
  song?: EntrySong;
}

/** A country as the theme's board row, to look at only. */
const BoardRow: React.FC<BoardRowProps> = ({ country, look, place, song }) => (
  <li className="flex min-w-0 items-center gap-[7px]">
    {place !== undefined && (
      <span
        className={`dp-scoreboard-font grid size-[28px] flex-none place-items-center bg-countryItem-juryPlaceContainerBg text-[12.5px] font-bold tabular-nums text-countryItem-juryPlaceText ${
          look.rounded ? 'rounded-full' : 'rounded-sm'
        }`}
        style={look.placeStyle}
      >
        {String(place).padStart(2, '0')}
      </span>
    )}
    <span
      className={`dp-scoreboard-font flex h-[28px] min-w-0 flex-1 items-center gap-[6px] overflow-hidden bg-countryItem-juryBg text-countryItem-juryCountryText 2cols:h-[31px] ${
        look.rounded ? 'rounded-full' : 'rounded-[3px]'
      }`}
      style={look.rowStyle}
    >
      <BoardFlag country={country} look={look} eager />
      <span
        className={`min-w-0 flex-1 truncate font-bold ${
          look.uppercase ? 'text-[12.5px] uppercase' : 'text-[13px]'
        } ${look.flagShape === 'none' ? 'pl-3' : ''}`}
      >
        {country.name}
      </span>
      {song && (
        <span className="hidden max-w-[52%] flex-none truncate pr-2 text-[12px] font-semibold opacity-75 2cols:block">
          <EntrySongText entry={song} songClassName="" />
        </span>
      )}
      <BoardCap
        look={look}
        widthClassName={place === undefined ? 'w-[26px]' : 'w-[34px]'}
      />
    </span>
  </li>
);

export default BoardRow;
