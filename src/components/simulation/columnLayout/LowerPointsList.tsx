'use client';
import { useTranslations } from 'next-intl';
import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useShallow } from 'zustand/shallow';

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
import { LIST_LEAD_MS } from '@/lowerPoints/timings';
import { Country } from '@/models';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { resolveLastPointsPosition } from '@/theme/themeSpecifics';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

/** The list fades out over this once it closes. */
const LEAVE_MS = 200;
/** The board fits as if it had a final's rows; so does the list. */
const FULL_ROWS = 13;

interface LowerPointsListProps {
  list: OpenList;
  leaving: boolean;
  isDesktop: boolean;
  compact: boolean;
  /** No column beside the board: centred on the page. */
  wide: boolean;
  boardZoom: number;
  bottomReserve: number;
  /** The board's scaled box: the list takes its place. */
  boardRef: React.RefObject<HTMLDivElement | null>;
}

const ROWS = '[data-list-row]';

const ListScreen = ({
  list,
  leaving,
  isDesktop,
  compact,
  wide,
  boardZoom,
  bottomReserve,
  boardRef,
}: LowerPointsListProps) => {
  const t = useTranslations('simulation');
  const screenRef = useRef<HTMLDivElement>(null);
  const themeSpecifics = useThemeSpecifics();
  const { roundedCountryContainer, douzePointsAnimationMode } = themeSpecifics;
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
    const host = screen?.parentElement;
    const board = boardRef.current;

    if (!screen || !host || !board) return undefined;

    const measure = () => {
      const row = screen.querySelector<HTMLElement>(`${ROWS} button`);
      const boardRow = board.querySelector<HTMLElement>('[data-flip-id]');

      if (!row || !boardRow) return;

      const rect = (el: Element) =>
        Element.prototype.getBoundingClientRect.call(el);
      const hostRect = rect(host);
      const boardRect = rect(board);
      // A wide board is shifted to look centred (`centreShift`).
      const place = wide ? hostRect : boardRect;
      // A long board may be scrolled: the list stays on screen, clear of the
      // status bar (`scroll-margin` only carries `--safe-top` here, in px).
      const safeTop = parseFloat(getComputedStyle(screen).scrollMarginTop) || 0;
      const top = Math.max(boardRect.top, safeTop + 8);
      const room = window.innerHeight - top - bottomReserve;
      // Next to the column: no taller than a final's board.
      const heightPx =
        isDesktop && !compact
          ? Math.min(
              room,
              Math.max(FULL_ROWS * boardRow.offsetHeight * boardZoom, 1),
            )
          : room;

      setBox({
        top: Math.round(top - hostRect.top),
        left: Math.round(place.left - hostRect.left),
        width: Math.round(place.width),
        height: Math.round(heightPx),
      });
      setFit(
        fitLowerPointsList({
          count: rows.length,
          widthPx: place.width,
          heightPx,
          rowHeight: row.offsetHeight,
          boardZoom,
          phone: !isDesktop,
        }),
      );
    };

    measure();
    window.addEventListener('resize', measure);

    return () => window.removeEventListener('resize', measure);
  }, [rows, isDesktop, compact, wide, boardZoom, bottomReserve, boardRef]);

  // The entrance, once per list, on rows that have their size.
  const fitted = fit !== null;
  const { speed } = list.timings;

  useLayoutEffect(() => {
    const screen = screenRef.current;

    if (!fitted || !screen) return undefined;

    const nodes = Array.from(screen.querySelectorAll<HTMLElement>(ROWS));
    let playing: { cancel: () => void } | null = null;

    screen.style.visibility = 'hidden';

    const id = window.setTimeout(() => {
      screen.style.visibility = '';
      playing = getListEntrance(douzePointsAnimationMode).play(nodes, speed);
    }, LIST_LEAD_MS);

    return () => {
      window.clearTimeout(id);
      screen.style.visibility = '';
      playing?.cancel();
    };
    // A theme changed meanwhile doesn't play it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitted]);

  const columns = fit?.columns ?? 1;
  const shortCodes = useEventShortCodes(!isDesktop && columns === 2);
  const layout = useMemo<BoardLayoutOverride>(
    () => ({ columns, appearReady: true, shortCodes }),
    [columns, shortCodes],
  );

  return (
    <div
      ref={screenRef}
      className={`dp-lower-list absolute z-10 flex cursor-pointer items-center justify-center ${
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
          className={`container-wrapping-flipper pointer-events-none ${
            roundedCountryContainer ? 'rounded-design' : ''
          }`}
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
                    columnGap: isDesktop ? LIST_COLUMN_GAP : 6,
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
                className="min-w-0"
              >
                <CountryItem
                  country={country}
                  index={index}
                  onClick={closeLowerPointsList}
                  showPlaceAnimation={false}
                  hasCountryFinishedVoting={false}
                  inPointsList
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
const LowerPointsList = (
  props: Omit<LowerPointsListProps, 'list' | 'leaving'>,
) => {
  const list = useLowerPointsListStore((state) => state.list);
  // The last list stays while it fades out.
  const [shown, setShown] = useState(list);

  if (list && list !== shown) setShown(list);

  useEffect(() => {
    if (list || !shown) return undefined;

    const id = window.setTimeout(() => setShown(null), LEAVE_MS);

    return () => window.clearTimeout(id);
  }, [list, shown]);

  if (!shown) return null;

  return <ListScreen key={shown.key} {...props} list={shown} leaving={!list} />;
};

export default LowerPointsList;
