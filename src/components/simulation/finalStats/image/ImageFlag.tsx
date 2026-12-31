import React from 'react';

import type { FlagSettings } from '../StatsFlag';

import { JurorMark } from '@/components/jurors/JurorMark';
import { getFlagPath } from '@/helpers/getFlagPath';
import { BaseCountry } from '@/models';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { isJurorCode } from '@/state/jurors';
import { getHostingCountryLogoForImageGeneration } from '@/theme/hosting';

interface ImageFlagProps {
  country: Pick<BaseCountry, 'code' | 'name' | 'flag'>;
  settings: FlagSettings;
  /** A heart's side, in the picture's px; a plain flag is as wide. */
  size: number;
}

/**
 * A flag in a share image: the stats window's (`StatsFlag`), at any size and
 * from addresses an export can read (outside pictures go through the proxy).
 */
export const ImageFlag = ({ country, settings, size }: ImageFlagProps) => {
  if (isJurorCode(country.code)) {
    return <JurorMark juror={country} size={size} forExport />;
  }

  const { logo, isExisting } = getHostingCountryLogoForImageGeneration(
    country as BaseCountry,
    settings.heart,
    settings.whiteHearts2026,
  );
  const height = isExisting ? size : Math.round((size * 2) / 3);

  return (
    <img
      src={logo}
      alt=""
      width={size}
      height={height}
      style={{ width: size, height }}
      className={`flex-none max-w-none ${
        isExisting ? '' : 'object-cover rounded-[3px]'
      }`}
      onError={(e) => {
        e.currentTarget.src = getFlagPath('ww');
      }}
    />
  );
};

/** An entry's: left out where every entry has the same one (docs/shared-flag.md). */
export const EntryImageFlag = (props: ImageFlagProps) =>
  useSharedFlag() ? null : <ImageFlag {...props} />;
