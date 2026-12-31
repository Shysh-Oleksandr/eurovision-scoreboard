import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { usePreviewLook } from '../editor/PreviewLook';
import { previewFontStyle } from '../preview/PreviewScene';
import ThemePreviewBoard from '../preview/ThemePreviewBoard';

import type { FontFact } from './fontFacts';
import type { FontSlot } from './themeFonts';
import { useFontText } from './useFontText';

interface FontPreviewProps {
  /** The slot being changed: phones have room for its piece only. */
  slot: FontSlot;
  facts: FontFact[];
  compact?: boolean;
}

/**
 * Both fonts where they're used: the rows of a scoreboard, and a piece of
 * the interface. Under them, what's worth knowing about the open slot's font.
 */
const FontPreview: React.FC<FontPreviewProps> = ({
  slot,
  facts,
  compact = false,
}) => {
  const t = useTranslations('widgets.themes.fonts');
  const text = useFontText();
  const look = usePreviewLook();
  const fontStyle = useMemo(() => previewFontStyle(look.fonts), [look.fonts]);

  const board = (
    <ThemePreviewBoard
      look={look}
      count={compact ? 2 : 5}
      withPoints={!compact}
      className={compact ? '!px-2.5 !py-2.5' : ''}
    />
  );
  const piece = (
    <div className="dp-font-piece" style={fontStyle} aria-hidden>
      <strong>{t('previewContest')}</strong>
      <span>{t('previewStage')}</span>
      <div>
        <i className="dp-font-piece-btn is-cta">{t('previewStart')}</i>
        <i className="dp-font-piece-btn">{t('previewEdit')}</i>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col">
      {compact ? (
        slot === 'ui' ? (
          piece
        ) : (
          board
        )
      ) : (
        <>
          <h4 className="pb-1.5 pl-0.5 text-[12.5px] font-semibold text-white/75">
            {t('slots.scoreboard')}
          </h4>
          {board}
          <h4 className="pb-1.5 pl-0.5 pt-3.5 text-[12.5px] font-semibold text-white/75">
            {t('slots.ui')}
          </h4>
          {piece}
        </>
      )}
      <div
        aria-live="polite"
        className={`px-0.5 font-medium text-white/75 ${
          compact
            ? 'pt-2 text-[12.5px] leading-[1.4]'
            : 'pt-3 text-[13px] leading-[1.5]'
        }`}
      >
        {facts.map((fact) => (
          <p
            key={fact.kind}
            className={
              fact.kind === 'gone' || fact.kind === 'full'
                ? 'dp-font-problem'
                : 'pb-1'
            }
          >
            {text.fact(fact)}
          </p>
        ))}
      </div>
    </div>
  );
};

export default React.memo(FontPreview);
