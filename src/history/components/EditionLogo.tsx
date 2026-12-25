'use client';
import clsx from 'clsx';
import React, { useState } from 'react';

import type { EditionSeries } from '../editionsData';
import { LOGO_BACKING, LOGOS_VERSION } from '../logoBacking.generated';

/**
 * The CDN folder with History's logos (`yarn history:logos` writes them,
 * the owner uploads them; docs/history.md).
 */
export const HISTORY_LOGOS_URL = (
  process.env.NEXT_PUBLIC_HISTORY_LOGOS_URL ||
  'https://cdn.douzepoints.app/history/logos'
).replace(/\/$/, '');

/** `s`: shelves and search (fits 320×240). `l`: headers and the latest edition (fits 640×640). */
export type EditionLogoSize = 's' | 'l';

export const editionLogoUrl = (
  series: EditionSeries,
  year: number,
  size: EditionLogoSize,
) => `${HISTORY_LOGOS_URL}/${size}/${series}-${year}.webp?v=${LOGOS_VERSION}`;

export const hasLogoBacking = (series: EditionSeries, year: number) =>
  LOGO_BACKING[series].includes(year);

interface EditionLogoProps {
  series: EditionSeries;
  year: number;
  size: EditionLogoSize;
  /** For the cover when the logo can't load (offline, missing). */
  city: string;
  /** "Eurovision 2024 logo", translated by the caller. */
  alt: string;
  /** Sizes the box; the logo is contained in it. */
  className?: string;
  /** Below the fold (shelves): load when near the viewport. */
  lazy?: boolean;
}

/**
 * An edition's logo on the surface's own fill, with subtly rounded corners.
 * Logos that would vanish on a dark theme (dark ink or faint lines on
 * transparency, `LOGO_BACKING`) sit on a light backing tinted from the
 * accent: the one colour here that doesn't come straight from the theme.
 * Offline or missing, a cover the same size with the year and the city, so
 * shelves never jump.
 */
const EditionLogo: React.FC<EditionLogoProps> = ({
  series,
  year,
  size,
  city,
  alt,
  className,
  lazy = false,
}) => {
  const [failed, setFailed] = useState(false);
  const large = size === 'l';

  if (failed) {
    return (
      <div
        className={clsx(
          'flex flex-none flex-col items-center justify-center gap-0.5 overflow-hidden border border-white/10 bg-[var(--p-800)] text-center',
          large ? 'rounded-xl' : 'rounded-[7px]',
          className,
        )}
        role="img"
        aria-label={alt}
      >
        <span
          className={clsx(
            'font-extrabold leading-none tracking-[-0.03em]',
            large ? 'text-[30px]' : 'text-[22px]',
          )}
        >
          {year}
        </span>
        <span className="max-w-full truncate px-2 text-[12px] font-bold text-white/70">
          {city}
        </span>
      </div>
    );
  }

  return (
    <div
      className={clsx(
        'flex flex-none items-center justify-center overflow-hidden',
        className,
      )}
    >
      <img
        src={editionLogoUrl(series, year, size)}
        alt={alt}
        loading={lazy ? 'lazy' : 'eager'}
        decoding="async"
        draggable={false}
        onError={() => setFailed(true)}
        className={clsx(
          'block max-h-full max-w-full object-contain',
          large ? 'rounded-xl' : 'rounded-[7px]',
          hasLogoBacking(series, year) &&
            clsx(
              'bg-[color-mix(in_oklch,white_93%,var(--accent))]',
              large ? 'p-3' : 'p-1.5',
            ),
        )}
      />
    </div>
  );
};

export default EditionLogo;
