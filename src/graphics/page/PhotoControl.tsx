'use client';
import { ImageOff, ImagePlus, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useRef, useState } from 'react';

import {
  formatBytes,
  ImageTooLargeError,
  storeImage,
} from '../assets/localAssets';
import { useImageSource } from '../elements/ImageElement';
import { EMPTY_PHOTO, isEmptyPhoto } from '../model/assetRefs';
import { MAX_IMAGE_BYTES, MAX_PHOTO_BYTES } from '../model/presets';

import { Framing, START } from './photo/framing';
import PhotoWindow, { PhotoDraft } from './photo/PhotoWindow';
import type { PagePhotos } from './photo/usePagePhotos';

import Button from '@/components/common/Button';
import { FieldError } from '@/components/common/Field';
import { loadImageDataUrl } from '@/helpers/imageDataUrl';

interface Props {
  /** "Photo", "Photo 2", or what its maker called it. */
  name: string;
  /** Its field in the design, and the element it fills. */
  path: string;
  elementId: string;
  src: string;
  onSrc: (src: string) => void;
  photos: PagePhotos;
  /** Under the name, in place of "Press to change". */
  note?: string;
}

/** An open window: a new picture, or the one that's there again. */
interface Session extends PhotoDraft {
  isNew: boolean;
  /** Counts up, so every opening starts from its own draft. */
  key: number;
}

/**
 * A photo of a design: what's there now, and one press to change it. A new
 * one opens the photo window, and Edit opens it again.
 */
const PhotoControl: React.FC<Props> = ({
  name,
  path,
  elementId,
  src,
  onSrc,
  photos,
  note,
}) => {
  const t = useTranslations('graphics.page');
  const tp = useTranslations('graphics.photo');
  const url = useImageSource(src);
  const mainRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const noteId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const isEmpty = isEmptyPhoto(src);

  const frame = (next: Omit<Session, 'key' | 'place'>) => {
    setSession((last) => ({
      ...next,
      place: photos.placeOf(elementId),
      key: (last?.key ?? 0) + 1,
    }));
    setIsOpen(true);
  };
  const tooLarge = (max: number) =>
    t('photoTooLarge', { max: formatBytes(max) });

  const take = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > MAX_PHOTO_BYTES) {
      setError(tooLarge(MAX_PHOTO_BYTES));
    } else {
      setBusy(true);
      try {
        const picture = await photos.open(file, file.name);

        frame({
          picture,
          framing: START,
          isBlackAndWhite: false,
          isNew: true,
        });
      } catch {
        setError(t('photoFailed'));
      } finally {
        setBusy(false);
      }
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const edit = async () => {
    const last = photos.find(path, src);

    setError(null);
    if (last) {
      frame({
        picture: last.picture,
        framing: last.framing,
        isBlackAndWhite: last.isBlackAndWhite,
        isNew: false,
      });

      return;
    }
    if (!url) return;
    setBusy(true);
    try {
      const data = url.startsWith('data:') ? url : await loadImageDataUrl(url);
      const picture = await photos.open(
        await fetch(data).then((r) => r.blob()),
        name,
      );

      frame({ picture, framing: START, isBlackAndWhite: false, isNew: false });
    } catch {
      setError(tp('cantEdit'));
    } finally {
      setBusy(false);
    }
  };

  const done = async (framing: Framing, isBlackAndWhite: boolean) => {
    if (!session) return;
    const { picture, place, isNew } = session;

    setError(null);
    // Looked at and left as it was.
    if (
      !isNew &&
      isBlackAndWhite === session.isBlackAndWhite &&
      JSON.stringify(framing) === JSON.stringify(session.framing)
    ) {
      setIsOpen(false);

      return;
    }
    setBusy(true);
    try {
      onSrc(
        await photos
          .cut(path, { picture, place, framing, isBlackAndWhite })
          // A picture the canvas can't read goes in as it is.
          .catch((err) => {
            console.error('Photo not cut', err);
            if (!isNew) throw err;

            return storeImage(picture.blob, picture.name);
          }),
      );
      setIsOpen(false);
    } catch (err) {
      setError(
        err instanceof ImageTooLargeError
          ? tooLarge(MAX_IMAGE_BYTES)
          : tp(isNew ? 'notSaved' : 'cantEdit'),
      );
    } finally {
      setBusy(false);
    }
  };

  const message = error && (
    <FieldError id={`${noteId}-error`}>{error}</FieldError>
  );

  return (
    <div className="flex flex-col gap-1.5">
      <div className="dp-field gfx-photo">
        <button
          ref={mainRef}
          type="button"
          className="gfx-photo-main"
          aria-label={name}
          aria-describedby={noteId}
          aria-busy={busy}
          onClick={() => inputRef.current?.click()}
        >
          <span className="gfx-photo-pic">
            {isEmpty ? (
              <ImagePlus aria-hidden="true" className="size-5" />
            ) : url ? (
              <img src={url} alt="" />
            ) : (
              <ImageOff aria-hidden="true" className="size-5" />
            )}
          </span>
          <span className="gfx-photo-t">
            <b>{name}</b>
            <small id={noteId}>
              {isEmpty ? tp('add') : note ?? t('photoHint')}
            </small>
          </span>
          {busy && !isOpen ? (
            <span className="gfx-spin" />
          ) : (
            <Upload aria-hidden="true" className="size-[18px] flex-none" />
          )}
        </button>
        {!isEmpty && (
          <div className="gfx-photo-acts">
            <Button
              variant="quiet"
              size="sm"
              aria-label={`${tp('edit')}: ${name}`}
              disabled={busy || !url}
              onClick={edit}
            >
              {tp('edit')}
            </Button>
            <Button
              variant="quiet"
              size="sm"
              aria-label={`${tp('remove')}: ${name}`}
              disabled={busy}
              onClick={() => {
                setError(null);
                // Some places are as large as their picture: note it first.
                photos.placeOf(elementId);
                onSrc(EMPTY_PHOTO);
                // This button goes with the photo.
                mainRef.current?.focus({ preventScroll: true });
              }}
            >
              {tp('remove')}
            </Button>
          </div>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => take(e.target.files?.[0])}
      />
      {!isOpen && message}
      {session && (
        <PhotoWindow
          key={session.key}
          isOpen={isOpen}
          draft={session}
          isBusy={busy}
          error={isOpen ? error : null}
          onDone={done}
          onClose={() => {
            if (!busy) setIsOpen(false);
          }}
          onClosed={() => {
            photos.close(session.picture);
            setSession(null);
          }}
          returnFocusTo={() => mainRef.current}
        />
      )}
    </div>
  );
};

export default PhotoControl;
