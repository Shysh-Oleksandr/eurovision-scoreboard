import React from 'react';

import { PickerItem } from './pickerItems';

import ContestLogo from '@/contestLogo/ContestLogo';
import { LOGO_LIMITS, type LogoLimits } from '@/contestLogo/model';
import { useLoadable } from '@/contestLogo/useContestLogo';
import { getFlagPath } from '@/helpers/getFlagPath';

type MarkSize = 'trigger' | 'latest' | 'tile' | 'tileNarrow' | 'row';

const SIZES: Record<
  MarkSize,
  {
    heart: string;
    flag: string;
    swatch: string;
    thumb: string;
    logo: LogoLimits;
  }
> = {
  trigger: {
    heart: 'size-6',
    flag: 'h-6 w-8 rounded-sm',
    swatch: 'size-[22px]',
    thumb: 'h-[22px] w-8',
    logo: LOGO_LIMITS.pickerRow,
  },
  latest: {
    heart: 'size-7',
    flag: 'h-[22px] w-[30px] rounded-sm',
    swatch: 'size-6',
    thumb: 'h-6 w-9',
    logo: LOGO_LIMITS.pickerLatest,
  },
  tile: {
    heart: 'size-[22px]',
    flag: 'h-4 w-[22px] rounded-sm',
    swatch: 'size-[18px]',
    thumb: 'h-4 w-6',
    logo: LOGO_LIMITS.pickerTile,
  },
  tileNarrow: {
    heart: 'size-[22px]',
    flag: 'h-4 w-[22px] rounded-sm',
    swatch: 'size-[18px]',
    thumb: 'h-4 w-6',
    logo: LOGO_LIMITS.pickerTileNarrow,
  },
  row: {
    heart: 'size-6',
    flag: 'h-5 w-7 rounded-sm',
    swatch: 'size-5',
    thumb: 'h-5 w-8',
    logo: LOGO_LIMITS.pickerRow,
  },
};

const FALLBACK_FLAG = getFlagPath('ww');

/**
 * A picker item's picture: the edition's logo, the host heart (or a saved
 * contest's flag), a built-in theme's background thumbnail (`thumbnail`), or a theme swatch.
 */
const PickerMark = ({
  item,
  size,
  thumbnail = false,
}: {
  item: PickerItem;
  size: MarkSize;
  /** Show a theme's background thumbnail instead of its swatch. */
  thumbnail?: boolean;
}) => {
  const classes = SIZES[size];
  const logo = useLoadable(item.logo ?? null);

  if (logo) return <ContestLogo logo={logo} limits={classes.logo} lazy />;

  if (item.imageUrl) {
    return (
      <img
        src={item.imageUrl}
        // The item's name is in the text beside it.
        alt=""
        width={24}
        height={24}
        loading="lazy"
        className={`flex-none ${
          item.isHeart === false
            ? `${classes.flag} object-cover`
            : `${classes.heart} object-contain`
        }`}
        onError={(e) => {
          if (e.currentTarget.dataset.fallback) return;
          e.currentTarget.dataset.fallback = '1';
          e.currentTarget.src = FALLBACK_FLAG;
        }}
      />
    );
  }

  if (thumbnail && item.thumbnailUrl) {
    return (
      <span
        aria-hidden="true"
        className={`${classes.thumb} flex-none rounded-[5px] bg-cover bg-center`}
        style={{ backgroundImage: `url(${item.thumbnailUrl})` }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`dp-swatch ${classes.swatch} flex-none rounded-full`}
      style={{ backgroundColor: item.color ?? '#fff' }}
    />
  );
};

export default PickerMark;
