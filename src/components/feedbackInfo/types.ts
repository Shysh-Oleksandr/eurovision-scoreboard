import { languageTag } from '@/i18n/catalog';
import type { GeneralSettingsCategoryId } from '@/state/generalStore';

/** A setting in Settings → General: its category and its `SettingsItem` id. */
export interface UpdateSetting {
  category: GeneralSettingsCategoryId;
  id: string;
}

/** A change shown in full: its name, then a sentence or two. */
export interface UpdateFeature {
  title: string;
  text: string;
  /** Adds "Change in Settings", which opens Settings on it. */
  setting?: UpdateSetting;
}

/** A change that needs one line, under "Also new". */
export interface UpdateLine {
  text: string;
  setting?: UpdateSetting;
}

export interface UpdateItem {
  /** YYYY-MM-DD, a day in the reader's own time zone. */
  date?: string;
  /**
   * Tells it from another entry of the same day (`2026-12-28-2`). A new one
   * also announces an entry again after it shipped (`updateKey`).
   */
  id?: string;
  /** The main changes, biggest first. */
  features?: UpdateFeature[];
  also?: UpdateLine[];
  /** Entries before 2026-12-25 and one-line ones: plain or `RichText`. */
  title?: string;
  approximateDates?: { start: string; end: string };
}

/**
 * Midnight here, not in UTC: `new Date('2026-12-28')` is still the 27th west
 * of Greenwich.
 */
const localDay = (date: string) => new Date(`${date}T00:00:00`);

/** Intl's no-break and thin spaces: the 2026 theme's font draws them huge. */
const plainSpaces = (text: string) =>
  text.replace(/[\u00a0\u2009\u202f]/g, ' ');

/** In every browser we support, but not in our TypeScript `lib`. */
type RangeFormat = Intl.DateTimeFormat & {
  formatRange: (start: Date, end: Date) => string;
};

const dayFormat = (locale: string) =>
  new Intl.DateTimeFormat(languageTag(locale), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }) as RangeFormat;

export const formatDate = (date: string, locale: string) =>
  plainSpaces(dayFormat(locale).format(localDay(date)));

export const getDateLabel = (item: UpdateItem, locale: string) => {
  if (item.date) return formatDate(item.date, locale);
  if (!item.approximateDates) return '';

  const start = localDay(item.approximateDates.start);
  const end = localDay(item.approximateDates.end);

  return end < new Date()
    ? ''
    : plainSpaces(dayFormat(locale).formatRange(start, end));
};
