'use client';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';

import { useWinnerScene } from './useWinnerScene';
import WinnerRow from './WinnerRow';

import WinnerBrandMark from '@/brandMark/WinnerBrandMark';
import Button from '@/components/common/Button';
import { useReducedMotion } from '@/components/yourYear/useReducedMotion';
import { useBackHandler } from '@/hooks/useBackHandler';
import { Country } from '@/models';
import type { WinnerPopupStyle } from '@/state/generalStore';

/** `dp-winner` fades out over this (styles.css). */
export const WINNER_CLOSE_MS = 280;

interface WinnerPopupProps {
  country: Country;
  popupStyle: WinnerPopupStyle;
  /** The lines under the name: what was won, the song. */
  children: React.ReactNode;
  actions?: React.ReactNode;
  isClosing: boolean;
  onClose: () => void;
  /**
   * `board`: over the simulation, with the confetti between the dimmed board
   * and the winner. `settings`: the settings' preview, over the modal.
   */
  over?: 'board' | 'settings';
}

/**
 * The winner over the dimmed board, no card around it: a flag raised on a
 * pole, or the winner's own board row with the flag behind it
 * (docs/winner-popup.md).
 */
const WinnerPopup = ({
  country,
  popupStyle,
  children,
  actions,
  isClosing,
  onClose,
  over = 'board',
}: WinnerPopupProps) => {
  const t = useTranslations('common');
  const titleId = useId();
  const reducedMotion = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const swing = useRef<HTMLDivElement>(null);
  const pole = useRef<HTMLDivElement>(null);
  const flagBox = useRef<HTMLDivElement>(null);
  const flag = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const refs = useMemo(
    () => ({ stage, swing, pole, flagBox, flag, canvas, row, text }),
    [],
  );
  const dialog = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  onCloseRef.current = onClose;

  useWinnerScene(refs, {
    country,
    popupStyle,
    reducedMotion,
    fromBoard: over === 'board',
    isClosing,
  });

  useBackHandler(!isClosing, onClose);

  useEffect(() => {
    const before = document.activeElement;

    dialog.current?.focus({ preventScroll: true });

    // Captured: the settings under the preview stay open.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onCloseRef.current();
    };

    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      if (before instanceof HTMLElement && before.isConnected)
        before.focus({ preventScroll: true });
    };
  }, []);

  const cloth = (
    <canvas ref={canvas} aria-hidden="true" className="absolute block" />
  );
  const isRow = popupStyle === 'row';

  return createPortal(
    <>
      <div
        className="dp-winner-scrim"
        data-over={over}
        data-closing={isClosing || undefined}
      />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="dp-winner dp-flat"
        data-over={over}
        data-popup-style={popupStyle}
        data-closing={isClosing || undefined}
        onClick={(event) => {
          // Anywhere but the words and buttons.
          if (!text.current?.contains(event.target as Node)) onClose();
        }}
      >
        <div ref={stage} className="dp-winner-stage">
          {isRow ? (
            <>
              <div ref={flagBox} className="dp-winner-hoist">
                <div ref={flag} className="dp-winner-hoisted">
                  {cloth}
                </div>
              </div>
              <div ref={row} className="dp-winner-row">
                <WinnerRow country={country} />
              </div>
            </>
          ) : (
            <div ref={swing} className="absolute inset-0">
              <div ref={pole} className="dp-winner-pole" />
              <div ref={flagBox} className="absolute">
                {cloth}
              </div>
            </div>
          )}
          <div ref={text} className="dp-winner-text">
            <h1
              id={titleId}
              className={isRow ? 'sr-only' : 'dp-winner-name'}
              data-long={country.name.length > 18 || undefined}
            >
              {country.name}
            </h1>
            {children}
            {actions}
          </div>
          <Button
            variant="surface"
            size="lg"
            className="dp-winner-close w-[46px] !px-0 justify-center"
            aria-label={t('close')}
            Icon={<X className="size-5" />}
            onClick={(event) => {
              event.stopPropagation();
              onClose();
            }}
          />
        </div>
      </div>
      {/* After the dialog: it measures the close button to keep clear. */}
      {over === 'board' && <WinnerBrandMark isClosing={isClosing} />}
    </>,
    document.body,
  );
};

export default WinnerPopup;
