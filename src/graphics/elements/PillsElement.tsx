'use client';
import React, { useMemo, useRef } from 'react';

import { SAMPLE_SEMI_LABELS, SAMPLE_SEMI_ROWS } from '../data/sampleRows';
import { ScoreboardElement as ScoreboardElementModel } from '../model/design';
import {
  fitPills,
  fitSongRows,
  PILL_GAP,
  PILL_HEADING,
  SONG_GAP,
  SONG_LINE_FONT,
} from '../model/pillsFit';
import { rowGeometry } from '../model/rowGeometry';
import { useDesignData } from '../render/DesignDataContext';
import { FitArea, useFitArea } from '../render/fitArea';

import {
  CountryRow,
  guessNameEm,
  Heart,
  NAME_FONT,
  NAME_PAD_RIGHT,
  NameProbe,
  PLACE_CLASSES,
  ROW_CLASSES,
  RowCountry,
  RowLook,
  rowRadius,
  useNameWidths,
  useRowLook,
} from './CountryRow';
import FitLine from './FitLine';

import type { EntrySong } from '@/data/countries/entrySongs';
import { sharesOneFlag } from '@/sharedFlag/sharesOneFlag';

/** Out of the next stage, whatever the reason. */
const OUT = new Set(['NQ', 'WD', 'DQ']);
const DIM = 0.55;

interface Group {
  key: string;
  heading?: string;
  isOut: boolean;
  entries: RowCountry[];
}

/** The rows in the stage's running order, unknown codes last. */
const useInOrder = (
  rows: readonly RowCountry[],
  order: readonly string[] | undefined,
) =>
  useMemo(() => {
    if (!order?.length) return [...rows];
    const at = new Map(order.map((code, i) => [code, i]));
    const placeOf = (c: RowCountry) =>
      at.get(c.code) ?? Number.MAX_SAFE_INTEGER;

    return [...rows].sort((a, b) => placeOf(a) - placeOf(b));
  }, [rows, order]);

/**
 * Who goes on, by where to: a heading each only when there are several. A
 * stage that isn't over shows the sample semi-final.
 */
const useGroups = (el: ScoreboardElementModel): Group[] => {
  const { countries, runningOrder, nextStages, nextStageLabels } =
    useDesignData();
  // `undefined`: a list of the document's own, where everyone's through.
  const isSample = !!el.only && nextStageLabels === null;
  const rows = useInOrder(
    isSample ? SAMPLE_SEMI_ROWS : countries,
    isSample ? undefined : runningOrder,
  );

  return useMemo(() => {
    if (!el.only) return [{ key: 'all', isOut: false, entries: rows }];
    const labels = isSample ? SAMPLE_SEMI_LABELS : nextStageLabels ?? {};
    const byStage = new Map<string, Group>();
    const out: RowCountry[] = [];

    rows.forEach((entry) => {
      const label = labels[entry.code];

      if (label && OUT.has(label)) {
        out.push(entry);

        return;
      }
      const key = nextStages?.[entry.code]?.stageName ?? label ?? '';
      const group = byStage.get(key) ?? {
        key,
        heading: key,
        isOut: false,
        entries: [],
      };

      group.entries.push(entry);
      byStage.set(key, group);
    });
    // The stage the best ones go to comes first.
    const rank = new Map(countries.map((c, i) => [c.code, i]));
    const best = ({ entries }: Group) =>
      Math.min(...entries.map((e) => rank.get(e.code) ?? Infinity));
    const through = [...byStage.values()].sort((a, b) => best(a) - best(b));

    return [
      ...through.map((g) =>
        through.length > 1 ? g : { ...g, heading: undefined },
      ),
      ...(el.alsoOut && out.length
        ? [
            {
              key: 'out',
              heading: el.labels?.outLabel,
              isOut: true,
              entries: out,
            },
          ]
        : []),
    ];
  }, [
    countries,
    el.only,
    el.alsoOut,
    el.labels,
    rows,
    isSample,
    nextStageLabels,
    nextStages,
  ]);
};

interface LookProps {
  el: ScoreboardElementModel;
  area: FitArea;
  look: RowLook;
}

/** Hearts on rows as wide as the longest name of their column. */
const Pills: React.FC<LookProps & { groups: Group[] }> = ({
  el,
  area,
  look,
  groups,
}) => {
  const probeRef = useRef<HTMLDivElement | null>(null);
  const geometry = useMemo(() => rowGeometry('heart', look), [look]);
  const names = useMemo(
    () => [...new Set(groups.flatMap((g) => g.entries.map((c) => c.name)))],
    [groups],
  );
  const widths = useNameWidths(
    probeRef,
    `${names.join('|')}:${look.uppercase}`,
  );
  const fit = fitPills({
    width: area.w,
    height: area.h,
    overhang: geometry.overhang,
    maxColumns: 2,
    maxRow: 124,
    groups: groups.map((g) => ({
      hasHeading: !!g.heading,
      isSmall: g.isOut,
      widths: g.entries.map(
        ({ name }) =>
          geometry.lead +
          (widths?.get(name) ?? guessNameEm(name, look.uppercase)) * NAME_FONT +
          NAME_PAD_RIGHT +
          0.1,
      ),
    })),
  });

  return (
    <div
      className="flex flex-col"
      style={{ gap: fit.row * PILL_GAP.group, color: el.ink ?? '#ffffff' }}
    >
      {groups.map((group, g) => {
        const { row, perColumn, columns } = fit.groups[g];

        return (
          <div key={group.key}>
            {group.heading && (
              <div
                style={{
                  marginBottom: fit.row * PILL_GAP.heading,
                  fontSize: fit.row * PILL_HEADING,
                  fontWeight: 700,
                  lineHeight: 1.2,
                }}
              >
                <FitLine>{group.heading}</FitLine>
              </div>
            )}
            <div
              className="flex"
              style={{
                gap: row * PILL_GAP.x,
                paddingLeft: geometry.overhang * row,
                opacity: group.isOut ? DIM : undefined,
              }}
            >
              {columns.map((width, k) => (
                <div
                  // eslint-disable-next-line react/no-array-index-key
                  key={k}
                  className="flex flex-col"
                  style={{ gap: row * PILL_GAP.y }}
                >
                  {group.entries
                    .slice(k * perColumn, (k + 1) * perColumn)
                    .map((country) => (
                      <CountryRow
                        key={country.code}
                        country={country}
                        rh={row}
                        geometry={geometry}
                        look={look}
                        white2026={!!el.use2026WhiteHeart}
                        width={Math.ceil(width)}
                      />
                    ))}
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <NameProbe probeRef={probeRef} names={names} uppercase={look.uppercase} />
    </div>
  );
};

/**
 * What a row says: with flags of their own it's the countries that sing, else
 * the artist.
 */
const linesOf = (
  country: RowCountry,
  song: EntrySong | undefined,
  withHeart: boolean,
): [first: string, second: string | undefined] =>
  withHeart
    ? [
        country.name,
        [song?.artist, song?.song].filter(Boolean).join(' – ') || undefined,
      ]
    : [song?.artist ?? country.name, song?.song];

/** A number, then the artist over the song, or both on one line. */
const SongRow: React.FC<{
  row: number;
  number?: number;
  country: RowCountry;
  /** Its own flag says something: not everyone has the same one. */
  withHeart: boolean;
  white2026: boolean;
  song: EntrySong | undefined;
  isStacked: boolean;
  look: RowLook;
}> = ({
  row,
  number,
  country,
  withHeart,
  white2026,
  song,
  isStacked,
  look,
}) => {
  const [first, second] = linesOf(country, song, withHeart);
  // A 2026 heart's white outline is lost on a white row: what's left is small.
  const size = row * (white2026 ? 1.14 : 0.92);

  return (
    <div
      className={`dp-scoreboard-font flex min-w-0 items-center overflow-hidden ${ROW_CLASSES}`}
      style={{
        height: row,
        borderRadius: rowRadius(look, row),
        fontSize: row * SONG_LINE_FONT,
        ...look.rowStyle,
      }}
    >
      {number !== undefined && (
        <span
          className={`grid h-full flex-none place-items-center font-bold ${PLACE_CLASSES}`}
          style={{
            width: row * 1.12,
            borderRadius: look.rounded ? 999 : 0,
            fontVariantNumeric: 'tabular-nums',
            ...look.placeStyle,
          }}
        >
          {number}
        </span>
      )}
      {withHeart && (
        <span
          className="flex-none"
          style={{
            width: size,
            height: size,
            marginBlock: (row - size) / 2,
            marginLeft: row * (white2026 ? 0 : 0.14),
          }}
        >
          <Heart country={country} size={size} white={white2026} />
        </span>
      )}
      <span
        className="min-w-0 flex-1"
        style={{
          paddingLeft: row * (withHeart ? (white2026 ? 0.02 : 0.16) : 0.28),
          paddingRight: row * 0.4,
        }}
      >
        {isStacked ? (
          <>
            <FitLine
              style={{
                fontSize: row * 0.38,
                fontWeight: 700,
                lineHeight: 1.15,
              }}
            >
              {first}
            </FitLine>
            {second && (
              <FitLine
                style={{
                  fontSize: row * 0.31,
                  fontWeight: 500,
                  lineHeight: 1.18,
                  opacity: 0.82,
                }}
              >
                {second}
              </FitLine>
            )}
          </>
        ) : (
          <FitLine style={{ lineHeight: 1.2 }}>
            <b>{first}</b>
            {second && (
              <span
                style={{ marginLeft: '0.5em', fontWeight: 500, opacity: 0.8 }}
              >
                {second}
              </span>
            )}
          </FitLine>
        )}
      </span>
    </div>
  );
};

const SongRows: React.FC<LookProps & { entries: RowCountry[] }> = ({
  el,
  area,
  look,
  entries,
}) => {
  const { songOf } = useDesignData();
  const isShared = useMemo(() => sharesOneFlag(entries), [entries]);
  const probeRef = useRef<HTMLDivElement | null>(null);
  const lines = entries.map((c) =>
    linesOf(c, el.showSongs ? songOf?.(c.code) : undefined, !isShared),
  );
  const words = [
    ...new Set(lines.flatMap((l) => l.filter((w): w is string => !!w))),
  ];
  const widths = useNameWidths(probeRef, words.join('|'));
  const widthOf = (word: string | undefined) =>
    word ? widths?.get(word) ?? guessNameEm(word, false) : 0;
  const { row, columns, perColumn, isStacked } = fitSongRows(
    area.w,
    area.h,
    lines.map(
      ([first, second]) =>
        widthOf(first) + (second ? 0.5 + widthOf(second) * 0.95 : 0),
    ),
    { numbers: !!el.numbers, hearts: !isShared },
  );

  return (
    <div className="flex" style={{ gap: row * SONG_GAP.x }}>
      {Array.from({ length: columns }, (_, k) => (
        <div
          key={k}
          className="flex min-w-0 flex-1 flex-col"
          style={{ gap: row * SONG_GAP.y }}
        >
          {entries.slice(k * perColumn, (k + 1) * perColumn).map((c, i) => (
            <SongRow
              key={c.code}
              row={row}
              number={el.numbers ? k * perColumn + i + 1 : undefined}
              country={c}
              withHeart={!isShared}
              white2026={!!el.use2026WhiteHeart}
              song={el.showSongs ? songOf?.(c.code) : undefined}
              isStacked={isStacked}
              look={look}
            />
          ))}
        </div>
      ))}
      <NameProbe probeRef={probeRef} names={words} uppercase={false} />
    </div>
  );
};

/**
 * A scoreboard as pills in columns: who goes on from a stage, or a line-up
 * with numbers and songs.
 */
const PillsElement: React.FC<{ el: ScoreboardElementModel }> = ({ el }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { area, measured } = useFitArea(rootRef, el.h !== undefined);
  const look = useRowLook();
  const groups = useGroups(el);
  const props = { el, look };

  return (
    <div
      ref={rootRef}
      data-fit-pending={!measured ? '' : undefined}
      className="relative h-full w-full"
    >
      {area &&
        (el.numbers || el.showSongs ? (
          <SongRows
            {...props}
            area={area}
            entries={groups.flatMap((g) => g.entries)}
          />
        ) : (
          <Pills {...props} area={area} groups={groups} />
        ))}
    </div>
  );
};

export default PillsElement;
