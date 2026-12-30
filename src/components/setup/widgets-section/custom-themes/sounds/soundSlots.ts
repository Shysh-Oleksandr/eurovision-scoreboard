import {
  THEME_SOUND_EVENTS,
  type ThemeSoundEventId,
} from '@/theme/themeSoundEvents';
import type { CustomTheme } from '@/types/customTheme';
import type {
  LibrarySound,
  SoundLabel,
  SoundLibraryResponse,
  SoundSet,
} from '@/types/soundLibrary';

/*
 * A theme's sounds while it's edited: one slot per moment, with a link or a
 * picked file that's uploaded after saving. Pure, so Undo is the slots from
 * before.
 */

export const MAX_DELAY_MS = 60_000;

export interface SoundSlotDraft {
  /** Empty while the slot holds a file. */
  url: string;
  file?: File;
  delayMs?: number;
  librarySoundId?: string;
  label?: SoundLabel;
  /** Taken from the library since the editor opened: checked when saving. */
  isPick?: boolean;
}

export type SoundSlots = Partial<Record<ThemeSoundEventId, SoundSlotDraft>>;

export type ThemeSoundsPatch = Record<
  string,
  { url: string; delayMs?: number } | null
>;

const clampDelay = (ms: number | undefined) =>
  typeof ms === 'number' && Number.isFinite(ms) && ms > 0
    ? Math.min(MAX_DELAY_MS, Math.round(ms))
    : undefined;

const withDelay = (url: string, delayMs?: number) => {
  const delay = clampDelay(delayMs);

  return delay ? { url, delayMs: delay } : { url };
};

export const slotFromSound = (
  sound: LibrarySound,
  delayMs?: number,
): SoundSlotDraft => ({
  ...withDelay(sound.url, delayMs),
  librarySoundId: sound._id,
  label: sound.label,
  isPick: true,
});

export const slotsFromTheme = (
  themeSounds: CustomTheme['themeSounds'],
): SoundSlots => {
  const slots: SoundSlots = {};

  THEME_SOUND_EVENTS.forEach((moment) => {
    const slot = themeSounds?.[moment];

    if (!slot?.url) return;

    slots[moment] = {
      ...withDelay(slot.url, slot.delayMs),
      librarySoundId: slot.librarySoundId,
      label: slot.label,
    };
  });

  return slots;
};

/** A set replaces every sound: moments it leaves out go silent. */
export const slotsFromSet = (
  set: SoundSet,
  soundsById: ReadonlyMap<string, LibrarySound>,
): SoundSlots => {
  const slots: SoundSlots = {};

  THEME_SOUND_EVENTS.forEach((moment) => {
    const sound = soundsById.get(set.sounds[moment] ?? '');

    if (sound) slots[moment] = slotFromSound(sound);
  });

  return slots;
};

/** The sounds as a theme holds them. A picked file has no link yet. */
export const themeSoundsOfSlots = (slots: SoundSlots, fileUrl?: string) => {
  const sounds: Partial<
    Record<ThemeSoundEventId, { url: string; delayMs?: number }>
  > = {};

  THEME_SOUND_EVENTS.forEach((moment) => {
    const slot = slots[moment];

    if (slot?.file) {
      if (fileUrl) sounds[moment] = { url: fileUrl };
    } else if (slot) {
      sounds[moment] = withDelay(slot.url, slot.delayMs);
    }
  });

  return sounds;
};

/**
 * What a save sends: every link, and null for what an existing theme no
 * longer has. Files go up afterwards, each to its own moment.
 */
export const themeSoundsPatch = (
  slots: SoundSlots,
  saved: CustomTheme['themeSounds'],
  isUpdate: boolean,
): ThemeSoundsPatch => {
  const patch: ThemeSoundsPatch = themeSoundsOfSlots(slots);

  if (isUpdate) {
    THEME_SOUND_EVENTS.forEach((moment) => {
      if (saved?.[moment]?.url && !slots[moment]) patch[moment] = null;
    });
  }

  return patch;
};

/** The files just uploaded that also have a delay: a second patch. */
export const uploadedDelaysPatch = (
  slots: SoundSlots,
  uploaded: CustomTheme['themeSounds'],
): ThemeSoundsPatch => {
  const patch: ThemeSoundsPatch = {};

  THEME_SOUND_EVENTS.forEach((moment) => {
    const slot = slots[moment];
    const url = uploaded?.[moment]?.url?.trim();

    if (slot?.file && url && clampDelay(slot.delayMs)) {
      patch[moment] = withDelay(url, slot.delayMs);
    }
  });

  return patch;
};

/** The library's own entry for a slot: by the server's id, or its link. */
export const isSameSound = (slot: SoundSlotDraft, sound: LibrarySound) =>
  !slot.file && (slot.librarySoundId === sound._id || slot.url === sound.url);

/**
 * The set a theme's sounds come from, and how many differ from it: worked
 * out from the sounds, so it's still known after saving, reopening or
 * duplicating. More than half the set must still be there, and more of it
 * than was changed.
 */
export const findUsedSet = (
  slots: SoundSlots,
  sets: readonly SoundSet[],
  soundsById: ReadonlyMap<string, LibrarySound>,
): { set: SoundSet; changed: number } | null => {
  let best: { set: SoundSet; kept: number; changed: number } | null = null;

  for (const set of sets) {
    let kept = 0;
    let changed = 0;
    let size = 0;

    for (const moment of THEME_SOUND_EVENTS) {
      const sound = soundsById.get(set.sounds[moment] ?? '');
      const slot = slots[moment];

      if (sound) size += 1;
      if (sound && slot && isSameSound(slot, sound)) kept += 1;
      else if (sound || slot) changed += 1;
    }

    const isUsed = kept * 2 > size && kept > changed;

    if (isUsed && (!best || kept - changed > best.kept - best.changed)) {
      best = { set, kept, changed };
    }
  }

  return best && { set: best.set, changed: best.changed };
};

/**
 * Sounds picked from the library that it no longer has: removed from it, or
 * removed everywhere, since the editor opened.
 */
export const picksGoneFromLibrary = (
  slots: SoundSlots,
  library: SoundLibraryResponse,
): ThemeSoundEventId[] => {
  const ids = new Set(library.sounds.map((sound) => sound._id));
  const blocked = new Set(library.blockedUrls);

  return THEME_SOUND_EVENTS.filter((moment) => {
    const slot = slots[moment];

    return (
      !!slot &&
      !slot.file &&
      (blocked.has(slot.url) ||
        (!!slot.isPick && !ids.has(slot.librarySoundId ?? '')))
    );
  });
};
