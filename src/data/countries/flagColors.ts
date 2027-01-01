import { FLAG_COLORS } from './flagColors.generated';

/** 2026 hearts (the white outline) in other colours than the flag. */
const WHITE_HEART_COLORS: Record<string, readonly string[]> = {
  BG: ['#cd0000', '#009a00', '#ffffff'],
};

/**
 * Up to three colours of a built-in flag, its main one first, as its heart
 * shows them; null for a code without a flag of ours.
 */
export const getFlagColors = (
  code: string,
  isWhiteHeart = false,
): readonly string[] | null =>
  (isWhiteHeart && WHITE_HEART_COLORS[code]) || FLAG_COLORS[code] || null;
