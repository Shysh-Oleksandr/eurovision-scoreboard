'use client';
import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { boardRowsOf } from '../model/boardRows';
import {
  ItemSize,
  ScoreboardElement as ScoreboardElementModel,
} from '../model/design';
import { fitScoreboard, rowsHeightIn } from '../model/scoreboardFit';
import { useDesignData } from '../render/DesignDataContext';
import { FitArea, measureFitArea } from '../render/fitArea';
import { useLayoutSignal } from '../render/layoutSignal';

import FilledRowsElement from './FilledRowsElement';
import PillsElement from './PillsElement';
import PlainRowsElement from './PlainRowsElement';

import EntrySongText from '@/components/common/EntrySongText';
import ShareCountryItem from '@/components/simulation/share/ShareCountryItem';
import type { EntrySong } from '@/data/countries/entrySongs';
import { useReorderCountries } from '@/hooks/useReorderCountries';
import { SharedFlagScope } from '@/sharedFlag/SharedFlagScope';
import { ROWS_TOGETHER_CLASS, togetherColumnGap } from '@/theme/rowsTogether';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

const COLUMN_CLASS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6',
  7: 'grid-cols-7',
  8: 'grid-cols-8',
};

/** Column gap per row size (matches the original share image). */
const GAP_CLASS: Record<ItemSize, string> = {
  sm: 'gap-x-2',
  md: 'gap-x-3',
  lg: 'gap-x-5',
  xl: 'gap-x-5',
  '2xl': 'gap-x-5',
};

const SongCaption: React.FC<{ entry: EntrySong | undefined }> = ({ entry }) =>
  entry ? <EntrySongText entry={entry} songClassName="font-bold" /> : null;

const NO_SONGS = () => undefined;

/**
 * The share-image country grid: rows are the real `ShareCountryItem`, filled
 * column by column (`useReorderCountries`) so rank order reads top-to-bottom
 * in each column. `fit: 'auto'` measures the space it has (measureFitArea)
 * and picks columns and row size with `fitScoreboard`; until measured it
 * renders with the stored ones and marks itself `data-fit-pending`.
 * `showSongs` adds each row's artist and song on a line under it;
 * `showNextStage` puts where each entry went in place of its points.
 */
const BoardRows: React.FC<{ el: ScoreboardElementModel }> = ({ el }) => {
  const {
    countries: ranked,
    isVotingOver,
    runningOrder,
    songOf,
    nextStageLabels,
  } = useDesignData();
  // Running order: the stage's draw order, unknown codes last (still ranked).
  const countries = useMemo(() => {
    if (el.rowOrder !== 'runningOrder' || !runningOrder?.length) return ranked;
    const pos = new Map(runningOrder.map((code, i) => [code, i]));

    return [...ranked].sort(
      (a, b) =>
        (pos.get(a.code) ?? Number.MAX_SAFE_INTEGER) -
        (pos.get(b.code) ?? Number.MAX_SAFE_INTEGER),
    );
  }, [ranked, runningOrder, el.rowOrder]);
  const limited = useMemo(
    () => (el.limit > 0 ? countries.slice(0, el.limit) : countries),
    [countries, el.limit],
  );
  // Songs take a line under every row, as soon as one shown row has one.
  const specifics = useThemeSpecifics();
  const { withSongs, withCaption, together } = useMemo(
    () => boardRowsOf(el, countries, songOf, specifics),
    [el, countries, songOf, specifics],
  );
  const auto = el.fit === 'auto';
  const hasHeight = el.h !== undefined;
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [area, setArea] = useState<FitArea | null>(null);
  const [measured, setMeasured] = useState(false);
  const signal = useLayoutSignal();

  useLayoutEffect(() => {
    const wrapper = gridRef.current?.parentElement;

    if (!auto || !wrapper) return undefined;
    const measure = () => {
      const next = measureFitArea(wrapper, hasHeight);

      setArea((prev) =>
        prev &&
        next &&
        Math.abs(prev.w - next.w) < 0.5 &&
        Math.abs(prev.h - next.h) < 0.5
          ? prev
          : next,
      );
      setMeasured(true);
    };

    measure();
    const observer = new ResizeObserver(measure);

    observer.observe(wrapper);
    const stack = hasHeight ? null : wrapper.parentElement;

    if (stack?.hasAttribute('data-stack')) {
      observer.observe(stack);
      Array.from(stack.children).forEach((child) => observer.observe(child));
    }

    return () => observer.disconnect();
  }, [auto, hasHeight]);

  useEffect(() => {
    if (auto && measured) signal();
  }, [auto, measured, area, signal]);

  const fit = useMemo(
    () =>
      auto && area
        ? fitScoreboard(
            limited.length,
            area.w,
            rowsHeightIn(area.h, el.paddingY),
            withCaption,
            together ? { hasPlaces: el.showRankings } : null,
          )
        : null,
    [
      auto,
      area,
      limited.length,
      el.paddingY,
      el.showRankings,
      withCaption,
      together,
    ],
  );
  const columns = fit?.columns ?? el.columns;
  const itemSize = fit?.itemSize ?? el.itemSize;
  const reordered = useReorderCountries(limited, columns);
  const uniform = el.statusMode === 'uniform';
  // Rank by object identity so two manual rows with the same country code
  // keep their own ranks (and React keys).
  const rankOf = useMemo(
    () => new Map(countries.map((c, i) => [c, i])),
    [countries],
  );

  const grid = (
    <div
      ref={gridRef}
      data-fit-pending={auto && !measured ? '' : undefined}
      className={`grid my-4 relative w-full mx-auto ${
        COLUMN_CLASS[columns] ?? 'grid-cols-2'
      } ${together ? ROWS_TOGETHER_CLASS : GAP_CLASS[itemSize]}`}
      style={{
        columnGap: together ? togetherColumnGap(el.showRankings) : undefined,
        paddingTop: `${el.paddingY}px`,
        paddingBottom: `${el.paddingY}px`,
        maxWidth: fit?.width !== undefined ? `${fit.width}px` : undefined,
      }}
    >
      {reordered.map((country, at) => (
        <ShareCountryItem
          key={`${country.code}-${rankOf.get(country) ?? 0}`}
          country={country}
          index={rankOf.get(country) ?? 0}
          showPoints={el.showPoints || (el.showNextStage && !!nextStageLabels)}
          pointsLabel={
            el.showNextStage ? nextStageLabels?.[country.code] : undefined
          }
          showRankings={el.showRankings}
          size={itemSize}
          // Row by row: the last ones are the columns' ends.
          isColumnEnd={at >= reordered.length - columns}
          shortCountryNames={el.shortNames}
          isVotingOver={uniform ? false : isVotingOver}
          withConsistentCountryStatus={uniform}
          withCaption={withCaption}
          caption={
            withCaption && songOf ? (
              <SongCaption entry={songOf(country.code)} />
            ) : undefined
          }
        />
      ))}
    </div>
  );

  const rows = (
    <SharedFlagScope entries={ranked} songOf={withSongs ? songOf : NO_SONGS}>
      {grid}
    </SharedFlagScope>
  );

  // A free auto-fit box centres its rows vertically.
  return auto && hasHeight ? (
    <div className="flex flex-col justify-center h-full">{rows}</div>
  ) : (
    rows
  );
};

const ScoreboardElement: React.FC<{ el: ScoreboardElementModel }> = ({
  el,
}) => {
  switch (el.look) {
    case 'pills':
      return <PillsElement el={el} />;
    case 'fill':
      return <FilledRowsElement el={el} />;
    case 'plain':
      return <PlainRowsElement el={el} />;
    default:
      return <BoardRows el={el} />;
  }
};

export default ScoreboardElement;
