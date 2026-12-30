import type { LibrarySound, SoundSet } from './soundLibrary';

import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

/** The admin page's side of the sound library (`/sounds/admin/*`). */

export type CandidateState = 'new' | 'added' | 'skipped';

/** A sound fans uploaded, identical files counted as one. */
export interface SoundCandidate {
  /** The file's content. */
  hash: string;
  url: string;
  /** Length, waveform and title tag: absent until the file is analysed. */
  durationMs?: number;
  peaks?: number[];
  tag?: string;
  /** Most used first. */
  moments: { moment: ThemeSoundEventId; themes: number }[];
  year?: string;
  fans: number;
  themes: number;
  contests: number;
  /**
   * Hashes of similar versions, on the most used of them only: whatever is
   * decided about it, they stay listed under it.
   */
  similar: string[];
  state: CandidateState;
  librarySoundId?: string;
}

export interface CandidatesFilter {
  moment?: ThemeSoundEventId;
  year?: string;
  state: CandidateState;
  page: number;
}

export interface CandidatesResponse {
  candidates: SoundCandidate[];
  similar: Record<string, SoundCandidate>;
  total: number;
  page: number;
  totalPages: number;
  countedAt?: string;
  years: string[];
}

export type AdminSoundStatus = 'listed' | 'removed' | 'blocked';

export interface AdminSound extends Omit<LibrarySound, 'removed'> {
  hash: string;
  status: AdminSoundStatus;
  createdAt: string;
}

export interface AdminLibraryResponse {
  sounds: AdminSound[];
  sets: SoundSet[];
}

/** Where a sound comes from: a fan's file, or one already in the library. */
export interface SoundRef {
  hash?: string;
  librarySoundId?: string;
}

export type SoundRefs = Partial<Record<ThemeSoundEventId, SoundRef>>;

export type OfficialSoundRefs = Partial<
  Record<ThemeSoundEventId, SoundRef & { delayMs?: number }>
>;

export interface SoundImpact {
  themes: number;
  contests: number;
  fans: number;
  officialThemes: string[];
}

export interface AdminSoundTheme {
  _id: string;
  name: string;
  baseThemeYear: string;
  fans: number;
  contests: number;
  saves: number;
  sounds: {
    moment: ThemeSoundEventId;
    hash?: string;
    url: string;
    gone: boolean;
  }[];
}

export interface AdminSoundThemesResponse {
  themes: AdminSoundTheme[];
  page: number;
  totalPages: number;
}

export type OfficialSoundsState = 'approved' | 'draft' | 'weak';

export interface OfficialThemeSummary {
  id: string;
  state: OfficialSoundsState;
  approvedAt?: string;
}

export interface OfficialDraftOption {
  candidate: SoundCandidate;
  /** How many of the moment's fans chose it. */
  fans?: number;
  /** Borrowed from this year. */
  from?: string;
  /** Suggested by its length: the moment is new. */
  byLength?: boolean;
}

export interface OfficialDraftMoment {
  moment: ThemeSoundEventId;
  /** Fans with a sound at this moment. */
  total: number;
  weak: boolean;
  options: OfficialDraftOption[];
  /** A candidate's hash; what's live once approved. */
  chosen: string | null;
  /** How long after its moment the live sound starts. */
  delayMs?: number;
}

export interface OfficialDraft {
  id: string;
  state: OfficialSoundsState;
  approvedAt?: string;
  moments: OfficialDraftMoment[];
}
