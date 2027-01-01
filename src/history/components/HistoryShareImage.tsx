'use client';
import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import type { HistoryImage } from './historyShare';

import {
  FormatShape,
  ShareGroup,
  ShareSegmented,
} from '@/components/simulation/share/controls';
import ShareImageModal from '@/components/simulation/share/ShareImageModal';
import { ShareImageAspectRatio } from '@/state/generalStore';

const EXPORT_OPTIONS = { scale: 2, format: 'jpeg' as const, quality: 0.9 };

/**
 * History's share window (docs/history.md §12): the image of a country, two
 * countries or one of the records, with its format as the one option and the
 * page's link. Above History's layer (z-index 1004).
 */
const HistoryShareImage: React.FC<{
  image: HistoryImage;
  /** The page's link; none for the fan's own pages, which nobody else can open. */
  url?: string;
  /** History is over a fan's profile (`openHistory`), so this is higher too. */
  onTop?: boolean;
  onClose: () => void;
}> = ({ image, url, onTop = false, onClose }) => {
  const t = useTranslations('history.share');
  const ts = useTranslations('share');
  const [aspectRatio, setAspectRatio] = useState(
    ShareImageAspectRatio.LANDSCAPE,
  );
  const design = useMemo(() => image.design(aspectRatio), [image, aspectRatio]);
  const fileName = `${image.name} - DouzePoints.app`;

  return (
    <ShareImageModal
      isOpen
      onClose={onClose}
      title={t('title')}
      caption={image.name}
      overlayClassName={onTop ? '!z-[1105]' : '!z-[1005]'}
      design={design}
      contentKey={image}
      data={{ binding: design.data }}
      exportOptions={EXPORT_OPTIONS}
      primaryOptions={
        <ShareGroup label={ts('format')}>
          <ShareSegmented
            ariaLabel={ts('format')}
            value={aspectRatio}
            onChange={setAspectRatio}
            options={[
              {
                value: ShareImageAspectRatio.LANDSCAPE,
                label: ts('formatWide'),
                icon: <FormatShape kind="wide" />,
              },
              {
                value: ShareImageAspectRatio.SQUARE,
                label: ts('formatSquare'),
                icon: <FormatShape kind="square" />,
              },
              {
                value: ShareImageAspectRatio.PORTRAIT,
                label: ts('formatTall'),
                icon: <FormatShape kind="tall" />,
              },
            ]}
          />
        </ShareGroup>
      }
      link={url}
      saveFileName={() => `${fileName} - ${Date.now()}.jpg`}
      share={{ fileName: `${fileName}.jpg`, title: image.name, url }}
    />
  );
};

export default HistoryShareImage;
