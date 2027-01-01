import { joinWords } from '../../page/joinWords';

import { languageTag } from '@/i18n/catalog';

/** What a date's `day` is followed by, when it's part of the number ("12."). */
const DOT = /^\./;

/** Intl puts non-breaking spaces in some languages, which Gotham draws 25em wide. */
const plainSpaces = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

/**
 * The days of a contest's shows in the picture's language, the month and the
 * year once: "12, 14 and 16 May 2026", "12., 14. und 16. Mai 2026".
 */
export function formatShowDates(
  dates: readonly string[],
  language: string,
): string {
  const days = [...dates].sort().map((d) => new Date(`${d}T12:00:00Z`));
  const last = days[days.length - 1];

  if (!last) return '';
  // The day before the month, as the other languages have it.
  const tag = language === 'en' ? 'en-GB' : languageTag(language);
  const join = (items: string[]) => joinWords(items, language);
  const full = new Intl.DateTimeFormat(tag, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const parts = full.formatToParts(last);
  const inOneMonth = days.every(
    (d) =>
      d.getUTCMonth() === last.getUTCMonth() &&
      d.getUTCFullYear() === last.getUTCFullYear(),
  );

  if (!inOneMonth) return plainSpaces(join(days.map((d) => full.format(d))));
  const at = parts.findIndex((p) => p.type === 'day');
  const dot = DOT.test(parts[at + 1]?.value ?? '') ? '.' : '';
  const list = join(
    days.map((d, i) =>
      i === days.length - 1
        ? String(d.getUTCDate())
        : `${d.getUTCDate()}${dot}`,
    ),
  );
  const text = parts.map((p, i) => (i === at ? list : p.value)).join('');

  // "16 травня 2026 р.": the year needs no word.
  return plainSpaces(text).replace(/ р\.$/, '');
}
