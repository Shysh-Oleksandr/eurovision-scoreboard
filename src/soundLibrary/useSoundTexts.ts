import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { type MomentName, soundLabelText } from './labels';

import { languageTag } from '@/i18n/catalog';
import type { SoundLabel } from '@/types/soundLibrary';

/** The moments' names and sounds' labels in the fan's language. */
export const useSoundTexts = () => {
  const t = useTranslations('soundLibrary');
  const locale = useLocale();

  return useMemo(() => {
    const momentName: MomentName = (moment) => t(`moments.${moment}`);
    const seconds = new Intl.NumberFormat(languageTag(locale), {
      maximumFractionDigits: 2,
    });

    return {
      momentName,
      labelText: (label: SoundLabel) => soundLabelText(label, momentName),
      /** "0.5 s later". */
      delayText: (ms: number) =>
        t('delay.value', { seconds: seconds.format(ms / 1000) }),
    };
  }, [t, locale]);
};
