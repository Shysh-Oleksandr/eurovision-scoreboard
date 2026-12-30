import { ChevronDown, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';

import {
  type ColorGroupId,
  PREVIEW_VIEW_OF_COLOR_GROUP,
  PREVIEW_VIEWS,
  type PreviewView,
} from './previewBoardRows';
import ThemePreviewBoard, { type ThemePreviewLook } from './ThemePreviewBoard';

import Button from '@/components/common/Button';
import SegmentedTabs from '@/components/common/SegmentedTabs';
import { douzeDurationScale } from '@/douze/options';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';

const VIEW_LABEL_KEY = {
  jury: 'jury',
  televote: 'televoteUnfinished',
  unqualified: 'unqualified',
} as const satisfies Record<PreviewView, string>;

const VIEWS_STEPS = [
  { views: 'full' },
  { views: 'small' },
  { views: 'scroll' },
] as const;

const WELL = { targets: '[role="tablist"]' };

interface ThemeEditorPreviewProps {
  look: ThemePreviewLook;
  /** Phones: three rows and no buttons, and it folds away. */
  compact?: boolean;
  /** The Colors tab's open group; opening one shows the view that has it. */
  colorGroup?: ColorGroupId | null;
  /** Phones have room for the jury's points only while they matter. */
  showPointsOnPhone?: boolean;
  /** Phones, the Sound tab: nothing here changes, so it's folded until opened. */
  isFoldedAtFirst?: boolean;
  /** Gives the row a 12 whenever it changes: the animation was changed. */
  replayDouzeKey: number;
}

type Given = { total: number; last: number };

/**
 * The theme editor's preview: five rows of the board in three views, with
 * points to give to the viewer's own row (a tap on the board gives 12).
 */
const ThemeEditorPreview: React.FC<ThemeEditorPreviewProps> = ({
  look,
  compact = false,
  colorGroup = null,
  showPointsOnPhone = false,
  isFoldedAtFirst = false,
  replayDouzeKey,
}) => {
  const t = useTranslations('widgets.themes');
  const titleId = useId();
  const [view, setView] = useState<PreviewView>('jury');
  const [given, setGiven] = useState<Given | null>(null);
  const [showDouzePoints, setShowDouzePoints] = useState(false);
  // Two of them, so folding it on the Sound tab leaves the other tabs alone.
  const [isOpenElsewhere, setIsOpenElsewhere] = useState(true);
  const [isOpenOnSound, setIsOpenOnSound] = useState(false);
  const [isOpen, setIsOpen] = isFoldedAtFirst
    ? [isOpenOnSound, setIsOpenOnSound]
    : [isOpenElsewhere, setIsOpenElsewhere];
  const douzeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const viewsRef = useRef<HTMLDivElement>(null);
  const viewsStep = useFitStep(viewsRef, VIEWS_STEPS, WELL);

  const changeView = useCallback((next: PreviewView) => {
    clearTimeout(douzeTimer.current);
    setView(next);
    setGiven(null);
    setShowDouzePoints(false);
  }, []);

  useEffect(() => {
    if (colorGroup) changeView(PREVIEW_VIEW_OF_COLOR_GROUP[colorGroup]);
  }, [colorGroup, changeView]);

  const give = (points: number) => {
    setGiven((prev) => ({ total: (prev?.total ?? 0) + points, last: points }));
    if (points !== 12) return;

    setShowDouzePoints(true);
    // A newer 12 keeps the animation up for its own run.
    clearTimeout(douzeTimer.current);
    douzeTimer.current = setTimeout(
      () => setShowDouzePoints(false),
      3000 * douzeDurationScale(look.douzeOptions),
    );
  };

  useEffect(() => () => clearTimeout(douzeTimer.current), []);

  // Every change to the animation's options plays it again, so the change is
  // seen in motion: once the changes settle, not on each one.
  const replayedKey = useRef(replayDouzeKey);
  const giveRef = useRef(give);

  giveRef.current = give;
  useEffect(() => {
    if (replayDouzeKey === replayedKey.current) return undefined;

    changeView('jury');

    const timer = setTimeout(() => {
      replayedKey.current = replayDouzeKey;
      giveRef.current(12);
    }, 350);

    return () => clearTimeout(timer);
  }, [replayDouzeKey, changeView]);

  const canGive = view !== 'unqualified';
  const pointsForRow = compact && view === 'jury' && showPointsOnPhone;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-1.5">
        <span id={titleId} className="sr-only">
          {t('previewState')}
        </span>
        <div
          ref={viewsRef}
          className="dp-preview-views"
          {...fitStepAttributes(VIEWS_STEPS[viewsStep])}
        >
          <SegmentedTabs
            className="flex"
            tabs={PREVIEW_VIEWS.map((value) => ({
              value,
              label: t(`previewCountryItemStates.${VIEW_LABEL_KEY[value]}`),
            }))}
            value={view}
            onChange={(next) => {
              changeView(next);
              setIsOpen(true);
            }}
            ariaLabelledBy={titleId}
          />
        </div>
        {compact && (
          <button
            type="button"
            onClick={() => setIsOpen((open) => !open)}
            aria-expanded={isOpen}
            aria-label={isOpen ? t('hidePreview') : t('showPreview')}
            className="dp-font-icon grid size-10 flex-none place-items-center rounded-[10px]"
          >
            <ChevronDown
              className={`size-[18px] transition-transform ${
                isOpen ? 'rotate-180' : ''
              }`}
              aria-hidden
            />
          </button>
        )}
      </div>

      {(!compact || isOpen) && (
        <ThemePreviewBoard
          look={look}
          view={view}
          count={compact ? (pointsForRow ? 2 : 3) : 5}
          withPoints={view === 'jury' && (!compact || pointsForRow)}
          given={given}
          showDouzePoints={showDouzePoints}
          onClick={canGive ? () => give(12) : undefined}
          className={compact ? '!px-2.5 !py-2.5' : ''}
        />
      )}

      {!compact && (
        <div className="flex gap-2">
          <Button
            variant="surface"
            size="md"
            onClick={() => give(1)}
            disabled={!canGive}
          >
            1 {t('points', { count: 1 })}
          </Button>
          <Button
            variant="surface"
            size="md"
            onClick={() => give(12)}
            disabled={!canGive}
          >
            12 {t('points', { count: 12 })}
          </Button>
          <Button
            variant="surface"
            size="md"
            className="dp-act--quiet"
            onClick={() => changeView(view)}
            aria-label={t('startAgain')}
            title={t('startAgain')}
            Icon={<RotateCcw className="size-[17px]" aria-hidden />}
          />
        </div>
      )}
    </div>
  );
};

// All props are primitives or the memoized look, so it follows the
// throttled colours, not every pointer move on a swatch.
export default React.memo(ThemeEditorPreview);
