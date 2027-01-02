'use client';
import { useEffect, useMemo, useRef } from 'react';

import { dropImage, storeImage } from '../../assets/localAssets';
import {
  assetIdFromSrc,
  isAssetSrc,
  isEmptyPhoto,
} from '../../model/assetRefs';
import { Design } from '../../model/design';
import { findElement } from '../../model/elements';
import { holdAssets } from '../../storage/designsDb';

import { closePhoto, cutPhoto, openPhoto, PhotoPicture } from './cutPhoto';
import { Framing, needsNewCut, PhotoPlace } from './framing';

/** A photo the fan framed: where it came from, to frame it again. */
interface PhotoEdit {
  picture: PhotoPicture;
  framing: Framing;
  isBlackAndWhite: boolean;
  /** What was cut from it, and for which place. */
  src: string;
  place: PhotoPlace;
}

/** A place that isn't in the document while it's empty. */
export type PhotoPlaceOf = (elementId: string) => PhotoPlace | null;

/** The photos of a design's page. They outlive their fields. */
export interface PagePhotos {
  open: (source: Blob, name: string) => Promise<PhotoPicture>;
  /** Done with one, unless a photo in the design was cut from it. */
  close: (picture: PhotoPicture) => void;
  /** The original of what a field shows now. */
  find: (path: string, src: string) => PhotoEdit | undefined;
  /** Cuts and stores a photo; the field gets its `src`. */
  cut: (path: string, edit: Omit<PhotoEdit, 'src'>) => Promise<string>;
  placeOf: (elementId: string) => PhotoPlace;
  /** Start again, or another design. */
  clear: () => void;
}

interface Options {
  design: Design;
  values: ReadonlyMap<string, unknown>;
  onField: (path: string, value: unknown) => void;
  /** The node the design is drawn in. */
  nodeRef: React.RefObject<HTMLElement | null>;
  photoPlace?: PhotoPlaceOf;
  /** Shown somewhere else too (a row of "Make all"): it isn't deleted. */
  isKept?: (src: string) => boolean;
}

const SRC_PATH = /^el\.(.+)\.src$/;
const SQUARE: PhotoPlace = { w: 600, h: 600, mask: 'none', radius: 0 };

const fixedPlace = (
  { design, photoPlace }: Options,
  elementId: string,
): PhotoPlace | null => {
  const given = photoPlace?.(elementId);

  if (given) return given;
  const el = findElement(design.elements, elementId)?.el;

  return el?.type === 'image' && el.w && el.h
    ? { w: el.w, h: el.h, mask: el.mask, radius: el.radius, fit: el.fit }
    : null;
};

export function usePagePhotos(options: Options): PagePhotos {
  const latest = useRef(options);

  latest.current = options;
  const edits = useRef(new Map<string, PhotoEdit>());
  const opened = useRef(new Set<PhotoPicture>());
  /** Places as large as their picture, from when they had one. */
  const measured = useRef(new Map<string, PhotoPlace>());
  const shown = useRef(new Set<string>());
  const isGone = useRef(false);

  const drop = (src: string) => {
    if (!latest.current.isKept?.(src)) dropImage(src);
  };
  const photos = useMemo<PagePhotos>(() => {
    const close = (picture: PhotoPicture) => {
      if ([...edits.current.values()].some((e) => e.picture === picture)) {
        return;
      }
      closePhoto(picture);
      opened.current.delete(picture);
    };

    return {
      close,
      open: async (source, name) => {
        const picture = await openPhoto(source, name);

        opened.current.add(picture);

        return picture;
      },
      find: (path, src) => {
        const edit = edits.current.get(path);

        return edit?.src === src ? edit : undefined;
      },
      cut: async (path, edit) => {
        const { picture, place, framing, isBlackAndWhite } = edit;
        const src = await storeImage(
          await cutPhoto(picture, place, framing, isBlackAndWhite),
          picture.name,
        );
        const last = edits.current.get(path);

        shown.current.add(assetIdFromSrc(src));
        edits.current.set(path, { ...edit, src });
        if (last) {
          drop(last.src);
          if (last.picture !== picture) close(last.picture);
        }

        return src;
      },
      placeOf: (elementId) => {
        const fixed = fixedPlace(latest.current, elementId);

        if (fixed) return fixed;
        const el = findElement(latest.current.design.elements, elementId)?.el;
        const node = latest.current.nodeRef.current?.querySelector<HTMLElement>(
          `[data-element-id="${CSS.escape(elementId)}"]`,
        );

        // While it's empty it's as large as the see-through pixel makes it.
        if (
          el?.type === 'image' &&
          !(isEmptyPhoto(el.src) && measured.current.has(elementId)) &&
          node?.offsetWidth &&
          node.offsetHeight
        ) {
          measured.current.set(elementId, {
            w: node.offsetWidth,
            h: node.offsetHeight,
            mask: el.mask,
            radius: el.radius,
            fit: el.fit,
          });
        }

        return measured.current.get(elementId) ?? SQUARE;
      },
      clear: () => {
        edits.current.forEach((e) => drop(e.src));
        edits.current.clear();
        measured.current.clear();
        opened.current.forEach(closePhoto);
        opened.current.clear();
      },
    };
  }, []);

  // The sweep leaves what the page shows alone.
  useEffect(() => {
    isGone.current = false;
    const release = holdAssets(shown.current);
    const pictures = opened.current;

    return () => {
      isGone.current = true;
      release();
      // What was cut stays: the editor may have it now.
      pictures.forEach(closePhoto);
      pictures.clear();
    };
  }, []);

  const { design, values, photoPlace } = options;

  useEffect(() => {
    shown.current.clear();
    values.forEach((value) => {
      if (typeof value === 'string' && isAssetSrc(value)) {
        shown.current.add(assetIdFromSrc(value));
      }
    });
  }, [values]);

  // The place got another shape: the same photo is cut for it again, always
  // from how the fan framed it, so going back gives the same picture.
  useEffect(() => {
    edits.current.forEach((edit, path) => {
      const id = SRC_PATH.exec(path)?.[1];
      const place = id ? fixedPlace(latest.current, id) : null;

      if (values.get(path) !== edit.src || !place) return;
      if (!needsNewCut(edit.place, place)) return;
      edit.place = place;
      cutPhoto(edit.picture, place, edit.framing, edit.isBlackAndWhite)
        .then((cut) => storeImage(cut, edit.picture.name))
        .then((src) => {
          const isCurrent =
            !isGone.current &&
            edits.current.get(path) === edit &&
            edit.place === place &&
            latest.current.values.get(path) === edit.src;

          if (!isCurrent) {
            dropImage(src);

            return;
          }
          const last = edit.src;

          edit.src = src;
          shown.current.add(assetIdFromSrc(src));
          latest.current.onField(path, src);
          drop(last);
        })
        // The old one stays, cropped by the place.
        .catch((err) => console.error('Photo not cut again', err));
    });
  }, [design, photoPlace, values]);

  return photos;
}
