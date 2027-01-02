'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import Dialog from '@/components/common/Modal/Dialog';
import { IS_NATIVE_APP } from '@/native/platform';

interface Options {
  /** Pictures that are finished and not saved: they go with the page. */
  count: number;
  hasPhotos: boolean;
  /** What was set in the list is there the next time. */
  isKept: boolean;
  /** Making more of them ends while the question stands. */
  onAsk: () => void;
  layer?: 'profile';
}

/** Asks before finished pictures are lost; `leave` runs at once without any. */
export function useLeaveGuard({
  count,
  hasPhotos,
  isKept,
  onAsk,
  layer,
}: Options): {
  leave: (then: () => void) => void;
  question: React.ReactNode;
} {
  const t = useTranslations('graphics.all.leave');
  const [then, setThen] = useState<{ run: () => void } | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const isAsked = count > 0;

  // The tab itself: the browser's own words.
  useEffect(() => {
    if (!isAsked || IS_NATIVE_APP) return undefined;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();

    window.addEventListener('beforeunload', ask);

    return () => window.removeEventListener('beforeunload', ask);
  }, [isAsked]);

  return {
    leave: (run) => {
      if (!isAsked) {
        run();

        return;
      }
      onAsk();
      setThen({ run });
      setIsOpen(true);
    },
    question: then && (
      <Dialog
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onClosed={() => setThen(null)}
        title={t('title')}
        text={`${t('text', { count })} ${t(
          !isKept ? 'notKept' : hasPhotos ? 'photosStay' : 'again',
        )}`}
        width={440}
        overlayClassName={layer === 'profile' ? '!z-[1110]' : '!z-[1010]'}
        cancel={{ label: t('keep') }}
        secondary={{ label: t('leave'), onClick: then.run }}
      />
    ),
  };
}
