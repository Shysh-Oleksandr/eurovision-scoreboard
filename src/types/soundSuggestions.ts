import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

/*
 * Fans' suggestions for the official themes' sounds
 * (docs/sound-library.md §8). The admin's shapes are at the end.
 */

/** Who is named for an official theme's sounds. */
export interface SoundCredit {
  /** The set's maker first, at most two. */
  fans: { userId: string; username: string }[];
  /** More fans had a part. */
  others: boolean;
}

/**
 * A theme of the fan's own, or changes to what's live: library ids, or the
 * hashes of files uploaded for it.
 */
export type SoundSuggestionInput = { themeId: string } & (
  | { sourceThemeId: string }
  | { changes: Partial<Record<ThemeSoundEventId, string>> }
);

/** A file uploaded to be suggested. */
export interface SuggestedFile {
  hash: string;
  durationMs: number;
}

export interface SoundSuggestionCheck {
  /** What would be sent, in the show's order. */
  sounds: {
    moment: ThemeSoundEventId;
    url: string;
    durationMs?: number;
    delayMs?: number;
  }[];
  /** Can't play, or not a file of ours. */
  leftOut: ThemeSoundEventId[];
  /** Too late for a presentation. */
  warnings: { moment: ThemeSoundEventId; loudestMs: number }[];
  /** `username`: whose public theme had these sounds first. */
  credit: { isYours: boolean; username?: string };
}

export type SoundSuggestionStatus =
  | 'suggested'
  /** It plays now. */
  | 'official'
  | 'another-chosen'
  | 'not-chosen';

export interface MySoundSuggestion {
  _id: string;
  themeId: string;
  sourceThemeId?: string;
  changes?: ThemeSoundEventId[];
  status: SoundSuggestionStatus;
  createdAt: string;
}

// ── the admin page ──────────────────────────────────────────────────────

export interface SetSound {
  moment: ThemeSoundEventId;
  hash: string;
  url: string;
  durationMs?: number;
  peaks?: number[];
  delayMs?: number;
  /** Only with a timing warning. */
  loudestMs?: number;
  /** The set has none: what's live stays. */
  kept?: true;
}

export interface SuggestedSet {
  key: string;
  /** `found`: a public theme's set nobody suggested. */
  kind: 'suggestion' | 'found';
  by?: { userId: string; username: string };
  credit: SoundCredit;
  themeName?: string;
  changes?: ThemeSoundEventId[];
  createdAt?: string;
  people: number;
  contests: number;
  sounds: SetSound[];
}

export interface OfficialSoundsRow {
  id: string;
  /** Null: silent. */
  now: { credit?: SoundCredit; sounds: SetSound[] } | null;
  /** Absent: nothing new. */
  best?: SuggestedSet;
  /** More sets behind it. */
  others: number;
  canUndo: boolean;
}
