import { useEffect, useMemo, useRef, useState } from 'react';

import type { SoundSlotDraft, SoundSlots } from './soundSlots';

import {
  checkSound,
  isHostedSound,
  type SoundCheck,
} from '@/soundLibrary/checkSound';
import { pageLinkSite } from '@/soundLibrary/pageLinks';
import { useIsOffline } from '@/state/connectivityStore';
import {
  THEME_SOUND_EVENTS,
  type ThemeSoundEventId,
} from '@/theme/themeSoundEvents';
import type { LibrarySound, SoundLibraryResponse } from '@/types/soundLibrary';

/** Why a moment's sound can't play. */
export type SoundProblem =
  | { kind: 'page'; site: string }
  /** `file`: just picked; `gone`: uploaded once; `link`: someone else's. */
  | { kind: 'file' | 'gone' | 'link' | 'removed' };

export interface SoundState {
  problem?: SoundProblem;
  durationMs?: number;
  /** The library's own entry for it. */
  sound?: LibrarySound;
}

type Source = string | File;

const sourceOf = (slot: SoundSlotDraft): Source => slot.file ?? slot.url;

/** Sounds that played once don't need asking again. */
const known = new Map<Source, SoundCheck>();

const problemOf = (
  slot: SoundSlotDraft,
  isRemoved: boolean,
  check: SoundCheck | undefined,
): SoundProblem | undefined => {
  const site = slot.file ? null : pageLinkSite(slot.url);

  if (site) return { kind: 'page', site };
  if (isRemoved) return { kind: 'removed' };
  if (check?.state !== 'broken') return undefined;

  return {
    kind: slot.file ? 'file' : isHostedSound(slot.url) ? 'gone' : 'link',
  };
};

/**
 * Each moment's sound: whether it can play, its length and its place in the
 * library. Page links are known at once; a missing file only by loading it,
 * which happens when the Sound tab opens.
 */
export const useSoundStates = (
  slots: SoundSlots,
  library: SoundLibraryResponse | undefined,
  /** Links a save found gone from the library. */
  removedUrls: ReadonlySet<string>,
): Partial<Record<ThemeSoundEventId, SoundState>> => {
  const isOffline = useIsOffline();
  const [checks, setChecks] = useState<ReadonlyMap<Source, SoundCheck>>(
    () => new Map(known),
  );

  const { soundsByUrl, soundsById, blocked } = useMemo(
    () => ({
      soundsByUrl: new Map(library?.sounds.map((s) => [s.url, s])),
      soundsById: new Map(library?.sounds.map((s) => [s._id, s])),
      blocked: new Set(library?.blockedUrls),
    }),
    [library],
  );

  // Asked once per visit: a changed delay mustn't load a sound again.
  const askedRef = useRef(new Set<Source>());
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isOffline) return;

    THEME_SOUND_EVENTS.forEach((moment) => {
      const slot = slots[moment];

      // The library's own files are there; a page has no sound to load.
      if (
        !slot ||
        (!slot.file && (soundsByUrl.has(slot.url) || pageLinkSite(slot.url)))
      ) {
        return;
      }

      const source = sourceOf(slot);

      if (known.has(source) || askedRef.current.has(source)) return;

      askedRef.current.add(source);
      void checkSound(source).then((check) => {
        if (check.state === 'plays') known.set(source, check);
        // Without an answer it's asked again, once the connection is back.
        if (check.state === 'unknown') askedRef.current.delete(source);
        if (isMountedRef.current) {
          setChecks((map) => new Map(map).set(source, check));
        }
      });
    });
  }, [slots, soundsByUrl, isOffline]);

  return useMemo(() => {
    const states: Partial<Record<ThemeSoundEventId, SoundState>> = {};

    THEME_SOUND_EVENTS.forEach((moment) => {
      const slot = slots[moment];

      if (!slot) return;

      const check = checks.get(sourceOf(slot));
      const sound = slot.file
        ? undefined
        : soundsByUrl.get(slot.url) ??
          soundsById.get(slot.librarySoundId ?? '');

      states[moment] = {
        problem: problemOf(
          slot,
          !slot.file && (blocked.has(slot.url) || removedUrls.has(slot.url)),
          check,
        ),
        durationMs:
          check?.state === 'plays' && check.durationMs !== undefined
            ? check.durationMs
            : sound?.durationMs,
        sound,
      };
    });

    return states;
  }, [slots, checks, soundsByUrl, soundsById, blocked, removedUrls]);
};
