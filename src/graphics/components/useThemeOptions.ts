'use client';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { DesignTheme } from '../model/design';
import {
  designThemeFromActive,
  toCustomThemeSnapshot,
  yearThemeLabel,
} from '../model/designTheme';

import { useMyThemesListQuery } from '@/api/themes';
import {
  ASIA_THEME_OPTIONS,
  JESC_THEME_OPTIONS,
  THEME_OPTIONS,
} from '@/data/data';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import { CustomTheme } from '@/types/customTheme';

const yearValue = (year: string) => `year:${year}`;
const customValue = (id: string) => `custom:${id}`;
const themeValue = (theme: DesignTheme) =>
  theme.kind === 'year' ? yearValue(theme.year) : customValue(theme.theme._id);

/**
 * The themes a design can take: the fan's own, the built-in years and, when
 * needed, the one it already carries (a remix of someone else's, or the
 * active one while signed out).
 */
export function useThemeOptions(
  theme: DesignTheme | undefined,
  setTheme: (theme: DesignTheme) => void,
  /** "ESC 2026" and not "2026", where the select shows no group. */
  { withSeries = false }: { withSeries?: boolean } = {},
) {
  const t = useTranslations('graphics.inspector.theme');
  const themeYear = useGeneralStore((s) => s.themeYear);
  const activeCustom = useGeneralStore((s) => s.customTheme);
  const user = useAuthStore((s) => s.user);
  const mine = useMyThemesListQuery({ limit: 50, enabled: !!user });

  const active = useMemo(
    () => designThemeFromActive({ themeYear, customTheme: activeCustom }),
    [themeYear, activeCustom],
  );
  const current = theme ?? active;

  const customThemes = useMemo(() => {
    const list: CustomTheme[] = [...(mine.data?.themes ?? [])];

    if (activeCustom && !list.some((x) => x._id === activeCustom._id))
      list.unshift(activeCustom);
    if (
      current.kind === 'custom' &&
      !list.some((x) => x._id === current.theme._id)
    )
      list.unshift(current.theme as unknown as CustomTheme);

    return list;
  }, [mine.data, activeCustom, current]);

  const years = (options: readonly { value: string; label: string }[]) =>
    options.map((o) => ({
      value: yearValue(o.value),
      label: withSeries ? yearThemeLabel(o.value) : o.label,
    }));
  const groups = [
    ...(customThemes.length
      ? [
          {
            label: t('myThemes'),
            options: customThemes.map((x) => ({
              value: customValue(x._id),
              label: x.name,
            })),
          },
        ]
      : []),
    {
      label: 'ESC',
      options: years(THEME_OPTIONS),
    },
    {
      label: 'JESC',
      options: years(JESC_THEME_OPTIONS),
    },
    {
      label: 'ESC Asia',
      options: years(ASIA_THEME_OPTIONS),
    },
  ];

  const pick = (value: string) => {
    if (value.startsWith('year:')) {
      setTheme({ kind: 'year', year: value.slice(5) });

      return;
    }
    const id = value.slice(7);
    const found = customThemes.find((x) => x._id === id);

    if (found) {
      setTheme({
        kind: 'custom',
        theme: toCustomThemeSnapshot(found) as unknown as Extract<
          DesignTheme,
          { kind: 'custom' }
        >['theme'],
      });
    }
  };

  return { value: themeValue(current), groups, pick, current, active };
}
