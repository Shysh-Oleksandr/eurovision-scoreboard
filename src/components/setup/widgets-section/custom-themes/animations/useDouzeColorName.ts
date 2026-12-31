import { useTranslations } from 'next-intl';

import type { DouzeColor } from '../colors/themeColors';

/** What one of the animation's colours is called. */
export const useDouzeColorName = () => {
  const t = useTranslations('widgets.themes.editor.animations');

  return ({ label, number }: DouzeColor): string => {
    if (label === 'veil') return t('veilColor');
    if (label !== 'custom') return t(`colorFields.${label}`);

    return number ? t('customColor', { number }) : t('customColorOnly');
  };
};
