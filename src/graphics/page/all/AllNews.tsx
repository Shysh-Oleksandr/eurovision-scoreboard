'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';

import type { MakeAll } from './useMakeAll';

/** For screen readers: how making them ended, not every picture. */
export const AllNews: React.FC<{ all: MakeAll }> = ({ all }) => {
  const t = useTranslations('graphics.all');
  const [said, setSaid] = useState('');
  const wasBusy = useRef(false);
  const isBusy = all.status !== 'idle';
  const rows = all.rows.filter((row) => row.isOn);
  const made = rows.filter((row) => row.status === 'ready').length;
  const failed = rows.filter((row) => row.status === 'failed').length;
  const words = all.wasStopped
    ? t('news.stopped', { made, all: rows.length })
    : failed
    ? t('news.failed', { made, all: rows.length, failed })
    : t('news.done', { count: made });

  useEffect(() => {
    if (wasBusy.current && !isBusy) setSaid(words);
    if (isBusy) setSaid('');
    wasBusy.current = isBusy;
    // Said once, as it ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBusy]);

  return (
    <span className="sr-only" role="status">
      {said}
    </span>
  );
};
