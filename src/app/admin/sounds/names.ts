import type { AddingProgress } from '@/api/soundLibrary';
import {
  formatSoundLength,
  soundLabelText,
  soundYearText,
} from '@/soundLibrary/labels';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';
import type { SoundLabel } from '@/types/soundLibrary';
import type { SoundCandidate } from '@/types/soundLibraryAdmin';

/** The page is English only, whatever language the admin's app is in. */
const MOMENT_NAMES: Record<ThemeSoundEventId, string> = {
  simulationBackground: 'Background music',
  stageStart: 'Stage start',
  flagParade: 'Flag parade',
  voteIntro: 'Vote intro',
  pointsAwarded: 'Jury points',
  douzePoints: '12 points',
  newLeader: 'New leader',
  juryVoteOver: 'Jury vote over',
  televotePointsReveal: 'Televote points',
  qualifierReveal: 'Split screen',
  qualifierPicked: 'Qualifier picked',
  stageComplete: 'Semi-final over',
  finalReveal: 'Final televote reveal',
  winner: 'Winner',
};

/** Added with the library: no theme has a sound for them yet. */
export const NEW_MOMENTS: ReadonlySet<ThemeSoundEventId> = new Set([
  'flagParade',
  'voteIntro',
  'newLeader',
  'juryVoteOver',
  'finalReveal',
]);

export const momentName = (moment: ThemeSoundEventId) => MOMENT_NAMES[moment];

export const labelText = (label: SoundLabel) =>
  soundLabelText(label, momentName);

/** What the library would call it, before it has a number. */
export const candidateName = ({ moments, year }: SoundCandidate) =>
  moments.length > 0
    ? labelText({ moment: moments[0].moment, year })
    : year
    ? soundYearText(year)
    : 'Unused sound';

export const lengthText = (durationMs?: number) =>
  durationMs === undefined ? '' : formatSoundLength(durationMs);

export const countText = (count: number, one: string, other = `${one}s`) =>
  `${count.toLocaleString('en')} ${count === 1 ? one : other}`;

export const addingText = (progress: AddingProgress | null) =>
  progress && `Adding ${progress.current} of ${progress.total}…`;

export const dateText = (iso: string) =>
  new Date(iso).toLocaleString('en', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

/** '2025', 'JESC-2026' or 'ASIA-2026'. */
export const isSoundYear = (year: string) =>
  /^((JESC|ASIA)-)?\d{4}$/.test(year);
