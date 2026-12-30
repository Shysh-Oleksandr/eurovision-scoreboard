import { candidateName, labelText } from './names';

import type {
  AdminSound,
  SoundCandidate,
  SoundRef,
} from '@/types/soundLibraryAdmin';

/** A sound picked for a moment, from the library or from fans' files. */
export interface SoundChoice {
  hash: string;
  librarySoundId?: string;
  name: string;
  url: string;
  durationMs?: number;
}

export const choiceFromCandidate = (
  candidate: SoundCandidate,
): SoundChoice => ({
  hash: candidate.hash,
  librarySoundId: candidate.librarySoundId,
  name: candidateName(candidate),
  url: candidate.url,
  durationMs: candidate.durationMs,
});

export const choiceFromSound = (sound: AdminSound): SoundChoice => ({
  hash: sound.hash,
  librarySoundId: sound._id,
  name: labelText(sound.label),
  url: sound.url,
  durationMs: sound.durationMs,
});

export const refOf = ({ hash, librarySoundId }: SoundChoice): SoundRef =>
  librarySoundId ? { librarySoundId } : { hash };
