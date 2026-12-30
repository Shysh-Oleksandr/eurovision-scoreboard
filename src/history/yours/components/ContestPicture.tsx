'use client';
import React, { useState } from 'react';

import { bannerOf } from '@/contestLogo/model';
import { getFlagPath } from '@/helpers/getFlagPath';
import { useGeneralStore } from '@/state/generalStore';
import { contestHostCountry, getHostingCountryLogo } from '@/theme/hosting';
import { getThemeThumbnail } from '@/theme/themeThumbnails';
import { getThemeColorsForCard } from '@/theme/themeUtils';
import type { MyContestResult } from '@/types/myResults';

/**
 * A contest's picture: its own banner or logo, else the host's heart on the
 * contest's own theme, which is what tells the tiles apart (about 1% have an
 * image). The one place in History that takes another theme's colours than
 * the one that's on (DESIGN.md). Never the real edition's logo.
 */
const ContestPicture: React.FC<{
  contest: MyContestResult;
  /** The heart's size, relative to the picture (Tailwind classes). */
  heartClassName?: string;
  className?: string;
}> = ({ contest, heartClassName = 'size-[56%]', className = '' }) => {
  const isHeartShown = useGeneralStore(
    (state) => state.settings.shouldShowHeartFlagIcon,
  );
  const isWhiteHeart = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );
  const [failed, setFailed] = useState<string | null>(null);
  const banner = bannerOf(contest);
  const logo = contest.logoDisplay ? contest.logoUrl : undefined;
  const thumbnail = contest.standardThemeId
    ? getThemeThumbnail(contest.standardThemeId)
    : undefined;
  const style: React.CSSProperties =
    contest.themeHue !== undefined
      ? {
          backgroundImage: getThemeColorsForCard(
            contest.themeHue,
            contest.themeShade,
          ),
        }
      : thumbnail
      ? { backgroundImage: `url(${thumbnail})` }
      : {};
  const own = [logo, banner].find((url) => url && url !== failed);
  const { logo: heart, isExisting } = getHostingCountryLogo(
    contestHostCountry(contest),
    isHeartShown,
    isWhiteHeart,
  );

  return (
    <span
      style={style}
      className={`grid flex-none place-items-center overflow-hidden bg-p-700 bg-cover bg-center ${className}`}
      aria-hidden="true"
    >
      {own === undefined || own === null ? (
        <img
          src={heart}
          alt=""
          loading="lazy"
          decoding="async"
          className={
            isExisting
              ? `${heartClassName} object-contain drop-shadow-[0_2px_5px_rgb(0_0_0/35%)]`
              : 'aspect-[3/2] w-[38%] rounded object-cover shadow-[0_2px_5px_rgb(0_0_0/35%)]'
          }
          onError={(event) => {
            const fallback = getFlagPath('ww');

            // Offline the globe fails too: once is enough.
            if (!event.currentTarget.src.endsWith(fallback))
              event.currentTarget.src = fallback;
          }}
        />
      ) : own === logo ? (
        <span
          className={`block h-full w-full p-[6%] ${
            contest.logoDisplay?.backing
              ? 'bg-[color-mix(in_oklch,white_93%,var(--accent))]'
              : ''
          }`}
        >
          <img
            src={own}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-contain"
            onError={() => setFailed(own)}
          />
        </span>
      ) : (
        <img
          src={own}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          onError={() => setFailed(own)}
        />
      )}
    </span>
  );
};

export default ContestPicture;
