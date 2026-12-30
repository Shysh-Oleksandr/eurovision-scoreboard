import { compareSoundYears, soundYearText } from './labels';

import {
  THEME_SOUND_EVENTS,
  type ThemeSoundEventId,
} from '@/theme/themeSoundEvents';
import type { LibrarySound, SoundSet } from '@/types/soundLibrary';

/** What plays for a set: its 12 points, else the first sound it has. */
const LEAD_MOMENTS: readonly ThemeSoundEventId[] = [
  'douzePoints',
  'winner',
  ...THEME_SOUND_EVENTS,
];

export interface SetSound {
  moment: ThemeSoundEventId;
  sound: LibrarySound;
}

/** A set ready to list: its title and the sounds it can still play. */
export interface ListedSet {
  set: SoundSet;
  title: string;
  sounds: SetSound[];
  lead: SetSound;
}

/**
 * The sets with at least one sound, newest first. Two that would read the
 * same get a number ("2025 (2)").
 */
export const listSets = (
  sets: readonly SoundSet[],
  soundsById: ReadonlyMap<string, LibrarySound>,
  untitled: string,
): ListedSet[] => {
  const seen = new Map<string, number>();

  return [...sets]
    .sort((a, b) => compareSoundYears(a.year ?? '', b.year ?? ''))
    .flatMap((set) => {
      const sounds = THEME_SOUND_EVENTS.flatMap((moment) => {
        const sound = soundsById.get(set.sounds[moment] ?? '');

        return sound ? [{ moment, sound }] : [];
      });

      if (sounds.length === 0) return [];

      const base = set.name || (set.year ? soundYearText(set.year) : untitled);
      const number = (seen.get(base) ?? 0) + 1;

      seen.set(base, number);

      const lead = LEAD_MOMENTS.map((moment) =>
        sounds.find((s) => s.moment === moment),
      ).find((s) => s !== undefined)!;

      return [
        {
          set,
          title: number > 1 ? `${base} (${number})` : base,
          sounds,
          lead,
        },
      ];
    });
};
