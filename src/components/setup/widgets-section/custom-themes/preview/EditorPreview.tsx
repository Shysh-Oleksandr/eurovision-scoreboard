import { useTranslations } from 'next-intl';
import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { ColorTarget } from '../colors/boardColors';
import { findPart, targetAt } from '../colors/pickOnBoard';
import { isColorSet } from '../colors/themeColors';
import { editionName } from '../editor/editionName';
import { usePreviewLook } from '../editor/PreviewLook';
import type { SoundSlots } from '../sounds/soundSlots';

import {
  PREVIEW_ROW_COUNT,
  PREVIEW_VIEWS,
  previewBoardRows,
  previewOrder,
  type PreviewView,
  shownCodes,
} from './previewBoardRows';
import PreviewRow from './PreviewRow';
import PreviewScene from './PreviewScene';
import { usePreviewSounds } from './usePreviewSounds';
import { PREVIEW_POINTS, usePreviewVote } from './usePreviewVote';

import SegmentedTabs from '@/components/common/SegmentedTabs';
import VotingPointsInfo from '@/components/controlsPanel/VotingPointsInfo';
import { useReducedMotion } from '@/components/yourYear/useReducedMotion';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { useAuthStore } from '@/state/useAuthStore';

/** The Colors table's names, so a state is called one thing. */
const VIEW_LABEL_KEY = {
  jury: 'groups.jury',
  televote: 'groups.televote',
  unqualified: 'states.notQualified',
} as const satisfies Record<PreviewView, string>;

const VIEWS_STEPS = [
  { views: 'full' },
  { views: 'small' },
  { views: 'short' },
  { views: 'scroll' },
] as const;

const WELL = { targets: '[role="tablist"]' };

/** A row and the gap under it, in the board's own px. */
const ROW_STEP = 41;
const ROW_GAP = 6;
/** The points strip and the gap over it. */
const STRIP_HEIGHT = 42;
/** The scene's padding, title and contest name (desktop). */
const TITLE_HEIGHT = 90;
const BOTTOM_PADDING = 18;
/**
 * The narrowest a row gets before the board is drawn smaller instead: a
 * board's column on a computer. Names are cut here only where they are there.
 */
const ROW_WIDTH = 372;
const PHONE_ZOOM = 0.86;
const MIN_ZOOM = 0.66;
const PHONE_ROWS = 3;

/** A request to play points: a new `id` starts over and gives them. */
export interface PlayRequest {
  id: number;
  points: number;
  /** Waits for the changes to settle (a slider being dragged). */
  delayMs: number;
}

/** Around the picked part, over the board. */
interface Ring {
  left: number;
  top: number;
  width: number;
  height: number;
  borderRadius: string;
}

const RING_GAP = 3;
/** Rounded rows: a part comes out from under the one before it. */
const TUCKED = 4;

interface EditorPreviewProps {
  /** Three rows and no view switch. */
  isPhone: boolean;
  view: PreviewView;
  onViewChange: (view: PreviewView) => void;
  /** Taps give points: the board a 12, the strip its values. */
  givesPoints: boolean;
  /** The Colors section: a tap picks a part of the board, which is ringed. */
  picking?: {
    target: ColorTarget | null;
    onPick: (target: ColorTarget) => void;
  };
  /** Phones: the strip takes the third row's place. */
  hasStripOnPhone: boolean;
  /** Another section: the board starts over. */
  sectionKey: string;
  play: PlayRequest | null;
  /** The Sound section: points given play these. */
  sounds?: SoundSlots;
}

/** Jury, Televote, Unqualified. On its own: it measures at every render. */
const PreviewViews = React.memo(
  ({
    view,
    onViewChange,
  }: Pick<EditorPreviewProps, 'view' | 'onViewChange'>) => {
    const t = useTranslations('widgets.themes');
    const titleId = useId();
    const ref = useRef<HTMLDivElement>(null);
    const step = useFitStep(ref, VIEWS_STEPS, WELL);

    // Where they still don't fit they scroll: the open one is in sight.
    useLayoutEffect(() => {
      const well = ref.current?.querySelector('[role="tablist"]');
      const open = well?.querySelector<HTMLElement>('[aria-selected="true"]');

      if (!well || !open || well.scrollWidth <= well.clientWidth) return;
      well.scrollLeft =
        open.offsetLeft - (well.clientWidth - open.offsetWidth) / 2;
    }, [view, step]);

    return (
      <>
        <span id={titleId} className="sr-only">
          {t('previewState')}
        </span>
        <div
          ref={ref}
          className="dp-preview-views"
          {...fitStepAttributes(VIEWS_STEPS[step])}
        >
          <SegmentedTabs
            className="flex"
            tabs={PREVIEW_VIEWS.map((value) => ({
              value,
              label: (
                <>
                  <span className="dp-preview-view-full">
                    {t(`editor.colors.${VIEW_LABEL_KEY[value]}`)}
                  </span>
                  <span className="dp-preview-view-short">
                    {t(`editor.preview.short.${value}`)}
                  </span>
                </>
              ),
            }))}
            value={view}
            onChange={onViewChange}
            ariaLabelledBy={titleId}
          />
        </div>
      </>
    );
  },
);

PreviewViews.displayName = 'PreviewViews';

/** The largest number of rows, and their scale, for the room there is. */
const fitBoard = (
  { width, height }: { width: number; height: number },
  isPhone: boolean,
) => {
  const zoom = Math.min(
    isPhone ? PHONE_ZOOM : 1,
    Math.max(MIN_ZOOM, width / ROW_WIDTH),
  );

  if (isPhone) return { zoom, count: PHONE_ROWS };

  const room = (height - TITLE_HEIGHT - BOTTOM_PADDING) / zoom - STRIP_HEIGHT;

  return {
    zoom,
    count: Math.min(
      PREVIEW_ROW_COUNT,
      Math.max(PHONE_ROWS, Math.floor((room + ROW_GAP) / ROW_STEP)),
    ),
  };
};

/**
 * The theme editor's preview: a slice of the real screen in the edited
 * theme. The points under it are given to the viewer's own row, which climbs
 * the way the theme moves its rows, and keeps them.
 */
const EditorPreview: React.FC<EditorPreviewProps> = ({
  isPhone,
  view,
  onViewChange,
  givesPoints,
  picking,
  hasStripOnPhone,
  sectionKey,
  play,
  sounds,
}) => {
  const t = useTranslations('widgets.themes');
  const look = usePreviewLook();
  const country = useAuthStore((s) => s.user?.country) || 'WW';
  const isStill = useReducedMotion();
  const sceneRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: ROW_WIDTH, height: 700 });

  useLayoutEffect(() => {
    const scene = sceneRef.current;
    const board = boardRef.current;

    if (!scene || !board) return undefined;

    const read = () =>
      setRoom((current) => {
        const width = board.clientWidth;
        const height = scene.clientHeight;

        return !width || (current.width === width && current.height === height)
          ? current
          : { width, height };
      });
    const observer = new ResizeObserver(read);

    read();
    observer.observe(scene);

    return () => observer.disconnect();
  }, []);

  const { zoom, count: fitting } = fitBoard(room, isPhone);
  const hasStrip = view === 'jury' && (!isPhone || hasStripOnPhone);
  const count = isPhone && hasStrip ? fitting - 1 : fitting;
  const rows = useMemo(() => previewBoardRows(view, country), [view, country]);
  const shown = useMemo(
    () => shownCodes(view, rows, count),
    [view, rows, count],
  );
  const playSound = usePreviewSounds(sounds);
  const { vote, give, reset } = usePreviewVote({
    rows,
    shown,
    boardAnimationMode: look.boardAnimationMode,
    douzePointsAnimationMode: look.douzePointsAnimationMode,
    douzeOptions: look.douzeOptions,
    isStill,
    onGiven: (points) => playSound(points, view),
  });
  const standing = useMemo(() => previewOrder(rows, 0), [rows]);
  const slots = (vote.order ?? standing).filter((code) => shown.has(code));
  const places = vote.numbered ?? standing;
  const canGive = givesPoints && view !== 'unqualified';

  // Layout effect: the old view's order never shows on the new one's rows.
  useLayoutEffect(reset, [
    reset,
    view,
    sectionKey,
    look.baseThemeYear,
    hasStrip,
  ]);

  const scaledRef = useRef<HTMLDivElement>(null);
  const [ring, setRing] = useState<Ring | null>(null);
  const target = picking?.target ?? null;
  const [firstCode] = places;
  const hasFirstColors = isColorSet(look, 'countryItem.leaderPlaceContainerBg');

  // After every change that can move the part: another look, view or size.
  useLayoutEffect(() => {
    const board = scaledRef.current;
    const part =
      board &&
      target &&
      findPart(board, target, rows, {
        firstCode,
        hasFirstColors,
        nextValue: vote.next,
      });

    if (!part) {
      setRing(null);

      return;
    }

    const box = part.element.getBoundingClientRect();
    const origin = board.getBoundingClientRect();
    const left = part.after
      ? part.after.getBoundingClientRect().right - TUCKED
      : box.left;

    setRing({
      left: (left - origin.left) / zoom - RING_GAP,
      top: (box.top - origin.top) / zoom - RING_GAP,
      width: (box.right - left) / zoom + RING_GAP * 2,
      height: box.height / zoom + RING_GAP * 2,
      borderRadius: part.after
        ? '99px'
        : getComputedStyle(part.element).borderRadius,
    });
  }, [
    target,
    rows,
    firstCode,
    hasFirstColors,
    vote.next,
    zoom,
    count,
    hasStrip,
    room,
    look,
  ]);

  const pickPart = (e: React.MouseEvent) => {
    if (!picking || !(e.target instanceof Element)) return;

    const code = e.target.closest<HTMLElement>('[data-code]')?.dataset.code;
    const row = rows.find((other) => other.code === code);

    if (!row) return;
    picking.onPick(
      targetAt(
        e.target,
        row,
        code === firstCode && row.state !== 'televoteActive' && hasFirstColors,
      ),
    );
  };
  const nextPoints = PREVIEW_POINTS[vote.next];

  const playedRef = useRef(play?.id);

  useEffect(() => {
    if (!play || play.id === playedRef.current) return undefined;

    reset();

    const timer = setTimeout(() => {
      playedRef.current = play.id;
      give(play.points);
    }, play.delayMs);

    return () => clearTimeout(timer);
  }, [play, give, reset]);

  return (
    <div className="dp-te-stage">
      {!isPhone && <PreviewViews view={view} onViewChange={onViewChange} />}
      <PreviewScene
        ref={sceneRef}
        look={look}
        className={`dp-te-scene ${canGive ? 'cursor-pointer' : ''}`}
        onClick={canGive ? () => give(12) : undefined}
      >
        {!isPhone && (
          <div className="dp-te-scene-title">
            <strong>{t('editor.preview.stage')}</strong>
            <span>{editionName(look.baseThemeYear)}</span>
          </div>
        )}
        <div ref={boardRef}>
          <div ref={scaledRef} className="relative" style={{ zoom }}>
            <div
              className={`dp-te-rows ${picking ? 'is-picking' : ''}`}
              onClick={picking && pickPart}
              data-live={vote.given ? '' : undefined}
              data-fading={vote.isFading ? '' : undefined}
              style={{ height: slots.length * ROW_STEP - ROW_GAP }}
            >
              {rows.map((row) => {
                if (!shown.has(row.code)) return null;

                const { isMine = false } = row;

                return (
                  <div
                    key={`${view}-${row.code}${isMine ? `-${vote.run}` : ''}`}
                    className="dp-te-row"
                    data-code={row.code}
                    data-mine={isMine && vote.given ? '' : undefined}
                    data-climb={isMine ? vote.climb ?? undefined : undefined}
                    style={{
                      transform: `translateY(${
                        slots.indexOf(row.code) * ROW_STEP
                      }px)`,
                    }}
                  >
                    <PreviewRow
                      look={look}
                      row={row}
                      place={places.indexOf(row.code)}
                      given={isMine ? vote.given : null}
                      isDouze={isMine && vote.isDouze}
                      moves={isMine && vote.moves}
                    />
                  </div>
                );
              })}
            </div>
            {hasStrip && (
              <div data-strip="">
                <VotingPointsInfo
                  customVotingPointsIndex={PREVIEW_POINTS.length - 1}
                  activeIndex={vote.next}
                  overrides={look.overrides}
                  themeYear={look.baseThemeYear}
                  juryActivePointsUnderline={look.juryActivePointsUnderline}
                  isRounded={look.isJuryPointsPanelRounded}
                  onPick={
                    picking
                      ? (points) =>
                          picking.onPick({
                            kind: 'extra',
                            id:
                              points === nextPoints
                                ? 'stripNext'
                                : 'stripOthers',
                            channel: 0,
                            points,
                          })
                      : canGive
                      ? give
                      : undefined
                  }
                  pickLabel={(points) =>
                    picking
                      ? t(
                          `editor.colors.extras.${
                            points === nextPoints ? 'stripNext' : 'stripOthers'
                          }`,
                        )
                      : t('editor.preview.give', { count: points })
                  }
                />
              </div>
            )}
            {ring && <div aria-hidden className="dp-te-ring" style={ring} />}
          </div>
        </div>
      </PreviewScene>
    </div>
  );
};

// The look is memoized on the throttled colours: it follows them, not every
// pointer move in the picker.
export default React.memo(EditorPreview);
