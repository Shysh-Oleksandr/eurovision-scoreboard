'use client';
import { useEffect, useRef, useState } from 'react';

import { fileSafe, pictureFile } from './pictureNames';
import type { AllRow } from './useMakeAll';

import {
  SavedFile,
  saveFiles,
  SaveManyWay,
  saveManyWay,
  shareFiles,
} from '@/helpers/fileActions';
import { askForReviewSoon } from '@/native/review';

/** How saving them together ended, until something else happens. */
export type SaveEnd =
  | { kind: 'zip'; fileName: string }
  | { kind: 'downloaded' }
  | { kind: 'gallery' }
  | { kind: 'shared'; toPhotos?: boolean }
  /** Some are saved, and the phone took no more. */
  | { kind: 'partly'; isFull: boolean }
  | { kind: 'failed' };

export interface SaveAll {
  /** Where they go here; null until it's known. */
  way: SaveManyWay | null;
  isBusy: boolean;
  /** How many are saved so far, where that's one by one. */
  count: number | null;
  total: number;
  end: SaveEnd | null;
  /** Saved as they are now. */
  isSaved: (row: AllRow) => boolean;
  save: (rows: readonly AllRow[]) => void;
  share: (rows: readonly AllRow[]) => void;
  stop: () => void;
  /** One was saved on its own. */
  noteSaved: (row: AllRow) => void;
  /** Away from it: the next time they can be saved again. */
  forgetEnd: () => void;
}

const filesOf = (rows: readonly AllRow[]): SavedFile[] =>
  rows.flatMap(({ name, picture }) =>
    picture
      ? [{ name: pictureFile(name), blob: picture.blob, crc: picture.crc }]
      : [],
  );

/** Saves the finished pictures together, wherever the app runs. */
export function useSaveAll(
  title: string,
  /** More are being made: what was said about the last ones is over. */
  isMaking: boolean,
): SaveAll {
  /** Code → what its saved picture was made from. */
  const [saved, setSaved] = useState<ReadonlyMap<string, string>>(new Map());
  const [isBusy, setIsBusy] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [end, setEnd] = useState<SaveEnd | null>(null);
  const [way, setWay] = useState<SaveManyWay | null>(null);
  const isStopped = useRef(false);

  useEffect(() => {
    // One small picture stands for all of them.
    const sample = new Blob(['a'], { type: 'image/png' });

    saveManyWay([{ name: 'a.png', blob: sample, crc: 0 }]).then(setWay);
  }, []);

  useEffect(() => {
    if (isMaking) setEnd(null);
  }, [isMaking]);

  const isSaved = ({ entry, picture }: AllRow) =>
    !!picture && saved.get(entry.code) === picture.key;
  const note = (rows: readonly AllRow[]) =>
    setSaved((before) => {
      const next = new Map(before);

      rows.forEach(({ entry, picture }) => {
        if (picture) next.set(entry.code, picture.key);
      });

      return next;
    });
  const during = async (work: () => Promise<void>) => {
    if (isBusy) return;
    isStopped.current = false;
    setIsBusy(true);
    setEnd(null);
    try {
      await work();
    } catch (err) {
      console.error('Pictures not saved', err);
      setEnd({ kind: 'failed' });
    } finally {
      setIsBusy(false);
      setCount(null);
    }
  };

  return {
    way,
    isBusy,
    count,
    total,
    end,
    isSaved,
    save: (rows) =>
      during(async () => {
        setTotal(rows.length);
        const result = await saveFiles(filesOf(rows), {
          zipName: `${fileSafe(title)}.zip`,
          onSaved: setCount,
          shouldStop: () => isStopped.current,
        });

        switch (result.kind) {
          case 'cancelled':
            return;
          case 'gallery':
          case 'downloaded':
            note(rows.slice(0, result.saved));
            if (result.kind === 'gallery' && result.failed) {
              setEnd({ kind: 'partly', isFull: result.isFull });
            } else if (result.saved === rows.length) {
              setEnd({ kind: result.kind });
            }
            break;
          default:
            note(rows);
            setEnd(result);
        }
        askForReviewSoon('image-shared');
      }),
    share: (rows) =>
      during(async () => {
        if ((await shareFiles(filesOf(rows))) === 'shared') {
          askForReviewSoon('image-shared');
        }
      }),
    stop: () => {
      isStopped.current = true;
    },
    noteSaved: (row) => note([row]),
    forgetEnd: () => setEnd(null),
  };
}
