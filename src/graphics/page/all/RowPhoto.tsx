'use client';
import { ArrowLeftRight, ImageOff, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef, useState } from 'react';

import { formatBytes } from '../../assets/localAssets';
import { useImageSource } from '../../elements/ImageElement';
import { MAX_PHOTO_BYTES } from '../../model/presets';

import { labelOf } from './pictureNames';
import type { AllRow } from './useMakeAll';
import type { RowPhotos } from './useRowPhotos';

import Button from '@/components/common/Button';
import { FieldError } from '@/components/common/Field';
import { useTouchDevice } from '@/hooks/useTouchDevice';

export const PHOTO_TYPES = 'image/png,image/jpeg,image/webp';
/** What a dragged photo says it is, so nothing else is taken for one. */
const DRAG_TYPE = 'application/x-douzepoints-photo';

/** A photo without a small copy: its maker's, or one from the form. */
const LargePhoto: React.FC<{ src: string }> = ({ src }) => {
  const url = useImageSource(src);

  return url ? (
    <img src={url} alt="" draggable={false} decoding="async" />
  ) : (
    <ImageOff className="size-[18px]" aria-hidden="true" />
  );
};

interface SpotProps {
  row: AllRow;
  photos: RowPhotos;
  /** Somebody's photo looks for another row: a press gives it this one. */
  onSwapHere?: () => void;
  /** Its picture shows what happens to it. */
  onChange: () => void;
}

/**
 * A row's place for its photo: one press for a photo, and dragged onto another
 * one the two change places (with a mouse; the open row has it in words).
 */
export const PhotoSpot: React.FC<SpotProps> = ({
  row: {
    entry: { code },
    name,
  },
  photos,
  onSwapHere,
  onChange,
}) => {
  const t = useTranslations('graphics.all.photos');
  const isTouch = useTouchDevice();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isTarget, setIsTarget] = useState(false);
  const photo = photos.of(code);
  const isBusy = photos.isBusy(code);
  const isOurs = (e: React.DragEvent) =>
    e.dataTransfer.types.includes(DRAG_TYPE);

  return (
    <>
      <button
        type="button"
        className={`gfx-all-ph${photo ? ' has' : ''}${
          isTarget ? ' is-target' : ''
        }`}
        aria-label={t(onSwapHere ? 'swapHere' : photo ? 'change' : 'add', {
          name: labelOf(name),
        })}
        aria-busy={isBusy || undefined}
        draggable={!!photo && !isTouch && !onSwapHere}
        onClick={onSwapHere ?? (() => inputRef.current?.click())}
        onDragStart={(e) => {
          e.dataTransfer.setData(DRAG_TYPE, code);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragOver={(e) => {
          if (!isOurs(e)) return;
          e.preventDefault();
          setIsTarget(true);
        }}
        onDragLeave={() => setIsTarget(false)}
        onDrop={(e) => {
          if (!isOurs(e)) return;
          e.preventDefault();
          setIsTarget(false);
          photos.swap(e.dataTransfer.getData(DRAG_TYPE), code);
        }}
      >
        {isBusy ? (
          <span className="gfx-spin" />
        ) : photo?.thumb ? (
          <img src={photo.thumb} alt="" draggable={false} />
        ) : photo ? (
          <LargePhoto src={photo.src} />
        ) : (
          !onSwapHere && <Plus className="size-[18px]" aria-hidden="true" />
        )}
        {onSwapHere && (
          <span className="gfx-all-swap">
            <ArrowLeftRight className="size-[18px]" aria-hidden="true" />
          </span>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={PHOTO_TYPES}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const [file] = Array.from(e.target.files ?? []);

          e.target.value = '';
          if (!file) return;
          onChange();
          void photos.addOne(code, file);
        }}
      />
    </>
  );
};

/** What can be done with the open row's photo. */
export const PhotoActions: React.FC<{
  code: string;
  photos: RowPhotos;
  onSwap: () => void;
}> = ({ code, photos, onSwap }) => {
  const t = useTranslations('graphics.all.photos');
  const te = useTranslations('graphics.photo');
  const isBusy = photos.isBusy(code);

  return photos.of(code) ? (
    <div className="gfx-all-acts">
      <Button
        variant="quiet"
        size="sm"
        disabled={isBusy}
        onClick={() => photos.edit(code)}
      >
        {t('edit')}
      </Button>
      <Button variant="quiet" size="sm" disabled={isBusy} onClick={onSwap}>
        {t('swap')}
      </Button>
      <Button
        variant="quiet"
        size="sm"
        disabled={isBusy}
        onClick={() => photos.remove(code)}
      >
        {te('remove')}
      </Button>
    </div>
  ) : null;
};

/** What went wrong with a row's photo, also while the row is closed. */
export const PhotoProblem: React.FC<{ code: string; photos: RowPhotos }> = ({
  code,
  photos,
}) => {
  const t = useTranslations('graphics.page');
  const te = useTranslations('graphics.photo');
  const trouble = photos.troubleOf(code);

  return trouble ? (
    <div className="gfx-all-problem">
      <FieldError id={`photo-${code}-error`}>
        {trouble === 'tooLarge'
          ? t('photoTooLarge', { max: formatBytes(MAX_PHOTO_BYTES) })
          : trouble === 'unreadable'
          ? t('photoFailed')
          : te('notSaved')}
      </FieldError>
    </div>
  ) : null;
};
