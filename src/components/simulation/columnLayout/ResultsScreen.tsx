'use client';
import { useTranslations } from 'next-intl';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';

import {
  BoardPlace,
  BoardScreenProps,
  LEAVE_MS,
  readBoardPlace,
  SCREEN_ROWS,
  screenRect,
  useLeavingScreen,
  useScreenEntrance,
  useScreenExit,
} from './boardScreen';
import { measureNames, namesReadWell } from './nameFit';
import { fitPhoneRows, PhoneRows } from './phoneRows';
import { useEventShortCodes } from './useEventShortCodes';

import {
  BoardLayoutContext,
  BoardLayoutOverride,
} from '@/components/board/BoardLayoutContext';
import CountryItem from '@/components/countryItem/CountryItem';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { getExit, getListEntrance } from '@/lowerPoints/entrances';
import { Country } from '@/models';
import { fitResults, RESULTS_COLUMN_GAP, ResultsFit } from '@/resultsSoFar/fit';
import {
  OpenResults,
  skipResults,
  useResultsStore,
} from '@/resultsSoFar/store';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import {
  isColumnEnd,
  rowShapeClass,
  togetherColumnGap,
} from '@/theme/rowsTogether';
import { areRowsTogether } from '@/theme/themeSpecifics';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

interface ResultsScreenProps extends BoardScreenProps {
  /** Desktop chrome scale on big screens: the title's too. */
  chromeZoom: number;
  boardColumns: 1 | 2 | 3;
}

interface RowsProps {
  results: OpenResults;
  countries: Country[];
  /** Where they go, or null while it's measured. */
  place: BoardPlace | null;
  /** What the title takes of the place. */
  titlePx: number;
  stage: ResultsScreenProps;
  onFitted: () => void;
}

const noop = () => {};

const ResultsRow = ({
  country,
  index,
  listRow = 'results',
  ...props
}: {
  country: Country;
  index: number;
  listRow?: 'results' | 'contender';
  'data-list-row'?: string;
  'data-column-end'?: string;
  role?: string;
}) => (
  <CountryItem
    country={country}
    index={index}
    onClick={noop}
    showPlaceAnimation
    hasCountryFinishedVoting={false}
    listRow={listRow}
    {...props}
  />
);

const useFlipperClass = () =>
  `container-wrapping-flipper pointer-events-none ${rowShapeClass(
    useThemeSpecifics(),
  )}`;

/** Beside a contender's row, in the row's own px. */
const NEEDS_WIDTH = 78;

/** What a contender needs to take the lead, or that it has it. */
const ContenderNeeds = ({ toLead }: { toLead: number }) => {
  const t = useTranslations('simulation');

  return (
    <div
      className="flex shrink-0 flex-col justify-center pl-2.5 text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.55),0_0_10px_rgb(0_0_0/0.35)]"
      style={{ width: NEEDS_WIDTH }}
    >
      {toLead > 0 ? (
        <>
          <span className="text-[16px] font-bold leading-none tabular-nums">
            +{toFixedIfDecimalFloat(toLead)}
          </span>
          <span className="mt-0.5 text-[10px] font-semibold leading-none">
            {t('contenders.toLead')}
          </span>
        </>
      ) : (
        <span className="text-[12px] font-bold leading-tight">
          {t('resultsSoFar.inTheLead')}
        </span>
      )}
    </div>
  );
};

/** One column of big rows, or everyone in the board's own columns. */
const ScaledRows = ({
  results,
  countries,
  place,
  titlePx,
  stage,
  onFitted,
}: RowsProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<ResultsFit | null>(null);
  const flipperClass = useFlipperClass();
  const { isDesktop, boardZoom, boardColumns } = stage;
  const isContenders = results.kind === 'contenders';
  const together = areRowsTogether(useThemeSpecifics());
  const columnGap = together
    ? togetherColumnGap(true, !isDesktop)
    : RESULTS_COLUMN_GAP;

  useLayoutEffect(() => {
    const row = ref.current?.querySelector<HTMLElement>(
      `${SCREEN_ROWS} button`,
    );

    if (!place || !row) return;

    setFit(
      fitResults({
        count: countries.length,
        isEveryone: results.isEveryone,
        boardColumns,
        boardWidthPx: place.boardWidthPx,
        boardZoom,
        widthPx: place.widthPx,
        heightPx:
          (results.isEveryone ? place.roomPx : place.heightPx) - titlePx,
        rowHeight: row.offsetHeight,
        phone: !isDesktop,
        asideWidth: isContenders ? NEEDS_WIDTH : 0,
        columnGap,
        together,
      }),
    );
    onFitted();
  }, [
    place,
    titlePx,
    countries,
    results,
    boardZoom,
    boardColumns,
    isDesktop,
    isContenders,
    onFitted,
    columnGap,
    together,
  ]);

  const columns = fit?.columns ?? 1;
  const layout = useMemo<BoardLayoutOverride>(
    () => ({ columns, appearReady: true }),
    [columns],
  );

  return (
    <BoardLayoutContext.Provider value={layout}>
      <div
        ref={ref}
        className={`dp-one-line ${flipperClass}`}
        data-cols={columns}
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
          {countries.map((country, index) => (
            <div
              key={country.code}
              role="listitem"
              data-list-row=""
              data-column-end={isColumnEnd(
                index,
                countries.length,
                fit?.rowsPerColumn,
              )}
              className={
                isContenders ? 'flex min-w-0 items-stretch' : 'min-w-0'
              }
            >
              {isContenders ? (
                <>
                  <div className="min-w-0 flex-1">
                    <ResultsRow
                      country={country}
                      index={results.rows[index].place - 1}
                      listRow="contender"
                    />
                  </div>
                  <ContenderNeeds toLead={results.rows[index].toLead ?? 0} />
                </>
              ) : (
                <ResultsRow country={country} index={index} />
              )}
            </div>
          ))}
        </div>
      </div>
    </BoardLayoutContext.Provider>
  );
};

/** With gaps: about the margin the board's own phone rows have. */
const PHONE_ROW_SPACING = 3;
const PHONE_LAYOUT: BoardLayoutOverride = { columns: 2, appearReady: true };

/**
 * Everyone on a phone: always the board's two columns, whatever the board
 * itself shows, so nobody is under the sheet (the usual phone board is one
 * column that scrolls). Names while they read well, else short codes, as the
 * board does with two columns asked for (`usePhoneColumnFit`).
 */
const PhoneEveryone = ({ countries, place, titlePx, onFitted }: RowsProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const fullNames = useGeneralStore(
    (state) => state.settings.alwaysShowFullCountryNames,
  );
  const [sizes, setSizes] = useState<(PhoneRows & { zoom: number }) | null>(
    null,
  );
  const [names, setNames] = useState<'wrap' | 'code' | null>(null);
  const shortCodes = useEventShortCodes(names === 'code');
  const flipperClass = useFlipperClass();
  const rowsPerColumn = Math.ceil(countries.length / 2);
  const together = areRowsTogether(useThemeSpecifics());
  const spacing = together ? 0 : PHONE_ROW_SPACING;

  // The place changed (the phone turned): from the natural rows again.
  const [measured, setMeasured] = useState(place);

  if (place !== measured) {
    setMeasured(place);
    setSizes(null);
    setNames(null);
  }

  // Before paint: the rows' height, then what they say.
  useLayoutEffect(() => {
    const host = ref.current;
    const board = host?.querySelector<HTMLElement>('[role="list"]');

    if (!place || !host || !board) return;

    if (!sizes) {
      const height = place.roomPx - titlePx - (rowsPerColumn - 1) * spacing;
      const rows = fitPhoneRows(
        board,
        board.querySelector<HTMLElement>(`${SCREEN_ROWS} > button`),
        rowsPerColumn,
        height,
        together,
      );
      const natural = together
        ? rowsPerColumn * (rows.rowHeight ?? 0)
        : board.offsetHeight;

      // A short phone: smaller rows rather than some of them out of sight.
      setSizes({
        ...rows,
        zoom: rows.rowHeight && !together ? 1 : Math.min(1, height / natural),
      });
    } else if (!names) {
      setNames(
        fullNames || namesReadWell(measureNames(host)) ? 'wrap' : 'code',
      );
    } else {
      onFitted();
    }
  }, [
    place,
    titlePx,
    sizes,
    names,
    fullNames,
    rowsPerColumn,
    onFitted,
    spacing,
    together,
  ]);

  const layout = useMemo<BoardLayoutOverride>(
    () => (shortCodes ? { ...PHONE_LAYOUT, shortCodes } : PHONE_LAYOUT),
    [shortCodes],
  );

  return (
    <BoardLayoutContext.Provider value={layout}>
      <div
        ref={ref}
        // The phone board's own look, for these rows alone.
        className="dp-sim-board w-full"
        data-names={names ?? 'wrap'}
        data-tall={sizes?.rowHeight ? '' : undefined}
        data-small-flags={sizes?.flagHeight ? '' : undefined}
        style={
          {
            zoom: sizes?.zoom,
            '--sim-row-h': sizes?.rowHeight && `${sizes.rowHeight}px`,
            '--sim-flag-w': sizes?.flagWidth && `${sizes.flagWidth}px`,
            '--sim-flag-h': sizes?.flagHeight && `${sizes.flagHeight}px`,
          } as React.CSSProperties
        }
      >
        <div className={flipperClass} data-cols={2} data-places="">
          <div
            role="list"
            style={{
              gridAutoFlow: 'column',
              gridTemplateRows: `repeat(${rowsPerColumn}, auto)`,
              // Not before the rows are measured without it.
              rowGap: sizes ? (sizes.rowGap ?? 0) + spacing : undefined,
            }}
          >
            {countries.map((country, index) => (
              <ResultsRow
                key={country.code}
                country={country}
                index={index}
                data-list-row=""
                data-column-end={isColumnEnd(
                  index,
                  countries.length,
                  rowsPerColumn,
                )}
                role="listitem"
              />
            ))}
          </div>
        </div>
      </div>
    </BoardLayoutContext.Provider>
  );
};

/** The title's size and the space under it, on screen. */
const titleLook = (
  { isDesktop, compact, chromeZoom }: ResultsScreenProps,
  isEveryone: boolean,
) => {
  if (compact) return { fontSize: 17, marginBottom: 7 };
  if (!isDesktop) {
    return isEveryone
      ? { fontSize: 19, marginBottom: 10 }
      : { fontSize: 21, marginBottom: 12 };
  }

  return isEveryone
    ? { fontSize: 28 * chromeZoom, marginBottom: 15 * chromeZoom }
    : { fontSize: 32 * chromeZoom, marginBottom: 22 * chromeZoom };
};

const Results = ({
  results,
  going,
  leaving,
  stage,
}: {
  results: OpenResults;
  /** Their time is over: the rows go as they came. */
  going: boolean;
  /** The whole screen fades, whatever is left on it. */
  leaving: boolean;
  stage: ResultsScreenProps;
}) => {
  const t = useTranslations('simulation');
  const screenRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { douzePointsAnimationMode } = useThemeSpecifics();
  const [place, setPlace] = useState<BoardPlace | null>(null);
  const [titlePx, setTitlePx] = useState(0);
  const [fitted, setFitted] = useState(false);
  const { isEveryone, kind, voted, voters, voterKind, isSecondRound } = results;
  const { isDesktop, compact, wide, boardZoom, bottomReserve, boardRef } =
    stage;
  const look = titleLook(stage, isEveryone);

  // The entries as they are now, with the results' points: they stand still
  // whatever the board under them does next.
  const countries = useMemo(() => {
    const entries =
      useScoreboardStore.getState().getCurrentStage()?.countries ?? [];

    return results.rows.flatMap((row) => {
      const country = entries.find((entry) => entry.code === row.code);

      return country
        ? [
            {
              ...country,
              points: row.points,
              lastReceivedPoints: null,
              showDouzePointsAnimation: false,
              isVotingFinished: !!row.isDone,
            } as Country,
          ]
        : [];
    });
  }, [results]);

  // Before paint: where the board is, and what the title takes of it.
  useLayoutEffect(() => {
    const screen = screenRef.current;
    const title = titleRef.current;

    if (!screen || !title) return undefined;

    const measure = () => {
      const now = readBoardPlace(screen, stage);

      if (!now) return;

      // The title wraps at the place's width.
      screen.style.width = `${now.box.width}px`;
      setTitlePx(screenRect(title).height + look.marginBottom);
      setPlace(now);
    };

    measure();
    window.addEventListener('resize', measure);

    return () => window.removeEventListener('resize', measure);
    // `stage` is these props, `look` follows from them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDesktop, compact, wide, boardZoom, bottomReserve, boardRef]);

  const getEntrance = () =>
    getListEntrance(douzePointsAnimationMode, countries.length);

  useScreenEntrance(screenRef, fitted, getEntrance, results.timings.speed);

  // Once gone they stay so while the screen fades: nothing left to show.
  const [hasGone, setHasGone] = useState(going);

  if (going && !hasGone) setHasGone(true);
  useScreenExit(
    screenRef,
    hasGone,
    () => getExit(getEntrance()),
    results.timings.speed,
  );

  const [onFitted] = useState(() => () => setFitted(true));
  const Rows = isEveryone && !isDesktop ? PhoneEveryone : ScaledRows;
  // The stop waits for its button: a tap here would lose it.
  const close = leaving || hasGone || kind === 'stop' ? undefined : skipResults;

  // Asked for in the middle of a vote: no number of voters is right.
  let title = t('resultsSoFar.title');

  if (kind === 'contenders') title = t('contenders.title');
  else if (kind === 'stop')
    title = t('resultsSoFar.afterAll', { kind: voterKind });
  else if (voted !== null) {
    title = isSecondRound
      ? t('resultsSoFar.afterTelevotes', { voted, total: voters })
      : t('resultsSoFar.after', { voted, total: voters, kind: voterKind });
  }

  return (
    <div
      ref={screenRef}
      className={`dp-board-screen absolute z-10 flex flex-col items-center ${
        leaving ? 'is-leaving' : ''
      } ${close ? 'cursor-pointer' : ''}`}
      style={{
        ...place?.box,
        height: isEveryone ? place?.roomPx : place?.box.height,
        scrollMarginTop: 'var(--safe-top, 0px)',
        transitionDuration: `${LEAVE_MS}ms`,
      }}
      onClick={close}
    >
      {/* A few rows sit in the middle of the board's place; on a phone a
          little higher, where the eye is. */}
      {!isEveryone && <div style={{ flexGrow: isDesktop ? 1 : 0.6 }} />}
      <h2
        ref={titleRef}
        className="dp-scoreboard-font max-w-full shrink-0 text-center font-bold leading-[1.15] tracking-[-0.01em] text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.55),0_0_14px_rgb(0_0_0/0.35)] [text-wrap:balance]"
        style={{
          ...look,
          opacity: hasGone ? 0 : undefined,
          transition: 'opacity 250ms ease-out',
        }}
      >
        {title}
      </h2>
      <Rows
        results={results}
        countries={countries}
        place={place}
        titlePx={titlePx}
        stage={stage}
        onFitted={onFitted}
      />
      {!isEveryone && <div className="grow" />}
      {close && (
        <button type="button" className="sr-only" onClick={close}>
          {t('backToScoreboard')}
        </button>
      )}
    </div>
  );
};

/**
 * "Results so far" in the board's place: the first places now and then during
 * the jury vote, everyone after the last jury (docs/results-so-far.md).
 */
const ResultsScreen = (props: ResultsScreenProps) => {
  const open = useResultsStore((state) => state.open);
  const going = useResultsStore((state) => state.going);
  const isUp = !!(open ?? going);
  const shown = useLeavingScreen(open ?? going);

  if (!shown) return null;

  return (
    <Results
      key={shown.key}
      results={shown}
      going={!!going}
      leaving={!isUp}
      stage={props}
    />
  );
};

export default ResultsScreen;
