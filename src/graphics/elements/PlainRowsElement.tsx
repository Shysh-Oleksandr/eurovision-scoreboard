'use client';
import React, { useMemo, useRef } from 'react';

import { ScoreboardElement as ScoreboardElementModel } from '../model/design';
import { fitPlain } from '../model/plainFit';
import { useDesignData } from '../render/DesignDataContext';
import { useFitArea } from '../render/fitArea';

import {
  guessNameEm,
  NameProbe,
  RowLook,
  useNameWidths,
  useRowLook,
} from './CountryRow';
import FitLine from './FitLine';

import {
  getFlagPathForImageGeneration,
  handleFlagError,
} from '@/helpers/getFlagPath';
import type { Country } from '@/models';

/** How many stand large before the rest. */
export const LEAD = 10;

/** In row heights. */
const LARGE = { font: 0.62, place: 1.14, flag: 0.56 };
const SMALL = { font: 0.6, place: 1.22, flag: 0.56 };
const NAME_GAP = 0.3;
const POINTS_GAP = 0.45;

/** The theme's flag on its own: its shape, without a row around it. */
const PlainFlag: React.FC<{ country: Country; h: number; look: RowLook }> = ({
  country,
  h,
  look,
}) => {
  const isRound = look.flagShape.startsWith('round');
  const shape = look.flagShape as Parameters<
    typeof getFlagPathForImageGeneration
  >[1];

  return (
    <img
      src={getFlagPathForImageGeneration(country, shape, look.minimalFlags)}
      onError={(e) => handleFlagError(e.currentTarget, country, shape)}
      alt=""
      draggable={false}
      className="block flex-none object-cover"
      style={{
        // As wide for every shape, so the names start on one line.
        width: isRound ? h * 1.2 : look.flagShape === 'square' ? h : h * 1.45,
        height: isRound ? h * 1.2 : h,
        borderRadius: isRound ? '50%' : h * 0.1,
      }}
    />
  );
};

/** Places, flags, names and points as text, without row surfaces. */
const PlainRowsElement: React.FC<{ el: ScoreboardElementModel }> = ({ el }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLDivElement | null>(null);
  const { countries: ranked, songOf } = useDesignData();
  const { area, measured } = useFitArea(rootRef, el.h !== undefined);
  const countries = useMemo(
    () => (el.limit > 0 ? ranked.slice(0, el.limit) : ranked),
    [ranked, el.limit],
  );
  const look = useRowLook(countries);
  // One flag for everyone: it goes, and the song says more.
  const isShared = look.flagShape === 'none' && countries.length > 1;
  const words = useMemo(
    () =>
      isShared
        ? [
            ...new Set(
              countries.flatMap(({ code, name }) => [
                name,
                songOf?.(code)?.song ?? '',
              ]),
            ),
          ].filter(Boolean)
        : [],
    [isShared, countries, songOf],
  );
  const widths = useNameWidths(
    probeRef,
    `${words.join('|')}:${look.uppercase}`,
  );
  const widthOf = (word: string) =>
    widths?.get(word) ?? guessNameEm(word, look.uppercase);
  const fit = area
    ? fitPlain(area.w, area.h, countries.length, el.lead ?? LEAD)
    : null;

  const rows = (
    list: readonly Country[],
    start: number,
    row: number,
    width: number,
    size: typeof LARGE,
  ) =>
    list.map((country, i) => {
      const song = isShared ? songOf?.(country.code)?.song : undefined;
      const font = row * size.font;
      const room =
        width - row * (size.place + NAME_GAP + POINTS_GAP) - font * 2.2;
      // The song never shortens a name: it's there when both fit.
      const withSong =
        song && (widthOf(country.name) + 0.5 + widthOf(song)) * font <= room;

      return (
        <div
          key={`${country.code}-${start + i}`}
          className="dp-scoreboard-font flex items-center font-bold"
          style={{ height: row, fontSize: font, lineHeight: 1 }}
        >
          <span
            className="flex-none"
            style={{
              width: row * size.place,
              fontVariantNumeric: 'tabular-nums',
              color: 'var(--design-accent, currentColor)',
            }}
          >
            {start + i}
          </span>
          {look.flagShape !== 'none' && (
            <PlainFlag country={country} h={row * size.flag} look={look} />
          )}
          <span
            className="flex min-w-0 flex-1 items-baseline"
            style={{ marginLeft: isShared ? 0 : row * NAME_GAP }}
          >
            <FitLine
              className={`${withSong ? 'flex-none' : 'flex-1'} ${
                look.uppercase ? 'uppercase' : ''
              }`}
              style={{ lineHeight: 1.2 }}
            >
              {country.name}
            </FitLine>
            {withSong && (
              <span
                className="min-w-0 truncate"
                style={{
                  marginLeft: '0.5em',
                  fontWeight: 500,
                  lineHeight: 1.2,
                  opacity: 0.75,
                }}
              >
                {song}
              </span>
            )}
          </span>
          {el.showPoints && (
            <span
              className="flex-none"
              style={{
                marginLeft: row * POINTS_GAP,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {country.points}
            </span>
          )}
        </div>
      );
    });

  const body = () => {
    if (!fit || !area) return null;
    const { lead, rest, gap, direction } = fit;
    const others = countries.slice(lead.count);
    const restWidth = direction === 'row' ? area.w - lead.width - gap : area.w;
    const columnWidth = rest
      ? (restWidth - (rest.columns - 1) * rest.columnGap) / rest.columns
      : 0;

    return (
      <div className="flex" style={{ flexDirection: direction, gap }}>
        {Array.from({ length: lead.columns }, (_, k) => (
          <div key={k} className="flex-none" style={{ width: lead.width }}>
            {rows(
              countries.slice(
                k * lead.perColumn,
                Math.min(lead.count, (k + 1) * lead.perColumn),
              ),
              1 + k * lead.perColumn,
              lead.row,
              lead.width,
              LARGE,
            )}
          </div>
        ))}
        {rest && (
          <div className="flex" style={{ gap: rest.columnGap }}>
            {Array.from({ length: rest.columns }, (_, k) => (
              <div key={k} className="flex-none" style={{ width: columnWidth }}>
                {rows(
                  others.slice(k * rest.perColumn, (k + 1) * rest.perColumn),
                  lead.count + 1 + k * rest.perColumn,
                  rest.row,
                  columnWidth,
                  SMALL,
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      ref={rootRef}
      data-fit-pending={!measured ? '' : undefined}
      className="relative h-full w-full"
      // Its own: an export doesn't have the colour of what's around it.
      style={{ color: el.ink ?? '#ffffff' }}
    >
      {body()}
      {words.length > 0 && (
        <NameProbe
          probeRef={probeRef}
          names={words}
          uppercase={look.uppercase}
        />
      )}
    </div>
  );
};

export default PlainRowsElement;
