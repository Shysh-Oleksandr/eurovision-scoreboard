'use client';
import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useShallow } from 'zustand/shallow';

import FinalReveal from '../FinalReveal';

import {
  createPassBudget,
  FIT_RETRY_MS,
  MAX_FIT_RETRIES,
  noteFitPass,
  passLabel,
  readFitPasses,
  reportFitLoop,
  settleAfterStop,
} from './fitLoopGuard';
import FlagParade from './FlagParade';
import LowerPointsList from './LowerPointsList';
import { allNamesFit, measureNames, namesReadWell } from './nameFit';
import { fitPhoneRows, leastTogetherHeight, PhoneRows } from './phoneRows';
import QualifierBoard from './QualifierBoard';
import QualifiersScreen from './QualifiersScreen';
import ResultsScreen from './ResultsScreen';
import { PhoneBoardColumns, useSimViewStore } from './simViewStore';
import { useEventShortCodes } from './useEventShortCodes';
import VoteIntro from './VoteIntro';

import { setBoardScreen } from '@/boardScreens/store';
import Board from '@/components/board/Board';
import {
  BoardLayoutContext,
  BoardLayoutOverride,
} from '@/components/board/BoardLayoutContext';
import { useLowerPointsListStore } from '@/lowerPoints/store';
import { useQualifiersScreenStore } from '@/qualifiersScreen/store';
import { useResultsStore } from '@/resultsSoFar/store';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { useGeneralStore } from '@/state/generalStore';
import type { RevealData } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';
import {
  PLACE_GAP,
  TOGETHER_ZOOM,
  togetherColumnGap,
} from '@/theme/rowsTogether';
import { areRowsTogether } from '@/theme/themeSpecifics';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

/** Narrowest column (in the board's own px) at which names still read well. */
const MIN_COLUMN_WIDTH = 360;
/** Widest column before rows look stretched; extra room becomes margin. */
const MAX_COLUMN_WIDTH = 520;
const COLUMN_GAP = 16;
/**
 * The board grows with the screen, but never more than this much past the
 * chrome around it (header, column), so it stays big without crowding the
 * edges: 1.25 at 1440 × 900, about 1.9 at 2560 × 1440.
 */
const MAX_ZOOM_OVER_CHROME = 1.25;
/** Share of the free height the board may take: the rest is air. */
const HEIGHT_FILL = 0.96;
/**
 * The zoom is fitted as if the board had at least this many rows (a final in
 * two columns), so a semi-final's rows are as big as the final's instead of
 * filling the screen.
 */
const MIN_SCALE_ROWS = 13;
/**
 * Compact (a phone on its side, a TV it's mirrored to): the board shrinks
 * below its own size to fit the short screen, down to this, and fills the
 * height whatever the line-up (no `MIN_SCALE_ROWS`). Columns may be a little
 * narrower than on desktop: names that don't fit end in an ellipsis.
 */
const COMPACT_MIN_ZOOM = 0.4;
const COMPACT_MIN_COLUMN_WIDTH = 290;
/** Line-ups from this size use three columns when the board has the width. */
const THREE_COLUMNS_FROM = 32;
/** How long rows snap instead of animating after the layout changed. */
const RELAYOUT_MS = 220;

interface RevealProps {
  revealData: RevealData | null;
  onRevealComplete: () => void;
}

/** Where the board sits in its scroll container, in screen px (desktop). */
export interface BoardBox {
  /** Top edge, from the top of the scrolled content. */
  top: number;
  height: number;
  /** The rows' right edge, from the window's left. */
  right?: number;
  /** Height of the scroll container's viewport. */
  viewportHeight: number;
}

interface BoardStageProps extends RevealProps {
  /** Pick qualifiers mode: the line-up to pick from instead of the board. */
  qualifiers?: boolean;
  isDesktop: boolean;
  /** A phone on its side: the desktop arrangement, scaled to fit (§8). */
  compact?: boolean;
  /** Desktop: reports the board's box (the column sizes itself to it). */
  onBoardBox?: (box: BoardBox) => void;
  /** Desktop chrome scale on big screens (caps the board's zoom). */
  chromeZoom: number;
  /** No column next to the board (minimal view, show mode, the reveal). */
  wide: boolean;
  /** Pixels kept clear under the board (the sheet's peek, the stripe). */
  bottomReserve: number;
}

type ZoomedElement = HTMLElement & { __dpZoomRect?: true };

/**
 * react-flip-toolkit measures rows with getBoundingClientRect (zoomed, on
 * screen) but animates them with transforms in the board's own px, which the
 * zoom scales again, so moves would overshoot. Rows report their rect in the
 * board's own px instead; differences are all FLIP needs.
 */
const patchRowRects = (
  root: HTMLElement,
  zoomRef: React.MutableRefObject<number>,
) => {
  root.querySelectorAll<ZoomedElement>('[data-flip-id]').forEach((el) => {
    if (el.__dpZoomRect) return;

    el.__dpZoomRect = true;
    el.getBoundingClientRect = function getUnzoomedRect(this: Element) {
      const rect = Element.prototype.getBoundingClientRect.call(this);
      const zoom = zoomRef.current;

      return zoom === 1
        ? rect
        : new DOMRect(
            rect.x / zoom,
            rect.y / zoom,
            rect.width / zoom,
            rect.height / zoom,
          );
    };
  });
};

/**
 * The phone fit's steps. Auto tries one column, then two; when two columns
 * would cut a name off it settles on one column after all (the board
 * scrolls a little) rather than shrinking names below the theme's size.
 * Two columns asked for keep them, with sports codes ("NOR") in place of
 * names when the names don't read well enough (`namesReadWell`). With full
 * names always wanted (`alwaysShowFullCountryNames`), names in two columns
 * whatever they cut (`TWO_FULL_NAMES`).
 */
const STEPS = {
  one: { columns: 1, names: 'normal' },
  two: { columns: 2, names: 'wrap' },
  oneAfterAll: { columns: 1, names: 'normal' },
  twoCodes: { columns: 2, names: 'code' },
} as const;

type StepId = keyof typeof STEPS;

const STEP_ORDER: Record<PhoneBoardColumns, StepId[]> = {
  auto: ['one', 'two', 'oneAfterAll'],
  '1': ['one'],
  '2': ['two', 'twoCodes'],
};

/**
 * Two columns with "Always show full country names": the owner's call is
 * that these users want both, two columns and names, so names stay even
 * when many end in an ellipsis (2026 theme on a narrow phone: "BELG…").
 * Never codes, never one column.
 */
const TWO_FULL_NAMES: StepId[] = ['two'];

const ROW_SELECTOR = '.container-wrapping-flipper > div > .dp-scoreboard-font';

interface PhoneFit extends PhoneRows {
  columns: 1 | 2;
  /**
   * `wrap`: two columns, where a long name may take two lines (and, two
   * columns asked for, a few may end in an ellipsis; any number with full
   * names always wanted). `code`: two columns showing short codes instead
   * of names.
   */
  names: 'normal' | 'wrap' | 'code';
  /** The fit has finished for the current line-up and space. */
  settled: boolean;
}

/**
 * Phones: one column while the whole board fits the screen (the most
 * readable), otherwise two columns so the last places stay in view, as long
 * as every name still fits at the theme's size (a long name may wrap to two
 * lines). If one doesn't (a narrow phone, a long single word), one column
 * after all: names never shrink. Two columns asked for stay two columns:
 * names while they read well enough, else short codes (with full names
 * always wanted, names however much they're cut). Rows then grow into the
 * height left over.
 * Re-measured when the line-up, the space or the fonts change, not on every
 * award. Names are styled from the board's `data-names`, never per row, so
 * rows remounted by a new entrance need no re-measuring.
 */
export const usePhoneColumnFit = (
  ref: React.RefObject<HTMLDivElement | null>,
  enabled: boolean,
  lineupKey: string,
  bottomReserve: number,
  /** The theme's rows touch (`areRowsTogether`). */
  together = false,
): PhoneFit => {
  const phoneColumns = useSimViewStore((state) => state.phoneColumns);
  const fullNames = useGeneralStore(
    (state) => state.settings.alwaysShowFullCountryNames,
  );
  const [space, setSpace] = useState({ width: 0, height: 0 });
  const [fontsVersion, setFontsVersion] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;

    if (!el || !enabled) return undefined;

    const read = () => {
      // The window's width, not the board's: a scrollbar appearing while a
      // step is measured would change the board's and restart the fit, over
      // and over. The names are measured at the board's real width anyway.
      const width = window.innerWidth;
      // Rounded so the sheet's small height changes don't re-measure.
      const height =
        Math.round(
          (window.innerHeight -
            el.getBoundingClientRect().top -
            bottomReserve) /
            8,
        ) * 8;

      setSpace((prev) =>
        prev.width === width && prev.height === height
          ? prev
          : { width, height },
      );
    };

    read();

    const observer = new ResizeObserver(read);
    const onFonts = () => {
      read();
      setFontsVersion((version) => version + 1);
    };

    observer.observe(el);
    // The header above can change height (a title wrapping once the theme
    // font loads), which moves the board without resizing it.
    const root = el.closest('.dp-sim');

    if (root) observer.observe(root);
    window.addEventListener('resize', read);
    document.fonts?.addEventListener('loadingdone', onFonts);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', read);
      document.fonts?.removeEventListener('loadingdone', onFonts);
    };
  }, [ref, enabled, bottomReserve]);

  const order =
    phoneColumns === '2' && fullNames
      ? TWO_FULL_NAMES
      : STEP_ORDER[phoneColumns];
  const lastStep = order.length - 1;
  // A stopped fit runs again a moment later (`retry`), up to MAX_FIT_RETRIES
  // times for the same line-up and space.
  const [retry, setRetry] = useState(0);
  const [retryPending, setRetryPending] = useState(false);
  const retries = useRef({ base: '', left: 0 });
  const baseKey = `${lineupKey}|${space.width}|${space.height}|${phoneColumns}|${fullNames}|${fontsVersion}`;
  const key = `${baseKey}|${retry}`;
  const [fit, setFit] = useState<{
    key: string;
    /** Index into `order`. */
    step: number;
    /**
     * `rows`: natural rows, choose the column count and the row height.
     * `names`: taller rows applied, fit the names. `done`: settled.
     */
    phase: 'rows' | 'names' | 'done';
    rowHeight?: number;
    flagWidth?: number;
    flagHeight?: number;
    rowGap?: number;
  }>({ key: '', step: 0, phase: 'rows' });

  // A new line-up or space starts over from the first step, at the natural
  // row height (derived state: React re-renders before painting, so a wrong
  // step never shows).
  if (enabled && fit.key !== key) {
    setFit({ key, step: 0, phase: 'rows' });
  }

  // The layout the last finished fit chose, and a cap on passes
  // (./fitLoopGuard.ts): many in one frame go on in the next, and ones that
  // keep restarting each other settle on that layout.
  const lastDone = useRef<typeof fit | null>(null);
  const [passBudget] = useState(() => createPassBudget());
  // Counts up when a pass that was put off may run.
  const [resumed, setResumed] = useState(0);
  const cancelResume = useRef<(() => void) | null>(null);

  useEffect(
    () => () => {
      cancelResume.current?.();
      cancelResume.current = null;
    },
    [],
  );

  // A stop's retry, a moment later, once the switch that looped is over.
  useEffect(() => {
    if (!retryPending) return undefined;

    const id = window.setTimeout(() => {
      setRetryPending(false);
      setRetry((value) => value + 1);
    }, FIT_RETRY_MS);

    return () => window.clearTimeout(id);
  }, [retryPending]);

  useLayoutEffect(() => {
    const el = ref.current;

    if (fit.phase === 'done') lastDone.current = fit;
    if (!enabled || !el || fit.phase === 'done' || fit.key !== key) return;

    const verdict = passBudget.spend(lineupKey);

    // No state set here: that would go on with React's run of commits.
    if (verdict === 'later' || verdict === 'rest') {
      cancelResume.current?.();

      const resume = () => {
        cancelResume.current = null;
        setResumed((value) => value + 1);
      };

      if (verdict === 'later') {
        const id = requestAnimationFrame(resume);

        cancelResume.current = () => cancelAnimationFrame(id);
      } else {
        const id = window.setTimeout(resume, FIT_RETRY_MS);

        cancelResume.current = () => window.clearTimeout(id);
      }

      return;
    }

    noteFitPass(passLabel(fit, key));

    if (verdict === 'loop') {
      reportFitLoop({
        key,
        fit,
        lastDone: lastDone.current,
        boardTop: Math.round(el.getBoundingClientRect().top),
        bottomReserve: Math.round(bottomReserve),
        // The passes before the stop, newest last (ticket 13).
        passes: readFitPasses(),
        retry,
      });
      if (retries.current.base !== baseKey) {
        retries.current = { base: baseKey, left: MAX_FIT_RETRIES };
      }
      if (retries.current.left > 0) {
        retries.current.left -= 1;
        setRetryPending(true);
      }
      setFit(settleAfterStop(fit, lastDone.current, key, lineupKey));

      return;
    }

    const board =
      el.querySelector<HTMLElement>('.container-wrapping-flipper > div') ?? el;
    const stepId = order[Math.min(fit.step, lastStep)];
    const { columns } = STEPS[stepId];

    if (fit.phase === 'rows') {
      // Rows are measured at rest: the host renders `data-relayout` until
      // the fit is done, which switches the theme's row transitions off.

      // One column only while the whole board fits the screen (one column
      // after all takes whatever height it needs).
      if (stepId === 'one' && fit.step < lastStep) {
        const natural = together
          ? board.children.length * leastTogetherHeight()
          : board.offsetHeight;

        if (natural > space.height) {
          setFit({ ...fit, step: fit.step + 1 });

          return;
        }
      }

      const rows = fitPhoneRows(
        board,
        // Not `button`: a finished Pick qualifiers board has plain rows.
        el.querySelector<HTMLElement>(
          `${ROW_SELECTOR} > [data-douze-anchor="row"]`,
        ),
        Math.ceil(board.children.length / columns),
        space.height,
        together,
      );

      setFit({ ...fit, phase: 'names', ...rows });

      return;
    }

    // Names, measured at the final row and flag sizes (two lines allowed):
    // a name still cut off sends Auto back to one column; two columns asked
    // for go on to codes only when the names don't read well enough.
    if (stepId === 'two' && fit.step < lastStep) {
      const names = measureNames(el);
      const keepNames =
        order[fit.step + 1] === 'twoCodes'
          ? namesReadWell(names)
          : allNamesFit(names);

      if (!keepNames) {
        // The next step's rows are sized afresh (one column has its own).
        setFit({ key: fit.key, step: fit.step + 1, phase: 'rows' });

        return;
      }
    }

    setFit({ ...fit, phase: 'done' });
  }, [
    enabled,
    fit,
    key,
    baseKey,
    lineupKey,
    bottomReserve,
    retry,
    lastStep,
    order,
    ref,
    space.height,
    passBudget,
    resumed,
    together,
  ]);

  const step = STEPS[order[Math.min(fit.step, lastStep)]];
  const applied = fit.phase !== 'rows';

  return {
    columns: step.columns,
    names: step.names,
    rowHeight: applied ? fit.rowHeight : undefined,
    flagWidth: applied ? fit.flagWidth : undefined,
    flagHeight: applied ? fit.flagHeight : undefined,
    rowGap: applied ? fit.rowGap : undefined,
    settled: fit.phase === 'done' && fit.key === key,
  };
};

/**
 * Rows snap to a new layout instead of animating into it: while the window
 * is being resized (`data-resizing`, set straight on the DOM so it lands
 * before the browser restyles) and for a moment after the column count or
 * the row size changed (`data-relayout`, rendered with the change itself).
 * CSS switches the theme's row transitions off; `Board` skips FLIP moves.
 */
const useRelayoutFlags = (
  hostRef: React.RefObject<HTMLDivElement | null>,
  signature: string,
) => {
  const [settledSignature, setSettledSignature] = useState(signature);

  useEffect(() => {
    if (signature === settledSignature) return undefined;

    const id = window.setTimeout(
      () => setSettledSignature(signature),
      RELAYOUT_MS,
    );

    return () => window.clearTimeout(id);
  }, [signature, settledSignature]);

  useEffect(() => {
    let id: number | undefined;
    const onResize = () => {
      hostRef.current?.setAttribute('data-resizing', '');
      window.clearTimeout(id);
      id = window.setTimeout(
        () => hostRef.current?.removeAttribute('data-resizing'),
        RELAYOUT_MS,
      );
    };

    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      window.clearTimeout(id);
    };
  }, [hostRef]);

  return signature !== settledSignature;
};

export const getScrollParent = (el: HTMLElement) => {
  let node = el.parentElement;

  while (node && node !== document.body) {
    if (/(auto|scroll)/.test(getComputedStyle(node).overflowY)) return node;
    node = node.parentElement;
  }

  return document.scrollingElement as HTMLElement | null;
};

/**
 * The board area: picks the column count, scales the whole board to the
 * screen on desktop (zoom, so row proportions never change) and shows the
 * final televote reveal in its place.
 */
const BoardStage = ({
  qualifiers = false,
  isDesktop,
  compact = false,
  onBoardBox,
  chromeZoom,
  wide,
  bottomReserve,
  revealData,
  onRevealComplete,
}: BoardStageProps) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const scaledRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(1);
  const [zoom, setZoom] = useState(1);
  const [zoomMeasured, setZoomMeasured] = useState(false);
  const [localWidth, setLocalWidth] = useState<number | undefined>();

  const { stageId, countriesCount, showAllParticipants } = useScoreboardStore(
    useShallow((state) => {
      const stage = state.getCurrentStage();

      return {
        stageId: stage?.id ?? '',
        countriesCount: stage?.countries.length ?? 0,
        showAllParticipants: state.showAllParticipants,
      };
    }),
  );

  const showRevealPanel = revealData !== null;

  // The list of lower points, the results so far or the qualifiers take the
  // board's place while they're up (docs/lower-points-list.md,
  // docs/results-so-far.md, docs/qualifiers-screen.md).
  // The board stays mounted, unseen. (The intro before a vote and the
  // flag parade fade it by hand: docs/vote-intro.md, docs/flag-parade.md.)
  const isListOpen = useLowerPointsListStore((state) => state.list !== null);
  const isResultsOpen = useResultsStore(
    (state) => state.open !== null || state.going !== null,
  );
  const isQualifiersOpen = useQualifiersScreenStore(
    (state) => state.open !== null,
  );
  const isAway = isListOpen || isResultsOpen || isQualifiersOpen;
  const isHeld = useResultsStore((state) => state.phase === 'stop');
  const showsBoard = !showRevealPanel && !qualifiers;

  useEffect(() => {
    if (!showsBoard) return undefined;

    setBoardScreen(true);

    return () => setBoardScreen(false);
  }, [showsBoard]);

  // The reveal replaces the rows: fit them again when they come back.
  // Rows without a flag leave the names more room (docs/shared-flag.md).
  const hasSharedFlag = useSharedFlag() !== null;
  const together = areRowsTogether(useThemeSpecifics());
  // Pick qualifiers has none. Ones that only come at the end don't count: the
  // board keeps its size.
  const hasPlaces =
    useGeneralStore((state) => state.settings.alwaysShowRankings) &&
    !qualifiers;
  const lineupKey = `${stageId}|${countriesCount}|${showAllParticipants}|${showRevealPanel}|${hasSharedFlag}|${together}`;
  const phoneStep = usePhoneColumnFit(
    hostRef,
    !isDesktop,
    lineupKey,
    bottomReserve,
    together,
  );

  let columns: BoardLayoutOverride['columns'] = 2;

  if (!isDesktop) {
    ({ columns } = phoneStep);
  } else if (wide && countriesCount >= THREE_COLUMNS_FROM) {
    // The board scales to the screen, so two columns stay roomier than
    // three until a line-up gets really long.
    columns = 3;
  }

  const appearReady = isDesktop ? zoomMeasured : phoneStep.settled;
  const showCodes = !isDesktop && phoneStep.names === 'code';
  const shortCodes = useEventShortCodes(showCodes);
  const layout = useMemo<BoardLayoutOverride>(
    () => ({ columns, appearReady, shortCodes }),
    [columns, appearReady, shortCodes],
  );

  zoomRef.current = zoom;

  // Desktop: fit the board to the space left by the header and the column.
  useLayoutEffect(() => {
    const host = hostRef.current;
    const scaled = scaledRef.current;

    if (!isDesktop || !host || !scaled) {
      setZoom(1);
      setLocalWidth(undefined);
      setZoomMeasured(false);

      return undefined;
    }

    const measure = () => {
      const flipper = scaled.querySelector<HTMLElement>(
        '.container-wrapping-flipper',
      );
      // offsetHeight is in the board's own px, whatever the zoom.
      let naturalHeight = Math.max((flipper ?? scaled).offsetHeight, 1);
      const rowCount = flipper
        ? Math.ceil(
            (flipper.firstElementChild?.childElementCount ?? 0) / columns,
          )
        : 0;

      // Scale a short line-up as if it had a final's rows (not on a short
      // screen, where every row needs the height it can get).
      if (!compact && rowCount > 0 && rowCount < MIN_SCALE_ROWS) {
        naturalHeight = (naturalHeight / rowCount) * MIN_SCALE_ROWS;
      }

      const hostWidth = host.clientWidth;
      const availableHeight =
        (window.innerHeight -
          host.getBoundingClientRect().top -
          bottomReserve) *
        HEIGHT_FILL;
      // Rows that touch leave a name as much room in a narrower column.
      const columnGap = together ? togetherColumnGap(hasPlaces) : COLUMN_GAP;
      const minColumn =
        (compact ? COMPACT_MIN_COLUMN_WIDTH : MIN_COLUMN_WIDTH) -
        (together && hasPlaces ? PLACE_GAP : 0);
      const minWidth = columns * minColumn + (columns - 1) * columnGap;
      const maxWidth = columns * MAX_COLUMN_WIDTH + (columns - 1) * columnGap;
      const next = Math.min(
        MAX_ZOOM_OVER_CHROME * chromeZoom * (together ? TOGETHER_ZOOM : 1),
        Math.max(
          compact ? COMPACT_MIN_ZOOM : 1,
          Math.min(availableHeight / naturalHeight, hostWidth / minWidth),
        ),
      );
      const rounded = Math.floor(next * 100) / 100;

      setZoom(rounded);
      setLocalWidth(Math.floor(Math.min(hostWidth / rounded, maxWidth)));
      setZoomMeasured(true);
    };

    measure();

    const observer = new ResizeObserver(measure);

    observer.observe(host);
    observer.observe(scaled);
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [
    isDesktop,
    compact,
    chromeZoom,
    columns,
    bottomReserve,
    revealData,
    together,
    hasPlaces,
  ]);

  // Keep FLIP moves right under the zoom (rows mount per stage).
  useEffect(() => {
    const scaled = scaledRef.current;

    if (!scaled || !isDesktop) return undefined;

    patchRowRects(scaled, zoomRef);

    const observer = new MutationObserver(() => patchRowRects(scaled, zoomRef));

    observer.observe(scaled, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, [isDesktop]);

  // Wide modes centre the board on what is visible: the rounded rows keep an
  // empty lane for the latest points on their right, which would otherwise
  // push the board left of centre.
  const [centreShift, setCentreShift] = useState(0);

  useLayoutEffect(() => {
    const scaled = scaledRef.current;

    if (!isDesktop || !wide || !scaled) {
      setCentreShift(0);

      return;
    }

    const rect = (el: Element) =>
      Element.prototype.getBoundingClientRect.call(el);
    let left = Infinity;
    let right = -Infinity;

    scaled.querySelectorAll(ROW_SELECTOR).forEach((row) => {
      const points = row.querySelector('[data-points-current]');

      left = Math.min(left, rect(row).left);
      right = Math.max(right, rect(points ?? row).right);
    });

    // No rows (the final reveal): nothing to correct.
    if (!Number.isFinite(left)) {
      setCentreShift(0);

      return;
    }

    const box = rect(scaled);
    const shift = (box.right - right - (left - box.left)) / 2;

    // In the board's own px: `left` on a zoomed element is scaled by it.
    setCentreShift(Math.round(shift / zoom));
  }, [isDesktop, wide, zoom, localWidth, columns, stageId, showRevealPanel]);

  // Desktop: tell the column where the board is and how tall it shows.
  useLayoutEffect(() => {
    const scaled = scaledRef.current;

    if (!isDesktop || !scaled || !onBoardBox) return undefined;

    const scroller = getScrollParent(scaled);
    const report = () => {
      const rect = scaled.getBoundingClientRect();
      const scrollerTop = scroller?.getBoundingClientRect().top ?? 0;

      onBoardBox({
        top: Math.round(rect.top - scrollerTop + (scroller?.scrollTop ?? 0)),
        height: Math.round(rect.height),
        // Without the lane kept empty for the latest points.
        right: Math.round(rect.right - 2 * centreShift * zoom),
        viewportHeight: scroller?.clientHeight ?? window.innerHeight,
      });
    };

    report();

    const observer = new ResizeObserver(report);

    observer.observe(scaled);
    window.addEventListener('resize', report);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', report);
    };
  }, [isDesktop, onBoardBox, zoom, localWidth, centreShift]);

  const rowHeight = isDesktop ? undefined : phoneStep.rowHeight;

  /**
   * Phones: the spacing between taller rows is part of the rows' tap area.
   * A tap there (or on a row's place badge) counts as a tap on the row it
   * is closest to, so every row's target spans the full row pitch.
   */
  // The first points given by tapping a row retire the voting hint (an
  // enabled row only takes clicks when tapping it gives points).
  const onRowTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (useSimViewStore.getState().boardTapped) return;

    if ((e.target as HTMLElement).closest(`${ROW_SELECTOR} > button`)) {
      useSimViewStore.getState().setBoardTapped();
    }
  };

  const onBoardSpacingClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDesktop) return;

    const target = e.target as HTMLElement;

    if (target.closest('button')) return;

    const halfGap = (phoneStep.rowGap ?? 0) / 2 + 1;
    const row = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>(ROW_SELECTOR),
    ).find((candidate) => {
      const rect = candidate.getBoundingClientRect();

      return (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top - halfGap &&
        e.clientY <= rect.bottom + halfGap
      );
    });

    row?.querySelector('button')?.click();
  };
  const flagWidth = isDesktop ? undefined : phoneStep.flagWidth;
  const rowGap = isDesktop ? undefined : phoneStep.rowGap;

  const relayout =
    useRelayoutFlags(
      hostRef,
      `${isDesktop}|${columns}|${rowHeight}|${flagWidth}|${rowGap}|${phoneStep.names}`,
    ) ||
    (!isDesktop && !phoneStep.settled);

  const screenProps = {
    isDesktop,
    compact,
    wide: isDesktop && wide,
    boardZoom: zoom,
    bottomReserve,
    boardRef: scaledRef,
  };

  return (
    <div
      ref={hostRef}
      className="dp-sim-board relative min-w-0 flex-1"
      data-names={isDesktop ? undefined : phoneStep.names}
      data-picks={qualifiers ? '' : undefined}
      data-tall={rowHeight ? '' : undefined}
      data-small-flags={phoneStep.flagHeight ? '' : undefined}
      data-relayout={relayout ? '' : undefined}
      style={
        rowHeight
          ? ({
              '--sim-row-h': `${rowHeight}px`,
              '--sim-flag-w': flagWidth ? `${flagWidth}px` : undefined,
              '--sim-flag-h': phoneStep.flagHeight
                ? `${phoneStep.flagHeight}px`
                : undefined,
              '--sim-row-gap': rowGap ? `${rowGap}px` : undefined,
            } as React.CSSProperties)
          : undefined
      }
    >
      <div
        ref={scaledRef}
        onClick={onBoardSpacingClick}
        onClickCapture={onRowTap}
        // Next to the column the board starts at the page's edge (lined up
        // with the header's logo); alone it is centred.
        className={`dp-sim-board-face relative ${wide ? 'mx-auto' : ''} ${
          isAway ? 'is-away' : ''
        } ${isHeld ? 'is-held' : ''}`}
        aria-hidden={isAway || undefined}
        style={
          isDesktop
            ? {
                zoom,
                width: localWidth ? `${localWidth}px` : undefined,
                left: centreShift || undefined,
              }
            : undefined
        }
      >
        <BoardLayoutContext.Provider value={layout}>
          {showRevealPanel && revealData ? (
            <FinalReveal
              style={revealData.style}
              points={revealData.points}
              leaderCountryCode={revealData.leaderCode}
              lastCountryCode={revealData.lastCode}
              pointsNeeded={revealData.pointsNeeded}
              onRevealComplete={onRevealComplete}
              fit={{
                layout: compact ? 'compact' : isDesktop ? 'desktop' : 'phone',
                bottomReserve,
              }}
            />
          ) : qualifiers ? (
            <QualifierBoard />
          ) : (
            <Board />
          )}
        </BoardLayoutContext.Provider>
      </div>
      {showsBoard && (
        <>
          <LowerPointsList {...screenProps} />
          <ResultsScreen
            {...screenProps}
            chromeZoom={chromeZoom}
            boardColumns={columns}
          />
          <QualifiersScreen
            {...screenProps}
            chromeZoom={chromeZoom}
            boardColumns={columns}
          />
          <FlagParade {...screenProps} />
          <VoteIntro {...screenProps} />
        </>
      )}
    </div>
  );
};

export default BoardStage;
