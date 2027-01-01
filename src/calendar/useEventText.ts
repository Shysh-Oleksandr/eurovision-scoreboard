import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useMemo } from 'react';

import { cardCountdown, isEnded } from './countdown';
import {
  dayRelation,
  formatEventDay,
  formatEventTime,
  ownZoneTime,
  safeTimeZone,
  viewerTimeZone,
  zoneCity,
} from './eventTime';

import { languageTag } from '@/i18n/catalog';
import type { CalendarEvent } from '@/types/calendarEvent';

/** The card's number box. */
export interface CountBox {
  big: string;
  small?: string;
  live?: boolean;
}

/** "Today" after a comma: only its first letter, as German keeps "Tagen". */
export const lowerFirst = (text: string) =>
  text.charAt(0).toLocaleLowerCase() + text.slice(1);

/**
 * Words and dates for calendar events in the fan's language and zone: the
 * card's date line and number box, the event view's long line, the
 * library's "in 3 days".
 */
export function useEventText() {
  const t = useTranslations('calendar');
  const lang = languageTag(useLocale());
  const zone = useMemo(() => viewerTimeZone(), []);

  const time = useCallback(
    (iso: string) => formatEventTime(iso, lang, zone),
    [lang, zone],
  );

  /** "Today, 18:00", "Sat 6 Mar, 20:00", "13 Feb, no time yet", "Started at 14:00". */
  const cardWhen = useCallback(
    (event: CalendarEvent, now: number, dropWeekday = false) => {
      const start = new Date(event.startsAt).getTime();

      if (event.timeKnown && start <= now && !isEnded(event, now)) {
        return t('when.startedAt', { time: time(event.startsAt) });
      }
      const relation = dayRelation(event, now, zone);
      const date = dropWeekday
        ? new Intl.DateTimeFormat(lang, {
            day: 'numeric',
            month: 'short',
            timeZone: safeTimeZone(event.timeKnown ? zone : event.timeZone),
          }).format(new Date(event.startsAt))
        : formatEventDay(event, lang, 'short', zone);

      if (!event.timeKnown) {
        if (relation === 'today') return t('when.todayNoTime');
        if (relation === 'tomorrow') return t('when.tomorrowNoTime');

        return t('when.dateNoTime', { date });
      }
      if (relation === 'today') {
        return t('when.today', { time: time(event.startsAt) });
      }
      if (relation === 'tomorrow') {
        return t('when.tomorrow', { time: time(event.startsAt) });
      }

      return t('when.date', { date, time: time(event.startsAt) });
    },
    [t, time, lang, zone],
  );

  /** "Saturday 6 March 2027 at 20:00 (21:00 in Kyiv)". */
  const longWhen = useCallback(
    (event: CalendarEvent) => {
      const date = formatEventDay(event, lang, 'long', zone);

      if (!event.timeKnown) return t('when.longNoTime', { date });
      const own = ownZoneTime(event, lang, zone);

      return own
        ? t('when.longOwnZone', {
            date,
            time: time(event.startsAt),
            ownTime: own,
            city: zoneCity(event.timeZone),
          })
        : t('when.long', { date, time: time(event.startsAt) });
    },
    [t, time, lang, zone],
  );

  const countBox = useCallback(
    (event: CalendarEvent, now: number): CountBox => {
      const c = cardCountdown(event, now);

      switch (c.kind) {
        case 'days':
          return {
            big: String(c.days),
            small: t('card.days', { count: c.days }),
          };
        case 'hours':
          return {
            big: t('card.hours', { count: c.hours }),
            small: t('card.minutes', { count: c.minutes }),
          };
        case 'minutes':
          return { big: String(c.minutes), small: t('card.min') };
        case 'live':
          return { big: t('card.live'), live: true };
        case 'today':
          return { big: t('card.today') };
        default:
          return { big: '–' };
      }
    },
    [t],
  );

  /** The library's "in 3 days" / "Live now". */
  const leftText = useCallback(
    (event: CalendarEvent, now: number) => {
      const c = cardCountdown(event, now);

      switch (c.kind) {
        case 'days':
          return t('left.days', { count: c.days });
        case 'hours':
          return t('left.hours', { count: c.hours });
        case 'minutes':
          return t('left.minutes', { count: c.minutes });
        case 'live':
          return t('left.live');
        case 'today':
          return t('left.today');
        default:
          return t('left.ended');
      }
    },
    [t],
  );

  return { cardWhen, longWhen, countBox, leftText, time, lang, zone };
}
