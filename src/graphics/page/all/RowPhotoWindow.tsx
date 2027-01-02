'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import PhotoWindow from '../photo/PhotoWindow';

import type { RowPhotos } from './useRowPhotos';

/** The photo window for a row's photo, as it is in the row now. */
const RowPhotoWindow: React.FC<{ photos: RowPhotos }> = ({ photos }) => {
  const t = useTranslations('graphics.photo');
  const { draft, isCutting } = photos;
  const [isOpen, setIsOpen] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    setIsOpen(!!draft);
    setHasFailed(false);
  }, [draft]);

  return draft ? (
    <PhotoWindow
      key={draft.key}
      isOpen={isOpen}
      draft={draft}
      isBusy={isCutting}
      error={hasFailed ? t('cantEdit') : null}
      onDone={async (framing, isBlackAndWhite) => {
        if (await photos.finishEdit(framing, isBlackAndWhite)) setIsOpen(false);
        else setHasFailed(true);
      }}
      onClose={() => {
        if (!isCutting) setIsOpen(false);
      }}
      onClosed={photos.closeEdit}
      returnFocusTo={() =>
        document.querySelector<HTMLElement>('.is-open .gfx-all-main')
      }
    />
  ) : null;
};

export default RowPhotoWindow;
