/**
 * "Cyprus, Greece and Malta" in the language's own list style
 * (`Intl.ListFormat`, conjunction), or the names joined by commas where it's
 * missing. `languageTag` is a BCP 47 tag (`languageTag(locale)`).
 */
export const formatList = (names: string[], languageTag: string): string => {
  // Intl.ListFormat is not in the TS lib target but is everywhere we run.
  const { ListFormat } = Intl as unknown as {
    ListFormat?: new (
      locales: string,
      options: { style: string; type: string },
    ) => { format: (items: string[]) => string };
  };

  try {
    if (ListFormat) {
      return new ListFormat(languageTag, {
        style: 'long',
        type: 'conjunction',
      }).format(names);
    }
  } catch {
    // fall through
  }

  return names.join(', ');
};
