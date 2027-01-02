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
} from './boardScreen';
import { measureNames, namesReadWell } from './nameFit';
import { useEventShortCodes } from './useEventShortCodes';

import {
  BoardLayoutContext,
  BoardLayoutOverride,
} from '@/components/board/BoardLayoutContext';
import CountryItem from '@/components/countryItem/CountryItem';
import { getListEntrance } from '@/lowerPoints/entrances';
import { Country } from '@/models';
import {
  fitQualifiers,
  QUALIFIERS_COLUMN_GAP,
  QualifiersFit,
} from '@/qualifiersScreen/fit';
import {
  closeQualifiersScreen,
  OpenQualifiers,
  useQualifiersScreenStore,
} from '@/qualifiersScreen/store';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import {
  isColumnEnd,
  rowShapeClass,
  togetherColumnGap,
} from '@/theme/rowsTogether';
import { areRowsTogether } from '@/theme/themeSpecifics';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

interface QualifiersScreenProps extends BoardScreenProps {
  /** Desktop chrome scale on big screens: the title's too. */
  chromeZoom: number;
  boardColumns: 1 | 2 | 3;
}

const noop = () => {};

/** A row's flag, the name's left margin and the room after it. */
const ROW_ROOM = 40;

/** The title, the headings and the space round them, on screen. */
const getLook = ({ isDesktop, compact, chromeZoom }: QualifiersScreenProps) => {
  if (compact) {
    return { title: 17, titleGap: 7, heading: 13, headingGap: 4, groupGap: 8 };
  }
  if (!isDesktop) {
    return {
      title: 21,
      titleGap: 12,
      heading: 16,
      headingGap: 7,
      groupGap: 14,
    };
  }

  return {
    title: 32 * chromeZoom,
    titleGap: 22 * chromeZoom,
    heading: 21 * chromeZoom,
    headingGap: 10 * chromeZoom,
    groupGap: 22 * chromeZoom,
  };
};

const TEXT_CLASS =
  'dp-scoreboard-font max-w-full shrink-0 font-bold leading-[1.15] tracking-[-0.01em] text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.55),0_0_14px_rgb(0_0_0/0.35)]';

/** What the longest row wants, in its own px: names are cut in the row. */
const measureWantedWidth = (screen: HTMLElement) =>
  Math.max(
    0,
    ...Array.from(screen.querySelectorAll<HTMLElement>(SCREEN_ROWS)).map(
      (row) => {
        const flag = row.querySelector<HTMLElement>('img');
        const text = row.querySelectorAll<HTMLElement>(
          '[data-entry-name], [data-entry-song]',
        );

        return Array.from(text).reduce(
          (width, el) => width + el.scrollWidth + (width ? 10 : 0),
          (flag?.offsetWidth ?? 0) + ROW_ROOM,
        );
      },
    ),
  );

const Screen = ({
  qualifiers,
  leaving,
  stage,
}: {
  qualifiers: OpenQualifiers;
  leaving: boolean;
  stage: QualifiersScreenProps;
}) => {
  const t = useTranslations('simulation');
  const screenRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { douzePointsAnimationMode, roundedCountryContainer, rowsTogether } =
    useThemeSpecifics();
  const fullNames = useGeneralStore(
    (state) => state.settings.alwaysShowFullCountryNames,
  );
  const [place, setPlace] = useState<BoardPlace | null>(null);
  const [fit, setFit] = useState<QualifiersFit | null>(null);
  const [names, setNames] = useState<'name' | 'code' | null>(null);
  // Stays true: a new size later on doesn't play the entrance again.
  const [isFitted, setIsFitted] = useState(false);
  const {
    isDesktop,
    compact,
    wide,
    boardZoom,
    bottomReserve,
    boardRef,
    chromeZoom,
    boardColumns,
  } = stage;
  const look = getLook(stage);
  const together = areRowsTogether({ rowsTogether, roundedCountryContainer });
  const columnGap = together
    ? togetherColumnGap(false)
    : QUALIFIERS_COLUMN_GAP[isDesktop ? 'desktop' : 'phone'];
  const { groups, title } = qualifiers;

  // The entries as they are now: they stand still whatever comes next.
  const rows = useMemo(() => {
    const entries =
      useScoreboardStore.getState().getCurrentStage()?.countries ?? [];

    return groups.map(({ codes }) =>
      codes.flatMap((code): Country[] => {
        const country = entries.find((entry) => entry.code === code);

        return country
          ? [
              {
                ...country,
                lastReceivedPoints: null,
                showDouzePointsAnimation: false,
                // Square themes show them as the finished board does.
                isVotingFinished: !roundedCountryContainer,
              },
            ]
          : [];
      }),
    );
  }, [groups, roundedCountryContainer]);

  // Before paint: where the board is, what the title and the headings take
  // of it, and the rows in what's left.
  useLayoutEffect(() => {
    const screen = screenRef.current;
    const titleEl = titleRef.current;

    if (!screen || !titleEl) return undefined;

    const measure = () => {
      const now = readBoardPlace(screen, stage);
      const row = screen.querySelector<HTMLElement>(`${SCREEN_ROWS} button`);

      if (!now || !row) return;

      // The title wraps at the place's width.
      screen.style.width = `${now.box.width}px`;

      const headings = Array.from(
        screen.querySelectorAll('[data-group-heading]'),
      ).reduce((sum, el) => sum + screenRect(el).height + look.headingGap, 0);

      setPlace(now);
      setNames(null);
      setFit(
        fitQualifiers({
          groups: rows.map((group) => group.length),
          boardColumns,
          boardZoom,
          widthPx: now.widthPx,
          heightPx:
            now.roomPx -
            screenRect(titleEl).height -
            look.titleGap -
            headings -
            (rows.length - 1) * look.groupGap,
          rowHeight: row.offsetHeight,
          wantedWidth: measureWantedWidth(screen),
          phone: !isDesktop,
          columnGap,
          together,
        }),
      );
    };

    measure();
    window.addEventListener('resize', measure);

    return () => window.removeEventListener('resize', measure);
    // `stage` is these props, `look` follows from them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    rows,
    isDesktop,
    compact,
    wide,
    boardZoom,
    bottomReserve,
    boardRef,
    chromeZoom,
    boardColumns,
    together,
  ]);

  const columns = fit?.columns ?? 1;

  // Two columns on a phone: names while they read well, else short codes, as
  // the board does.
  useLayoutEffect(() => {
    const screen = screenRef.current;

    if (!screen || !fit || names) return;

    setNames(
      isDesktop ||
        fit.columns === 1 ||
        fullNames ||
        namesReadWell(measureNames(screen))
        ? 'name'
        : 'code',
    );
    setIsFitted(true);
  }, [fit, names, isDesktop, fullNames]);

  // From the first row down: nobody is ranked here.
  useScreenEntrance(
    screenRef,
    isFitted,
    () =>
      getListEntrance(
        douzePointsAnimationMode,
        rows.reduce((sum, group) => sum + group.length, 0),
      ),
    1,
    'top',
  );

  const shortCodes = useEventShortCodes(names === 'code');
  const layout = useMemo<BoardLayoutOverride>(
    () => ({ columns, appearReady: true, shortCodes }),
    [columns, shortCodes],
  );
  const close = leaving ? undefined : closeQualifiersScreen;

  return (
    <div
      ref={screenRef}
      className={`dp-board-screen dp-qualifiers dp-one-line absolute z-10 flex flex-col items-center ${
        leaving ? 'is-leaving' : 'cursor-pointer'
      }`}
      style={{
        ...place?.box,
        height: place?.roomPx,
        scrollMarginTop: 'var(--safe-top, 0px)',
        transitionDuration: `${LEAVE_MS}ms`,
      }}
      onClick={close}
    >
      {/* Few rows sit a little above the middle, where the eye is. */}
      <div style={{ flexGrow: 0.6 }} />
      <h2
        ref={titleRef}
        className={`${TEXT_CLASS} text-center [text-wrap:balance]`}
        style={{ fontSize: look.title, marginBottom: look.titleGap }}
      >
        {title.kind === 'grandFinal' && t('qualifiersScreen.grandFinal')}
        {title.kind === 'target' &&
          t('qualifiersScreen.target', { stageName: title.stageName })}
        {title.kind === 'stage' &&
          t('qualifiersScreen.stage', { stageName: title.stageName })}
      </h2>
      <BoardLayoutContext.Provider value={layout}>
        <div className="pointer-events-none max-w-full">
          {groups.map((group, groupIndex) => (
            <section
              key={group.stageName ?? 'all'}
              style={{ marginTop: groupIndex ? look.groupGap : undefined }}
            >
              {group.stageName && (
                <h3
                  data-group-heading=""
                  className={`${TEXT_CLASS} truncate text-left`}
                  style={{
                    fontSize: look.heading,
                    marginBottom: look.headingGap,
                  }}
                >
                  {group.stageName}
                </h3>
              )}
              <div
                className={`container-wrapping-flipper ${rowShapeClass({
                  roundedCountryContainer,
                  rowsTogether,
                })}`}
                data-cols={columns}
                style={fit ? { zoom: fit.zoom } : undefined}
              >
                <div
                  role="list"
                  style={
                    fit
                      ? {
                          gridAutoFlow: 'column',
                          gridTemplateRows: `repeat(${Math.ceil(
                            rows[groupIndex].length / columns,
                          )}, auto)`,
                          gridTemplateColumns: `repeat(${columns}, ${fit.rowWidth}px)`,
                          columnGap,
                          rowGap: fit.gap,
                        }
                      : undefined
                  }
                >
                  {rows[groupIndex].map((country, index) => (
                    <div
                      key={country.code}
                      role="listitem"
                      data-list-row=""
                      data-column-end={isColumnEnd(
                        index,
                        rows[groupIndex].length,
                        fit && Math.ceil(rows[groupIndex].length / fit.columns),
                      )}
                      className="min-w-0"
                    >
                      <CountryItem
                        country={country}
                        index={index}
                        onClick={noop}
                        showPlaceAnimation={false}
                        hasCountryFinishedVoting={false}
                        listRow="qualifier"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </section>
          ))}
        </div>
      </BoardLayoutContext.Provider>
      <div className="grow" />
      {close && (
        <button type="button" className="sr-only" onClick={close}>
          {t('backToScoreboard')}
        </button>
      )}
    </div>
  );
};

/**
 * Who goes through, in the board's place once a stage is over, until the fan
 * goes back to the board or on (docs/qualifiers-screen.md).
 */
const QualifiersScreen = (props: QualifiersScreenProps) => {
  const open = useQualifiersScreenStore((state) => state.open);
  const shown = useLeavingScreen(open);

  if (!shown) return null;

  return (
    <Screen key={shown.key} qualifiers={shown} leaving={!open} stage={props} />
  );
};

export default QualifiersScreen;
