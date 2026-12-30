import {
  FontSelection,
  selectionLabel,
  selectionWeights,
} from './fontSelection';

import type { FontMissingLetters, FontWeightSlot } from '@/types/font';

/**
 * What the lines under the font preview say about the open slot's font.
 * `kept` and `full` are about a Community font that becomes the account's
 * own when the theme is saved; `gone` answers a save that failed because
 * the font isn't shared any more.
 */
export type FontFact =
  | { kind: 'oneWeight'; name: string; weight: FontWeightSlot }
  | { kind: 'missing'; latin: string[]; ukrainian: boolean; greek: boolean }
  | { kind: 'kept' }
  | { kind: 'full' }
  | { kind: 'gone'; name: string };

interface FontFactsInput {
  selection: FontSelection;
  missing?: FontMissingLetters;
  /** Someone else's font: picked in Community, or in a theme being remixed. */
  isForeign: boolean;
  /** The account can't hold another font. */
  isFull: boolean;
  /** The last save failed on this font: it isn't shared any more. */
  isGone: boolean;
}

export const fontFacts = ({
  selection,
  missing,
  isForeign,
  isFull,
  isGone,
}: FontFactsInput): FontFact[] => {
  const name = selectionLabel(selection);

  if (isGone) return [{ kind: 'gone', name }];

  const facts: FontFact[] = [];
  const weights = selectionWeights(selection);

  if (weights.length === 1) {
    facts.push({ kind: 'oneWeight', name, weight: weights[0] });
  }
  if (
    missing &&
    (missing.latin.length > 0 || missing.ukrainian || missing.greek)
  ) {
    facts.push({ kind: 'missing', ...missing });
  }
  if (isForeign) facts.push({ kind: isFull ? 'full' : 'kept' });

  return facts;
};
