'use client';
import { useEffect, useRef, useState } from 'react';

import { dropImage, holdImage, loadAsset } from '../../assets/localAssets';
import { assetIdFromSrc, isAssetSrc } from '../../model/assetRefs';
import { MAX_PHOTO_BYTES } from '../../model/presets';
import { holdAssets } from '../../storage/designsDb';
import { closePhoto, cutPhoto, openPhoto } from '../photo/cutPhoto';
import { Framing, PhotoPlace, START } from '../photo/framing';
import type { PhotoDraft } from '../photo/PhotoWindow';

import { matchPhotos } from './matchPhotos';
import { changePhoto, photoOf, RowPhoto, swapPhotos } from './rows';
import { smallCopy } from './smallCopy';
import type { MakeAll } from './useMakeAll';

import { getCanonicalCountry } from '@/data/countries/entryOverrides';
import { loadImageDataUrl } from '@/helpers/imageDataUrl';
import { noteCrumb } from '@/native/crashWatch/crumbs';

/** Faces are in the upper half of a tall photo. */
const HIGH: Framing = { ...START, y: 0.28 };
/** As wide as a row's place on a sharp screen. */
const THUMB_WIDTH = 186;

export type PhotoTrouble = 'tooLarge' | 'unreadable' | 'notSaved';

/** What adding many did, until something else happens. */
export interface PhotosAdded {
  count: number;
  byName: number;
  /** More than there were places. */
  left: number;
}

export interface RowPhotos {
  of: (code: string) => RowPhoto | null;
  isBusy: (code: string) => boolean;
  troubleOf: (code: string) => PhotoTrouble | undefined;
  added: PhotosAdded | null;
  addMany: (files: readonly File[]) => Promise<void>;
  addOne: (code: string, file: File) => Promise<void>;
  remove: (code: string) => void;
  swap: (a: string, b: string) => void;
  /** The photo window, with a row's photo in it. */
  draft: (PhotoDraft & { code: string; key: number }) | null;
  edit: (code: string) => Promise<void>;
  finishEdit: (framing: Framing, isBlackAndWhite: boolean) => Promise<boolean>;
  closeEdit: () => void;
  isCutting: boolean;
}

interface Options {
  all: MakeAll;
  /** The place a photo is cut for, as it is now. */
  placeOf: (elementId: string) => PhotoPlace;
  /** The form has this one too: it stays when its row lets it go. */
  isInForm: (src: string) => boolean;
}

/** The rows' own photos: framed without asking, one at a time. */
export function useRowPhotos({ all, placeOf, isInForm }: Options): RowPhotos {
  const { choices, makersCode, makersPhoto, photoId, update } = all;
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [trouble, setTrouble] = useState<
    Readonly<Record<string, PhotoTrouble>>
  >({});
  const [added, setAdded] = useState<PhotosAdded | null>(null);
  const [draft, setDraft] = useState<RowPhotos['draft']>(null);
  const [isCutting, setIsCutting] = useState(false);
  const latest = useRef({ choices, isInForm, placeOf });

  latest.current = { choices, isInForm, placeOf };

  // The sweep of unused pictures leaves the rows' alone.
  const held = useRef(new Set<string>());

  useEffect(() => holdAssets(held.current), []);
  useEffect(() => {
    held.current.clear();
    Object.values(choices.photos).forEach(({ src }) => {
      if (isAssetSrc(src)) held.current.add(assetIdFromSrc(src));
    });
  }, [choices.photos]);

  // What was said about adding them is over once the list is left.
  const isAway = all.view === 'form';

  useEffect(() => {
    if (!isAway) return;
    setAdded(null);
    setTrouble({});
  }, [isAway]);

  const of = (code: string) =>
    photoOf({ choices, makersCode }, makersPhoto, code);
  /** Lets a stored photo go, unless another row or the form shows it. */
  const drop = (src: string | undefined) => {
    const now = latest.current;

    if (!src || now.isInForm(src)) return;
    const rows = Object.values(now.choices.photos).filter((p) => p.src === src);

    if (rows.length <= 1) dropImage(src);
  };
  const put = (code: string, photo: RowPhoto | null) => {
    drop(latest.current.choices.photos[code]?.src);
    update((c) => changePhoto(c, makersCode, code, photo));
  };
  const setTroubleOf = (code: string, what: PhotoTrouble | null) =>
    setTrouble((before) => {
      const next = { ...before };

      if (what) next[code] = what;
      else delete next[code];

      return next;
    });
  /** Cuts, stores and shows one; the original goes at once. */
  const take = async (code: string, file: File): Promise<boolean> => {
    if (!photoId) return false;
    if (file.size > MAX_PHOTO_BYTES) {
      setTroubleOf(code, 'tooLarge');

      return false;
    }
    const picture = await openPhoto(file, file.name).catch(() => null);

    if (!picture) {
      setTroubleOf(code, 'unreadable');

      return false;
    }
    try {
      const cut = await cutPhoto(
        picture,
        latest.current.placeOf(photoId),
        HIGH,
        false,
      );
      const thumb = await smallCopy(cut, THUMB_WIDTH);

      const { src, isStored } = await holdImage(cut, file.name);

      if (!isStored) all.noteUnstored();
      put(code, { src, thumb });
      setTroubleOf(code, null);

      return true;
    } catch (err) {
      console.error('Photo not added', err);
      setTroubleOf(code, 'notSaved');

      return false;
    } finally {
      closePhoto(picture);
      // Its pixels, 50 MB of a phone's photo, go with the address.
      picture.image.removeAttribute('src');
    }
  };
  const during = async (
    codes: readonly string[],
    work: () => Promise<void>,
  ) => {
    setBusy((before) => new Set([...before, ...codes]));
    try {
      await work();
    } finally {
      setBusy((before) => {
        const next = new Set(before);

        codes.forEach((code) => next.delete(code));

        return next;
      });
    }
  };

  return {
    of,
    isBusy: (code) => busy.has(code),
    troubleOf: (code) => trouble[code],
    added,
    addMany: async (files) => {
      const entries = all.rows.filter((r) => r.isOn).map((r) => r.entry);
      const matches = matchPhotos(
        files.map((f) => f.name),
        entries,
        ({ code, name }) => {
          const usual = getCanonicalCountry(code)?.name;

          return usual && usual !== name ? [usual] : [];
        },
        (code) => !of(code),
      );
      const jobs = files.flatMap((file, i) => {
        const match = matches[i];

        return match ? [{ ...match, file }] : [];
      });
      let count = 0;
      let byName = 0;

      noteCrumb(`photos:${files.length}`);
      setAdded(null);
      await during(
        jobs.map((job) => job.code),
        async () => {
          // One after the other: each holds its photo's pixels while it's cut.
          for (const { code, isByName, file } of jobs) {
            // eslint-disable-next-line no-await-in-loop
            const isIn = await take(code, file);

            if (isIn) count += 1;
            if (isIn && isByName) byName += 1;
            setBusy((before) => {
              const next = new Set(before);

              next.delete(code);

              return next;
            });
          }
        },
      );
      setAdded({
        count,
        byName,
        left: files.length - jobs.length,
      });
    },
    addOne: async (code, file) => {
      setAdded(null);
      await during([code], async () => void (await take(code, file)));
    },
    remove: (code) => {
      setTroubleOf(code, null);
      put(code, null);
    },
    swap: (a, b) => {
      if (a === b) return;
      setAdded(null);
      update((c) => swapPhotos(c, makersCode, makersPhoto, a, b));
    },
    draft,
    edit: async (code) => {
      const photo = of(code);

      if (!photo || !photoId) return;
      await during([code], async () => {
        try {
          const data = isAssetSrc(photo.src)
            ? await loadAsset(assetIdFromSrc(photo.src))
            : await loadImageDataUrl(photo.src);

          if (!data) throw new Error('photo-gone');
          const picture = await openPhoto(
            await (await fetch(data)).blob(),
            code,
          );

          setDraft((last) => ({
            code,
            picture,
            place: placeOf(photoId),
            framing: START,
            isBlackAndWhite: false,
            key: (last?.key ?? 0) + 1,
          }));
        } catch (err) {
          console.error('Photo not opened', err);
          setTroubleOf(code, 'unreadable');
        }
      });
    },
    finishEdit: async (framing, isBlackAndWhite) => {
      if (!draft) return true;
      if (!isBlackAndWhite && JSON.stringify(framing) === JSON.stringify(START))
        return true;
      setIsCutting(true);
      try {
        const cut = await cutPhoto(
          draft.picture,
          draft.place,
          framing,
          isBlackAndWhite,
        );
        const thumb = await smallCopy(cut, THUMB_WIDTH);

        const { src, isStored } = await holdImage(cut, draft.code);

        if (!isStored) all.noteUnstored();
        put(draft.code, { src, thumb });

        return true;
      } catch (err) {
        console.error('Photo not cut', err);

        return false;
      } finally {
        setIsCutting(false);
      }
    },
    closeEdit: () => {
      if (draft) closePhoto(draft.picture);
      setDraft(null);
    },
    isCutting,
  };
}
