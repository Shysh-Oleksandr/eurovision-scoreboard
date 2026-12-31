import React, { useMemo } from 'react';

import type { ThemePreviewLook } from '../preview/PreviewScene';
import { usePreviewCountry } from '../preview/usePreviewCountry';

import type { ColorPair, ColorPart } from './boardColors';
import { colorOf } from './themeColors';

import { paintValue } from '@/components/common/colorPicker/value';
import { SHORT_CODES } from '@/data/countries/shortCodes';
import { getFontCssVars } from '@/theme/customFonts';

/** What stands in the sample of each part. */
const PART_TEXT = { points: '287', last: '12', place: '03' } as const;

export type SampleDraft = Parameters<typeof colorOf>[0];

interface SampleProps {
  draft: SampleDraft;
  pair: ColorPair;
  isRounded: boolean;
  text: React.ReactNode;
  /** Left-aligned, like a row's name. */
  isWide?: boolean;
}

/** A part of the board as a small sample: its background and its text. */
const Sample: React.FC<SampleProps> = ({
  draft,
  pair: [background, text],
  isRounded,
  text: content,
  isWide = false,
}) => (
  <span
    className={`dp-te-sample dp-scoreboard-font ${isWide ? 'is-wide' : ''}`}
    style={
      text
        ? {
            background: paintValue(colorOf(draft, background)),
            color: paintValue(colorOf(draft, text)),
            borderRadius: isRounded ? 18 : 5,
          }
        : {
            border: `2px solid ${paintValue(colorOf(draft, background))}`,
            borderRadius: isRounded ? 18 : 5,
          }
    }
  >
    <span>{content}</span>
  </span>
);

export const ColorSample = React.memo(Sample);

/**
 * A part's sample text: your country's name (its code, where a small phone
 * has no room for that), or the usual numbers.
 */
export const useSampleText = (
  isUppercase: boolean,
): Record<ColorPart, React.ReactNode> => {
  const { name, code } = usePreviewCountry();

  return {
    ...PART_TEXT,
    row: (
      <>
        <span className="dp-te-sample-name">
          {isUppercase ? name.toUpperCase() : name}
        </span>
        <span className="dp-te-sample-code">{SHORT_CODES[code] ?? code}</span>
      </>
    ),
  };
};

/**
 * The theme's fonts for the samples inside. Only the variables: the labels
 * around them keep the app's own.
 */
export const useSampleFont = (look: ThemePreviewLook) =>
  useMemo(
    () => getFontCssVars(look.fonts) as React.CSSProperties,
    [look.fonts],
  );
