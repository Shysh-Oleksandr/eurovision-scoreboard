'use client';
import { useTranslations } from 'next-intl';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';

import { useShallow } from 'zustand/shallow';

import {
  BoardScreenProps,
  LEAVE_MS,
  readBoardPlace,
  SCREEN_ROWS,
  useLeavingScreen,
  useScreenEntrance,
} from './boardScreen';
import { useEventShortCodes } from './useEventShortCodes';

import {
  BoardLayoutContext,
  BoardLayoutOverride,
} from '@/components/board/BoardLayoutContext';
import CountryItem from '@/components/countryItem/CountryItem';
import { getListEntrance } from '@/lowerPoints/entrances';
import {
  fitLowerPointsList,
  LIST_COLUMN_GAP,
  ListFit,
} from '@/lowerPoints/fit';
import {
  closeLowerPointsList,
  OpenList,
  useLowerPointsListStore,
} from '@/lowerPoints/store';
import { Country } from '@/models';
import { useScoreboardStore } from '@/state/scoreboardStore';
import {
  isColumnEnd,
  rowShapeClass,
  togetherColumnGap,
} from '@/theme/rowsTogether';
import {
  areRowsTogether,
  resolveLastPointsPosition,
} from '@/theme/themeSpecifics';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

interface ListScreenProps extends BoardScreenProps {
  list: OpenList;
  leaving: boolean;
}

/** The list has no place numbers. */
const listColumnGap = (together: boolean, isDesktop: boolean) => {
  if (together) return togetherColumnGap(false);

  return isDesktop ? LIST_COLUMN_GAP : 6;
};

const ListScreen = ({ list, leaving, ...stage }: ListScreenProps) => {
  const { isDesktop, compact, wide, boardZoom, bottomReserve, boardRef } =
    stage;
  const t = useTranslations('simulation');
  const screenRef = useRef<HTMLDivElement>(null);
  const themeSpecifics = useThemeSpecifics();
  const { roundedCountryContainer, douzePointsAnimationMode } = themeSpecifics;
  const together = areRowsTogether(themeSpecifics);
  const columnGap = listColumnGap(together, isDesktop);
  // Names end before the points box, which lies over a square row.
  const pointsBesideName =
    !roundedCountryContainer &&
    resolveLastPointsPosition(themeSpecifics) === 'total';
  const [fit, setFit] = useState<ListFit | null>(null);
  const [box, setBox] = useState<React.CSSProperties>({});

  // The entries as they are now; their points are the list's.
  const countries = useScoreboardStore(
    useShallow((state) => state.getCurrentStage()?.countries ?? []),
  );
  const rows = useMemo(
    () =>
      list.rows.flatMap((row) => {
        const country = countries.find((c) => c.code === row.code);

        return country
          ? [
              {
                id: row.id,
                country: {
                  ...country,
                  points: row.total,
                  lastReceivedPoints: row.points,
                  showDouzePointsAnimation: false,
                  isVotingFinished: false,
                } as Country,
              },
            ]
          : [];
      }),
    // The rows stand still: the points landing on the board aren't theirs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list],
  );

  // Before paint: where the board is, how tall a row is, then the fit.
  useLayoutEffect(() => {
    const screen = screenRef.current;

    if (!screen) return undefined;

    const measure = () => {
      const row = screen.querySelector<HTMLElement>(`${SCREEN_ROWS} button`);
      const place = readBoardPlace(screen, stage);

      if (!row || !place) return;

      setBox(place.box);
      setFit(
        fitLowerPointsList({
          count: rows.length,
          widthPx: place.widthPx,
          heightPx: place.heightPx,
          rowHeight: row.offsetHeight,
          boardZoom,
          phone: !isDesktop,
          columnGap,
          together,
        }),
      );
    };

    measure();
    window.addEventListener('resize', measure);

    return () => window.removeEventListener('resize', measure);
    // `stage` is these props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    rows,
    isDesktop,
    compact,
    wide,
    boardZoom,
    bottomReserve,
    boardRef,
    together,
  ]);

  useScreenEntrance(
    screenRef,
    fit !== null,
    () => getListEntrance(douzePointsAnimationMode),
    list.timings.speed,
  );

  const columns = fit?.columns ?? 1;
  const shortCodes = useEventShortCodes(!isDesktop && columns === 2);
  const layout = useMemo<BoardLayoutOverride>(
    () => ({ columns, appearReady: true, shortCodes }),
    [columns, shortCodes],
  );

  return (
    <div
      ref={screenRef}
      className={`dp-board-screen dp-lower-list dp-one-line absolute z-10 flex cursor-pointer items-center justify-center ${
        leaving ? 'is-leaving' : ''
      }`}
      style={{
        ...box,
        scrollMarginTop: 'var(--safe-top, 0px)',
        transitionDuration: `${LEAVE_MS}ms`,
      }}
      onClick={leaving ? undefined : closeLowerPointsList}
    >
      <BoardLayoutContext.Provider value={layout}>
        <div
          className={`container-wrapping-flipper pointer-events-none ${rowShapeClass(
            themeSpecifics,
          )}`}
          data-cols={columns}
          data-points-beside={pointsBesideName ? '' : undefined}
          style={fit ? { zoom: fit.zoom } : undefined}
        >
          <div
            role="list"
            style={
              fit
                ? {
                    gridAutoFlow: 'column',
                    gridTemplateRows: `repeat(${fit.rowsPerColumn}, auto)`,
                    gridTemplateColumns: `repeat(${columns}, ${fit.rowWidth}px)`,
                    columnGap,
                    rowGap: fit.gap,
                  }
                : undefined
            }
          >
            {rows.map(({ id, country }, index) => (
              <div
                key={id}
                role="listitem"
                data-list-row=""
                data-column-end={isColumnEnd(
                  index,
                  rows.length,
                  fit?.rowsPerColumn,
                )}
                className="min-w-0"
              >
                <CountryItem
                  country={country}
                  index={index}
                  onClick={closeLowerPointsList}
                  showPlaceAnimation={false}
                  hasCountryFinishedVoting={false}
                  listRow="points"
                />
              </div>
            ))}
          </div>
        </div>
      </BoardLayoutContext.Provider>
      <button
        type="button"
        className="sr-only"
        onClick={leaving ? undefined : closeLowerPointsList}
      >
        {t('backToScoreboard')}
      </button>
    </div>
  );
};

/**
 * A voter's lower points on a screen of their own, in the board's place,
 * before they land on it (docs/lower-points-list.md). A tap closes it early.
 */
const LowerPointsList = (props: BoardScreenProps) => {
  const list = useLowerPointsListStore((state) => state.list);
  const shown = useLeavingScreen(list);

  if (!shown) return null;

  return <ListScreen key={shown.key} {...props} list={shown} leaving={!list} />;
};

export default LowerPointsList;
