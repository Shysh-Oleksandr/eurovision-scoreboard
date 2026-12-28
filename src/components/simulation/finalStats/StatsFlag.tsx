import React from 'react';

import { useShallow } from 'zustand/shallow';

import { JurorMark } from '@/components/jurors/JurorMark';
import { getFlagPath } from '@/helpers/getFlagPath';
import { BaseCountry } from '@/models';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { useGeneralStore } from '@/state/generalStore';
import { isJurorCode } from '@/state/jurors';
import { getHostingCountryLogo } from '@/theme/hosting';

export interface FlagSettings {
  heart: boolean;
  whiteHearts2026: boolean;
}

/** The user's flag settings, read once per table rather than per flag. */
export const useFlagSettings = (): FlagSettings =>
  useGeneralStore(
    useShallow((state) => ({
      heart: state.settings.shouldShowHeartFlagIcon,
      whiteHearts2026: state.settings.shouldUse2026WhiteHeartFlags,
    })),
  );

interface StatsFlagProps {
  country: Pick<BaseCountry, 'code' | 'name' | 'flag'>;
  settings: FlagSettings;
  /** `sm` for the Breakdown's voter columns. */
  size?: 'sm' | 'md';
}

/**
 * A country's flag in the stats tables: the heart when the user's setting
 * asks for it and the country has one, else the plain flag; a juror's mark. Decorative: the
 * name (or its code with the name for screen readers) always sits next to it.
 */
const StatsFlag = ({ country, settings, size = 'md' }: StatsFlagProps) => {
  // A juror (docs/jurors.md): its picture or initials, round like a heart.
  if (isJurorCode(country.code)) {
    return <JurorMark juror={country} size={size === 'sm' ? 24 : 28} />;
  }

  const { logo, isExisting } = getHostingCountryLogo(
    country as BaseCountry,
    settings.heart,
    settings.whiteHearts2026,
  );
  const heartSize = size === 'sm' ? 'size-[24px]' : 'size-[28px]';
  const rectSize = size === 'sm' ? 'w-[24px] h-[16px]' : 'w-[28px] h-[19px]';

  // `max-w-none` undoes the preflight's `img { max-width: 100% }`: with it,
  // Safari counts the flag as 0px wide when it sizes a table column, so the
  // Breakdown's frozen column came out a flag short and the points spilled
  // into the first voter's cells.
  return (
    <img
      loading="lazy"
      src={logo}
      alt=""
      aria-hidden="true"
      className={`flex-none max-w-none ${
        isExisting ? heartSize : `${rectSize} object-cover rounded-[3px]`
      }`}
      width={28}
      height={isExisting ? 28 : 19}
      onError={(e) => {
        e.currentTarget.src = getFlagPath('ww');
      }}
    />
  );
};

/**
 * An entry's flag in its row, left out where every entry has the same one
 * (docs/shared-flag.md). Voters, even in the same table, use `StatsFlag`.
 */
export const EntryFlag = (props: StatsFlagProps) =>
  useSharedFlag() ? null : <StatsFlag {...props} />;

export default StatsFlag;
