'use client';
import { ImageOff, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useRef, useState } from 'react';

import {
  formatBytes,
  ImageTooLargeError,
  storeUploadedImage,
} from '../assets/localAssets';
import { useImageSource } from '../elements/ImageElement';
import { MAX_IMAGE_BYTES } from '../model/presets';

import { FieldError } from '@/components/common/Field';

interface Props {
  /** "Photo", "Photo 2", or what its maker called it. */
  name: string;
  src: string;
  onSrc: (src: string) => void;
  /** Under the name, in place of "Press to change". */
  note?: string;
}

/** A picture of a design: what's there now, and one press to change it. */
const PhotoControl: React.FC<Props> = ({ name, src, onSrc, note }) => {
  const t = useTranslations('graphics.page');
  const url = useImageSource(src);
  const inputRef = useRef<HTMLInputElement>(null);
  const noteId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const take = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onSrc(await storeUploadedImage(file));
    } catch (err) {
      setError(
        err instanceof ImageTooLargeError
          ? t('photoTooLarge', { max: formatBytes(MAX_IMAGE_BYTES) })
          : t('photoFailed'),
      );
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        className="dp-field gfx-photo"
        aria-label={name}
        aria-describedby={noteId}
        aria-busy={busy}
        onClick={() => inputRef.current?.click()}
      >
        <span className="gfx-photo-pic">
          {url ? <img src={url} alt="" /> : <ImageOff className="size-5" />}
        </span>
        <span className="gfx-photo-t">
          <b>{name}</b>
          <small id={noteId}>{note ?? t('photoHint')}</small>
        </span>
        {busy ? (
          <span className="gfx-spin" />
        ) : (
          <Upload aria-hidden="true" className="size-[18px] flex-none" />
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => take(e.target.files?.[0])}
      />
      {error && <FieldError id={`${noteId}-error`}>{error}</FieldError>}
    </div>
  );
};

export default PhotoControl;
