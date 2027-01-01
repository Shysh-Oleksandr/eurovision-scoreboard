'use client';
import { useTranslations } from 'next-intl';
import React, { useCallback, useId, useState } from 'react';

import type { PhotoPicture } from './cutPhoto';
import { Framing, fitFraming, maxZoom, PhotoPlace, zoomTo } from './framing';
import PhotoStage from './PhotoStage';

import { FieldError } from '@/components/common/Field';
import Dialog from '@/components/common/Modal/Dialog';
import { RangeSlider } from '@/components/common/RangeSlider';
import { SwitchRow } from '@/components/common/Switch';
import { useMediaQuery } from '@/hooks/useMediaQuery';

/** What the window opens with. */
export interface PhotoDraft {
  picture: PhotoPicture;
  place: PhotoPlace;
  framing: Framing;
  isBlackAndWhite: boolean;
}

interface Props {
  isOpen: boolean;
  draft: PhotoDraft;
  isBusy: boolean;
  error?: string | null;
  onDone: (framing: Framing, isBlackAndWhite: boolean) => void;
  onClose: () => void;
  onClosed: () => void;
  returnFocusTo: () => HTMLElement | null;
}

const KEY_ZOOM = 1.15;
const SLIDER_STEPS = 100;

/** Move and zoom a photo in the shape of its place, before it goes in. */
const PhotoWindow: React.FC<Props> = ({
  isOpen,
  draft,
  isBusy,
  error,
  onDone,
  onClose,
  onClosed,
  returnFocusTo,
}) => {
  const t = useTranslations('graphics.photo');
  const id = useId();
  const isTouch = useMediaQuery('(pointer: coarse)');
  const isLow = useMediaQuery('(max-height: 559px) and (min-width: 576px)');
  const { picture, place } = draft;
  const [framing, setFraming] = useState(() =>
    fitFraming(draft.framing, picture, place),
  );
  const [isBlackAndWhite, setIsBlackAndWhite] = useState(draft.isBlackAndWhite);
  const most = maxZoom(picture, place);
  // Even steps feel even: the slider runs on the zoom's logarithm.
  const zoomAt = (step: number) => most ** (step / SLIDER_STEPS);
  const change = useCallback(
    (next: (framing: Framing) => Framing) => {
      if (!isBusy) setFraming(next);
    },
    [isBusy],
  );
  const done = () => {
    if (!isBusy) onDone(framing, isBlackAndWhite);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const isIn = e.key === '+' || e.key === '=';

    if (!isIn && e.key !== '-') return;
    e.preventDefault();
    change((f) =>
      zoomTo(f, picture, place, f.zoom * (isIn ? KEY_ZOOM : 1 / KEY_ZOOM)),
    );
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      onClosed={onClosed}
      title={t('title')}
      text={isTouch ? t('hintTouch') : t('hint')}
      width={isLow ? 680 : 560}
      overlayClassName="!z-[1110]"
      returnFocusTo={returnFocusTo}
      action={{ label: t('done'), onClick: done, isLoading: isBusy }}
    >
      {/* + and − zoom wherever the focus is. */}
      <div className="gfx-crop" onKeyDown={onKeyDown}>
        <PhotoStage
          picture={picture}
          place={place}
          framing={framing}
          isBlackAndWhite={isBlackAndWhite}
          label={t('stage')}
          onFraming={change}
          onEnter={done}
        />
        <div className="gfx-crop-tools">
          <RangeSlider
            id={`${id}-zoom`}
            label={t('zoom')}
            min={0}
            max={SLIDER_STEPS}
            value={Math.round(
              (SLIDER_STEPS * Math.log(framing.zoom)) / Math.log(most),
            )}
            delay={0}
            formatValue={() => `${Math.round(framing.zoom * 100)}%`}
            onChange={(step) =>
              change((f) => zoomTo(f, picture, place, zoomAt(step)))
            }
          />
          <SwitchRow
            label={t('blackAndWhite')}
            isOn={isBlackAndWhite}
            onChange={setIsBlackAndWhite}
          />
          {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </div>
      </div>
    </Dialog>
  );
};

export default PhotoWindow;
