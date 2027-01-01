'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import { PresentRow, SpeedSlider } from './controls';
import {
  ChoiceAndPresent,
  QualifierChoiceInline,
  useQualifierChoice,
} from './QualifierChoiceControls';
import {
  QualifiedList,
  QualifierHint,
  QualifierRandomGroup,
  QualifierResultsActions,
  QualifierWindow,
} from './QualifierParts';
import { useQualifiers } from './useQualifiers';
import { COLUMN_PART, WINDOW_CLASS, WINDOW_FRAME_CLASS } from './VotingColumn';

import { useGeneralStore } from '@/state/generalStore';

/** Compact: the window at its 2:1 minimum, so the list shows under it. */
const COMPACT_WINDOW_CLASS = 'aspect-[2/1]';

/**
 * Desktop, Pick qualifiers mode: the column next to the board. The window
 * shows the latest qualifier (the split screen's candidates while it shows),
 * then "Qualified for the Grand Final" as numbered places, At random, and
 * Present pinned at the bottom, as in the standard mode's column. Once the
 * stage is over: the qualifiers' flags, the full list, Share and Continue.
 * Compact (a phone on its side): the same, scrolling inside the short
 * column (the window keeps its 2:1 minimum: the split screen's candidates
 * are tapped there).
 */
const QualifiersColumn = ({
  isPresenting,
  compact = false,
  onShare,
}: {
  isPresenting: boolean;
  compact?: boolean;
  onShare: () => void;
}) => {
  const panelClass = `dp-sim-panel flex min-h-0 flex-1 flex-col rounded-[16px] ${
    compact ? 'overflow-y-auto overscroll-contain' : 'overflow-hidden'
  }`;
  const t = useTranslations('simulation.view');
  const q = useQualifiers();
  const hasChoice = useQualifierChoice() !== null && !compact;
  const presentationModeEnabled = useGeneralStore(
    (state) => state.settings.presentationModeEnabled,
  );

  if (q.isOver) {
    return (
      <aside aria-label={t('votingControls')} className={panelClass}>
        <QualifierWindow
          q={q}
          windowClassName={compact ? COMPACT_WINDOW_CLASS : WINDOW_CLASS}
        />
        <div className="flex flex-col gap-4 p-4">
          <QualifiedList q={q} />
          <QualifierResultsActions onShare={onShare} />
        </div>
      </aside>
    );
  }

  let footer: React.ReactNode = null;

  if (isPresenting) {
    footer = (
      <>
        <SpeedSlider />
        <div className="h-px bg-hair" />
        <PresentRow isPresenting withJuryOptions={false} />
      </>
    );
  } else if (presentationModeEnabled || hasChoice) {
    footer = (
      <ChoiceAndPresent
        withChoice={!compact}
        withPresent={presentationModeEnabled}
      />
    );
  }

  return (
    <aside aria-label={t('votingControls')} className={panelClass}>
      <QualifierWindow
        q={q}
        className={compact ? 'flex-none' : WINDOW_FRAME_CLASS}
        windowClassName={compact ? COMPACT_WINDOW_CLASS : WINDOW_CLASS}
      />
      <div {...COLUMN_PART} className="flex flex-none flex-col gap-3.5 p-4">
        {!isPresenting && <QualifierHint />}
        {!isPresenting && compact && <QualifierChoiceInline />}
        <QualifiedList q={q} />
        {!isPresenting && <QualifierRandomGroup q={q} />}
      </div>
      <div className="min-h-4 flex-1" />
      {footer && (
        <div
          {...COLUMN_PART}
          className="flex flex-none flex-col gap-3.5 px-4 pb-4"
        >
          {footer}
        </div>
      )}
    </aside>
  );
};

export default QualifiersColumn;
