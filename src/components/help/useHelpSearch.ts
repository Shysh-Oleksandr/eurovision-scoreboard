import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { HELP_GROUPS, type HelpAnswer, type HelpGroup } from './answers';

import { foldText } from '@/history/search';

const bare = (chunks: string) => chunks;
const nothing = () => '';

/** The names an answer's text quotes, in the app's own words. */
export const useAnswerNames = () => {
  const t = useTranslations();

  return ({ names = {} }: HelpAnswer) =>
    Object.fromEntries(
      Object.entries(names).map(([name, key]) => [
        name,
        t(key as Parameters<typeof t>[0]),
      ]),
    );
};

/**
 * The answers that have every word of the query in their title, text or extra
 * words (`words`: what fans call it), case and accents aside. With `loose`
 * (nothing else was found either) the ones with the most of them will do.
 */
export const useHelpSearch = (query: string, loose: boolean): HelpGroup[] => {
  const t = useTranslations('help.answers');
  const namesOf = useAnswerNames();

  const index = useMemo(
    () =>
      HELP_GROUPS.flatMap(({ answers }) => answers).map((answer) => ({
        id: answer.id,
        text: foldText(
          [
            t(`${answer.id}.title`),
            t.markup(`${answer.id}.text`, {
              ...namesOf(answer),
              b: bare,
              more: nothing,
              gear: nothing,
            }),
            t(`${answer.id}.words`),
          ].join(' '),
        ),
      })),
    // `namesOf` changes with the language, as `t` does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  );

  return useMemo(() => {
    const words = foldText(query).split(/\s+/).filter(Boolean);

    if (words.length === 0) return HELP_GROUPS;

    const scored = index.map(({ id, text }) => ({
      id,
      // "of" and "my" are in everything.
      score: words.filter((w) => w.length > 2 && text.includes(w)).length,
      hasAll: words.every((word) => text.includes(word)),
    }));
    const best = Math.max(...scored.map(({ score }) => score));
    const isExact = scored.some(({ hasAll }) => hasAll);
    const found = new Set(
      scored
        .filter(({ score, hasAll }) =>
          isExact || !loose ? hasAll : best > 0 && score === best,
        )
        .map(({ id }) => id),
    );

    return HELP_GROUPS.map((group) => ({
      ...group,
      answers: group.answers.filter(({ id }) => found.has(id)),
    })).filter(({ answers }) => answers.length > 0);
  }, [index, query, loose]);
};
