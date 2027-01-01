import { languageTag } from '@/i18n/catalog';

interface ListFormatter {
  format: (items: string[]) => string;
}
type ListFormat = new (
  tag: string,
  options: { type: 'conjunction' },
) => ListFormatter;

/** "flag, name and number" in the reader's language. */
export const joinWords = (words: string[], locale: string): string => {
  const { ListFormat } = Intl as unknown as { ListFormat?: ListFormat };

  // British English joins a list without a comma before "and".
  return ListFormat
    ? new ListFormat(locale === 'en' ? 'en-GB' : languageTag(locale), {
        type: 'conjunction',
      }).format(words)
    : words.join(', ');
};
