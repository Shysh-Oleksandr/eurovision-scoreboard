import type { PickerItem } from './pickerItems';

import type { Option } from '@/components/common/customSelect/CustomSelect';
import {
  CONTEST_TYPE_NAMES,
  ContestType,
  parseContestKey,
} from '@/data/contestTypes';
import {
  ASIA_THEME_OPTIONS,
  JESC_THEME_OPTIONS,
  THEME_OPTIONS,
} from '@/data/data';
import { themes } from '@/theme/themes';
import { getThemeThumbnail } from '@/theme/themeThumbnails';

const SERIES_THEMES: [ContestType, Option[]][] = [
  ['esc', THEME_OPTIONS],
  ['jesc', JESC_THEME_OPTIONS],
  ['asia', ASIA_THEME_OPTIONS],
];

/** Every built-in theme as a picker item: swatch and background thumbnail. */
export const THEME_EDITIONS: PickerItem[] = SERIES_THEMES.flatMap(
  ([series, options]) =>
    options.map((option) => {
      const { year } = parseContestKey(option.value);

      return {
        value: option.value,
        series,
        year: Number(year),
        name: `${CONTEST_TYPE_NAMES[series]} ${year}`,
        color: themes[option.value as keyof typeof themes]?.colors.primary[700],
        thumbnailUrl: getThemeThumbnail(option.value),
      };
    }),
);
