import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';
import type { SoundLabel } from '@/types/soundLibrary';

/*
 * A library sound's text: its moment and year ("12 points 2025"), with a
 * number when another has the same ("12 points 2026 (3)"). A name the admin
 * typed replaces all of it.
 */

export type MomentName = (moment: ThemeSoundEventId) => string;

/** '2025', 'JESC 2026', 'Asia 2026'. */
export const soundYearText = (year: string) =>
  year.replace('ASIA-', 'Asia ').replace('-', ' ');

const yearAndNumber = ({ year, number }: SoundLabel) =>
  [year && soundYearText(year), number && number > 1 && `(${number})`]
    .filter(Boolean)
    .join(' ');

export const soundLabelText = (label: SoundLabel, momentName: MomentName) =>
  label.name ||
  [momentName(label.moment), yearAndNumber(label)].filter(Boolean).join(' ');

/**
 * The label under its own moment's name, which it doesn't repeat: "2026 (3)".
 * Empty when there's nothing but the moment.
 */
export const soundLabelUnderMoment = (
  label: SoundLabel,
  moment: ThemeSoundEventId,
  momentName: MomentName,
) =>
  label.name || label.moment !== moment
    ? soundLabelText(label, momentName)
    : yearAndNumber(label);

/** "0:12"; never "0:00". */
export const formatSoundLength = (ms: number) => {
  const seconds = Math.max(1, Math.round(ms / 1000));

  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** Newest first: Eurovision's own years, then Junior, then Asia. */
export const compareSoundYears = (a: string, b: string) => {
  const series = (year: string) =>
    year.startsWith('ASIA-') ? 2 : year.startsWith('JESC-') ? 1 : 0;

  return series(a) - series(b) || b.localeCompare(a);
};
