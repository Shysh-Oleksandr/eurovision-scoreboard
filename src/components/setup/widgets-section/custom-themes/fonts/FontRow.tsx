import { Check, Loader2, MoreHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';

import {
  FontSelection,
  POINTS_LADDER,
  selectionFamilyCss,
  selectionLabel,
} from './fontSelection';

import { playHaptic } from '@/native/haptics';
import { useCustomFontFaces } from '@/theme/useCustomFontFaces';

/**
 * True once the row has been near the screen. Until then it draws in the
 * app's font, so a long list doesn't download every font in it.
 */
const useSeen = (ref: React.RefObject<HTMLElement | null>): boolean => {
  const [seen, setSeen] = useState(
    () => typeof IntersectionObserver === 'undefined',
  );

  useEffect(() => {
    if (seen || !ref.current) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { rootMargin: '200px' },
    );

    observer.observe(ref.current);

    return () => observer.disconnect();
  }, [seen, ref]);

  return seen;
};

interface FontRowProps {
  selection: FontSelection;
  /** Weights, who shared it, how often it was added. */
  line: string;
  selected: boolean;
  /**
   * `try`: one of a radio group, applied at once. `choose`: a button that
   * takes the font (the graphics studio's window).
   */
  mode: 'try' | 'choose';
  /** Draws these words instead of the font's name and the points. */
  sample?: string;
  isBusy?: boolean;
  onPick: () => void;
  onMenu?: (anchor: HTMLButtonElement) => void;
}

/** A font in the list: its name in itself, a line about it, the points. */
const FontRow: React.FC<FontRowProps> = ({
  selection,
  line,
  selected,
  mode,
  sample,
  isBusy = false,
  onPick,
  onMenu,
}) => {
  const t = useTranslations('widgets.themes.fonts');
  const rowRef = useRef<HTMLDivElement>(null);
  const seen = useSeen(rowRef);
  const name = selectionLabel(selection);

  useCustomFontFaces(
    seen && selection.kind === 'custom' ? selection.font : null,
  );

  const face: React.CSSProperties = seen
    ? { fontFamily: selectionFamilyCss(selection), fontSynthesis: 'none' }
    : {};

  return (
    <div
      ref={rowRef}
      className={`dp-font-row ${selected ? 'is-on' : ''} ${
        sample ? 'dp-font-row--sample' : ''
      }`}
    >
      <button
        type="button"
        {...(mode === 'try'
          ? { role: 'radio', 'aria-checked': selected }
          : { 'aria-pressed': selected })}
        aria-label={line ? `${name}. ${line}` : name}
        aria-busy={isBusy}
        disabled={isBusy}
        onClick={() => {
          if (!selected) playHaptic({ id: 'selection' });
          onPick();
        }}
        className="dp-font-pick"
      >
        <span className="min-w-0 flex-1">
          <b style={face}>{sample ?? name}</b>
          <small>
            {sample ? [name, line].filter(Boolean).join('. ') : line}
          </small>
        </span>
        {!sample && (
          <span className="dp-font-ladder" style={face}>
            {POINTS_LADDER}
          </span>
        )}
        <span className="w-5 flex-none text-accent">
          {isBusy ? (
            <Loader2 className="size-[18px] animate-spin" aria-hidden />
          ) : selected ? (
            <Check className="size-[18px]" strokeWidth={2.8} aria-hidden />
          ) : null}
        </span>
      </button>
      {onMenu ? (
        <button
          type="button"
          aria-haspopup="menu"
          aria-label={t('moreFor', { name })}
          onClick={(e) => onMenu(e.currentTarget)}
          className="dp-font-icon mr-1.5 grid size-9 flex-none place-items-center rounded-[10px]"
        >
          <MoreHorizontal className="size-[18px]" aria-hidden />
        </button>
      ) : (
        <span className="w-[42px] flex-none" />
      )}
    </div>
  );
};

export default FontRow;
