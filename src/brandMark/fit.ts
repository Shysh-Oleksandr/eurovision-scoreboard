import type { BrandMarkText } from './BrandMark';

export interface MarkRoom {
  /** The header row's width. */
  row: number;
  /** The title's width on one line (phones: the longer of its two). */
  title: number;
  /** The header's buttons, 0 without them. */
  buttons: number;
  /** The title stands in the middle of the row (desktop's minimal view). */
  centered: boolean;
  /**
   * How far the board's right edge is from the row's: a centred title's mark
   * lines up with it, as long as there's room.
   */
  inset: number;
  /** The mark's width with its name and alone. */
  widths: { full: number; heart: number };
  /** Kept clear between the title and the mark. */
  gap: number;
  /** And between the mark and the buttons. */
  buttonsGap: number;
}

export interface MarkFit {
  /** `null`: no room, not even for the heart. */
  text: Extract<BrandMarkText, 'address' | 'none'> | null;
  inset: number;
}

/**
 * What fits beside the title, which never gives way: the heart and the name,
 * then the heart alone, then nothing.
 */
export const fitMark = ({
  row,
  title,
  buttons,
  centered,
  inset,
  widths,
  gap,
  buttonsGap,
}: MarkRoom): MarkFit => {
  const free = centered
    ? (row - title) / 2 - gap
    : row - title - gap - (buttons > 0 ? buttons + buttonsGap : 0);
  const at = centered ? Math.max(0, inset) : 0;

  if (widths.full + at <= free) return { text: 'address', inset: at };
  if (widths.full <= free) return { text: 'address', inset: 0 };
  if (widths.heart <= free) return { text: 'none', inset: 0 };

  return { text: null, inset: 0 };
};
