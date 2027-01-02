'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

import { readAllList, writeAllList } from '../../storage/allLists';
import { sweepUnreferencedAssets } from '../../storage/designsDb';

import { AllChoices, isChanged, NO_CHOICES } from './rows';

/** After the last change: typing isn't written letter by letter. */
const WRITE_AFTER_MS = 400;

const keep = async (key: string, choices: AllChoices): Promise<boolean> => {
  const { isStored, hasDropped } = await writeAllList(
    key,
    isChanged(choices) ? choices : null,
  );

  if (hasDropped) void sweepUnreferencedAssets();

  return isStored;
};

/**
 * What's set in the list, as it was left on this device. `key` is the design
 * and the contest; null for a design without a list.
 */
export function useKeptList(key: string | null): {
  choices: AllChoices;
  setChoices: React.Dispatch<React.SetStateAction<AllChoices>>;
  /** Everything set here stays on the device. */
  isKept: boolean;
  noteUnstored: () => void;
} {
  const [choices, setChoices] = useState(NO_CHOICES);
  const [isKept, setIsKept] = useState(true);
  /** What's on the device already, and what still has to get there. */
  const written = useRef<AllChoices>(NO_CHOICES);
  const wasCleared = useRef(false);
  const waiting = useRef<{ key: string; choices: AllChoices } | null>(null);

  useEffect(() => {
    let hasLeft = false;

    written.current = NO_CHOICES;
    setChoices(NO_CHOICES);
    setIsKept(true);
    if (key) {
      readAllList(key).then((found) => {
        if (hasLeft || !found) return;
        setChoices((now) => {
          // Something was done meanwhile: that counts.
          if (now !== NO_CHOICES) return now;
          written.current = found;

          return found;
        });
      });
    }

    return () => {
      hasLeft = true;
      const last = waiting.current;

      waiting.current = null;
      void (async () => {
        if (last) await keep(last.key, last.choices);
        // Started again, and not taken back: its photos can go now.
        if (wasCleared.current) await sweepUnreferencedAssets();
        wasCleared.current = false;
      })();
    };
  }, [key]);

  useEffect(() => {
    if (!key || choices === written.current) return undefined;
    waiting.current = { key, choices };
    if (!isChanged(choices)) wasCleared.current = true;
    const timer = setTimeout(() => {
      waiting.current = null;
      written.current = choices;
      keep(key, choices).then((isStored) => {
        if (!isStored) setIsKept(false);
      });
    }, WRITE_AFTER_MS);

    return () => clearTimeout(timer);
  }, [key, choices]);

  const noteUnstored = useCallback(() => setIsKept(false), []);

  return { choices, setChoices, isKept, noteUnstored };
}
