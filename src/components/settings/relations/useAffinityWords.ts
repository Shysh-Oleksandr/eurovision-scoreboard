import { useTranslations } from 'next-intl';

import { affinityWord, formatAffinity } from './model';

/** The screen's texts, and a value in words ("Much more +77"). */
export const useAffinityWords = () => {
  const t = useTranslations('settings.relations');
  const wordOf = (value: number) => t(`words.${affinityWord(value)}`);

  return {
    t,
    wordOf,
    describe: (value: number) =>
      value === 0 ? wordOf(0) : `${wordOf(value)} ${formatAffinity(value)}`,
  };
};
