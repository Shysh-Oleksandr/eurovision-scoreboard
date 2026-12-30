import { useTranslations } from 'next-intl';

import { FontFact } from './fontFacts';
import {
  FontSelection,
  selectionWeights,
  WEIGHT_NAME_KEY,
} from './fontSelection';

import { FONT_MAX_PER_USER } from '@/api/fonts';
import type { Font, FontUploadResponse } from '@/types/font';

/** Š and š are one letter to a reader; ı and ß have no capital to stand in. */
export const namedLetters = (letters: string[]): string[] =>
  letters.filter((letter) => {
    const capital = letter.toUpperCase();

    return capital === letter || !letters.includes(capital);
  });

/** The words about a font, in the list and under the preview. */
export function useFontText() {
  const t = useTranslations('widgets.themes.fonts');

  const weightName = (weight: keyof typeof WEIGHT_NAME_KEY) =>
    t(`weights.${WEIGHT_NAME_KEY[weight]}`);

  const weights = (selection: FontSelection): string => {
    if (selection.kind === 'custom' && selection.font.isVariable) {
      return t('weights.every');
    }

    const list = selectionWeights(selection);

    return list.length === 4
      ? t('weights.range')
      : list.map(weightName).join(', ');
  };

  /** "Regular, Bold. Used by 2 themes. In Community" */
  const ownLine = (selection: FontSelection, font: Font): string =>
    [
      weights(selection),
      font.usedByThemesCount
        ? t('usedByThemes', { count: font.usedByThemesCount })
        : null,
      font.isPublic ? t('inCommunity') : null,
    ]
      .filter(Boolean)
      .join('. ');

  /** "Shared by 41 fans, added 329 times" */
  const communityLine = (font: Font): string => {
    const sharedBy = font.sharedByCount ?? 1;
    const name = font.creator?.name || font.creator?.username;

    return [
      sharedBy > 1
        ? t('sharedByFans', { count: sharedBy })
        : name
        ? t('sharedByOne', { name })
        : null,
      font.forksCount > 0 ? t('addedTimes', { count: font.forksCount }) : null,
    ]
      .filter(Boolean)
      .join(', ');
  };

  const fact = (item: FontFact): string => {
    switch (item.kind) {
      case 'oneWeight':
        return t('facts.oneWeight', {
          name: item.name,
          weight: weightName(item.weight),
        });
      case 'missing':
        return t('facts.missing', {
          letters: [
            item.ukrainian ? t('facts.ukrainian') : null,
            item.greek ? t('facts.greek') : null,
            ...namedLetters(item.latin),
          ]
            .filter(Boolean)
            .join(', '),
        });
      case 'full':
        return t('facts.full', { limit: FONT_MAX_PER_USER });
      case 'gone':
        return t('facts.gone', { name: item.name });
      default:
        return t('facts.kept');
    }
  };

  const uploadWarnings = ({
    warnings,
    warningCodes,
  }: Pick<FontUploadResponse, 'warnings' | 'warningCodes'>): string[] =>
    warningCodes
      ? warningCodes.map((warning) =>
          warning.code === 'clamped'
            ? t(
                warning.from < warning.to
                  ? 'uploadWarnings.lighter'
                  : 'uploadWarnings.heavier',
                { file: warning.file },
              )
            : t('uploadWarnings.moved', {
                file: warning.file,
                wanted: weightName(
                  warning.wanted as keyof typeof WEIGHT_NAME_KEY,
                ),
                to: weightName(warning.to as keyof typeof WEIGHT_NAME_KEY),
              }),
        )
      : warnings;

  return { weightName, weights, ownLine, communityLine, fact, uploadWarnings };
}
