import type { SoundCredit } from './soundSuggestions';

import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

/*
 * The sound library's API types (docs/sound-library.md). Admin-only shapes
 * are in `soundLibraryAdmin.ts`.
 */

/** What a label is built from: the text is written in the fan's language. */
export interface SoundLabel {
  /** The sound's main moment. */
  moment: ThemeSoundEventId;
  /** '2025', 'JESC-2026', 'ASIA-2026'. */
  year?: string;
  /** 2, 3 … when others have the same moment and year. */
  number?: number;
  /** Typed by the admin; shown instead of the rest. */
  name?: string;
}

export interface LibrarySound {
  _id: string;
  url: string;
  durationMs: number;
  /** 72 values, 0–99. */
  peaks: number[];
  moments: ThemeSoundEventId[];
  label: SoundLabel;
  /** Different fans using it. */
  fans: number;
  /** Not listed any more, only here because a set still has it. */
  removed?: boolean;
}

export interface SoundSet {
  _id: string;
  year?: string;
  name?: string;
  /** Library sound ids. */
  sounds: Partial<Record<ThemeSoundEventId, string>>;
}

export interface SoundLibraryResponse {
  sounds: LibrarySound[];
  sets: SoundSet[];
  blockedUrls: string[];
}

/** `GET /sounds/official`: by theme id ('2025', 'JESC-2026'). */
export interface OfficialThemeSoundsResponse {
  themes: Record<
    string,
    {
      sounds: Partial<
        Record<ThemeSoundEventId, { url: string; delayMs?: number }>
      >;
      credit?: SoundCredit;
    }
  >;
}
