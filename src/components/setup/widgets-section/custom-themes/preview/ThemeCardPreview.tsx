import { useTranslations } from 'next-intl';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';

import { useFittedScale } from '../editor/RowPicture';

import {
  PREVIEW_VIEWS,
  previewBoardRows,
  previewOrder,
  type PreviewView,
  shownCodes,
  VIEW_LABEL_KEY,
} from './previewBoardRows';
import PreviewRows, { MIN_ZOOM, ROW_WIDTH } from './PreviewRows';
import PreviewScene, { type ThemePreviewLook } from './PreviewScene';
import { usePreviewVote } from './usePreviewVote';

import { useTabs } from '@/components/common/SegmentedTabs';
import { useReducedMotion } from '@/components/yourYear/useReducedMotion';
import { useAuthStore } from '@/state/useAuthStore';

/** One of each kind: got points, waiting (yours), the country voting. */
const ROW_COUNT = 3;

/**
 * A theme card's preview: three rows of the board over the theme's
 * background, the same ones on every card, so only the themes differ. A tap
 * gives your row a 12. The view is picked in the corner.
 */
const ThemeCardPreview: React.FC<{ look: ThemePreviewLook }> = ({ look }) => {
  const t = useTranslations('widgets.themes');
  const country = useAuthStore((s) => s.user?.country) || 'WW';
  const isStill = useReducedMotion();
  const [view, setView] = useState<PreviewView>('jury');
  const boardRef = useRef<HTMLDivElement>(null);
  const zoom = Math.min(
    1,
    Math.max(MIN_ZOOM, useFittedScale(boardRef, ROW_WIDTH) ?? 1),
  );
  const rows = useMemo(() => previewBoardRows(view, country), [view, country]);
  const shown = useMemo(() => shownCodes(view, rows, ROW_COUNT), [view, rows]);
  const standing = useMemo(() => previewOrder(rows, 0), [rows]);
  const { vote, give, reset } = usePreviewVote({
    rows,
    shown,
    boardAnimationMode: look.boardAnimationMode,
    douzePointsAnimationMode: look.douzePointsAnimationMode,
    douzeOptions: look.douzeOptions,
    isStill,
  });
  const canGive = view !== 'unqualified';
  const tabs = PREVIEW_VIEWS.map((value) => ({
    value,
    label: t(`editor.preview.short.${value}`),
  }));
  const { refs, select, onKeyDown } = useTabs(tabs, view, setView);

  // Layout effect: the old view's order never shows on the new one's rows.
  useLayoutEffect(reset, [reset, view]);

  return (
    <div className="relative h-full">
      <PreviewScene
        look={look}
        className={`dp-card-scene ${canGive ? 'cursor-pointer' : ''}`}
        onClick={canGive ? () => give(12) : undefined}
      >
        <div ref={boardRef}>
          <div style={{ zoom }}>
            <PreviewRows
              look={look}
              view={view}
              rows={rows}
              shown={shown}
              vote={vote}
              slots={(vote.order ?? standing).filter((code) => shown.has(code))}
              places={vote.numbered ?? standing}
            />
          </div>
        </div>
      </PreviewScene>
      {/* Beside the scene, not in it: it keeps the app's font. */}
      <div
        role="tablist"
        aria-label={t('previewState')}
        onKeyDown={onKeyDown}
        className="dp-card-views"
      >
        {tabs.map(({ value, label }, i) => (
          <button
            key={value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-label={t(`editor.colors.${VIEW_LABEL_KEY[value]}`)}
            aria-selected={value === view}
            tabIndex={value === view ? 0 : -1}
            onClick={() => select(value)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default React.memo(ThemeCardPreview);
