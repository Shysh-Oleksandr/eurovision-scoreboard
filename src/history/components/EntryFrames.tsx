'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';

/*
 * Where an entry opens: beside its contest on wide screens, over it on
 * phones. History's editions and the fan's own contests.
 */

/** Wide screens: the entry beside the results, rows still clickable. */
export const EntryPanelFrame: React.FC<{
  headingId: string;
  children: React.ReactNode;
}> = ({ headingId, children }) => (
  <aside
    aria-labelledby={headingId}
    className="narrow-scrollbar sticky top-4 max-h-[calc(100dvh-var(--safe-top,0px)-var(--offline-strip-h,0px)-96px)] self-start overflow-y-auto overscroll-contain rounded-[14px] border border-white/10 bg-[var(--p-900)]"
  >
    {children}
  </aside>
);

/** How far the sheet is dragged down before letting go closes it. */
const CLOSE_DRAG_PX = 90;

/** Phones: the entry as a full-height sheet over the edition. */
export const EntrySheetFrame: React.FC<{
  headingId: string;
  /** The entry that's open: another one takes the focus. */
  openKey: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ headingId, openKey, onClose, children }) => {
  const t = useTranslations('history');
  const sheetRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; y: number } | null>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    sheetRef.current?.focus({ preventScroll: true });
  }, [openKey]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', onKey);

    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const onPointerDown = (event: React.PointerEvent) => {
    // Only from the top of the sheet, so the list still scrolls.
    if ((sheetRef.current?.scrollTop ?? 0) > 0) return;
    drag.current = { start: event.clientY, y: 0 };
  };
  const onPointerMove = (event: React.PointerEvent) => {
    if (!drag.current) return;
    drag.current.y = Math.max(0, event.clientY - drag.current.start);
    setOffset(drag.current.y);
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    const { y } = drag.current;

    drag.current = null;
    setOffset(0);
    if (y > CLOSE_DRAG_PX) onClose();
  };

  return (
    <div className="fixed inset-0 z-10" role="presentation">
      <button
        type="button"
        aria-label={t('entry.close')}
        tabIndex={-1}
        className="absolute inset-0 cursor-default bg-black/50"
        onClick={onClose}
      />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={offset ? { transform: `translateY(${offset}px)` } : undefined}
        className="absolute inset-x-0 bottom-0 top-[calc(var(--safe-top,0px)+var(--offline-strip-h,0px)+52px)] overflow-y-auto overscroll-contain rounded-t-[22px] bg-[var(--p-900)] pb-[var(--safe-bottom,0px)] shadow-[0_-6px_24px_rgb(0_0_0/35%)] outline-none"
      >
        <div
          className="mx-auto mt-2 h-[5px] w-10 rounded-full bg-white/[0.16]"
          aria-hidden
        />
        {children}
      </div>
    </div>
  );
};
