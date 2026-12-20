import { useFormatter, useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { triviaCountryName } from './countryNames';
import { DailyClue, DailyClueKind } from './daily/clues';
import type { GuessMarks } from './daily/compare';
import type { DayKey } from './daily/dates';
import type { TriviaRegion } from './regions';

/**
 * A day key as a moment at noon UTC, formatted with `timeZone: 'UTC'`
 * (`DAY_FORMAT`): the app's formatter may run in another zone, and local
 * midnight would then read as the day before.
 */
export const dateOfDay = (day: DayKey) => {
  const [year, month, date] = day.split('-').map(Number);

  return new Date(Date.UTC(year, month - 1, date, 12));
};

const DAY_FORMAT = { timeZone: 'UTC' } as const;

/** Trivia's words: ordinals, clues, marks and dates in the player's language. */
export const useTriviaText = () => {
  const t = useTranslations('trivia');
  const format = useFormatter();

  const ordinal = useCallback((n: number) => t('board.placeLabel', { n }), [t]);

  const clueName = (kind: DailyClueKind) => t(`clue.name.${kind}`);
  const clueShort = (kind: DailyClueKind) => t(`clue.short.${kind}`);
  const regionName = (region: TriviaRegion) => t(`region.${region}`);

  /** The clue as words (the title's shape and the country draw their own). */
  const clueText = (clue: DailyClue): string => {
    switch (clue.kind) {
      case 'eraRegion':
        return t('clue.eraRegion', {
          decade: String(clue.decade),
          region: regionName(clue.region),
        });
      case 'result':
        if (clue.place === 1 && !clue.shared) {
          return t('clue.result.won', { points: clue.points });
        }

        return t(clue.shared ? 'clue.result.shared' : 'clue.result.place', {
          place: ordinal(clue.place),
          points: clue.points,
        });
      case 'yearCity':
        return t('clue.yearCity', { year: String(clue.year), city: clue.city });
      case 'title':
        return clue.words.join(' ');
      case 'initials':
        return clue.initials;
      default:
        return triviaCountryName(clue.code);
    }
  };

  /** "#42, Thursday". */
  const puzzleLabel = (puzzle: number, day: DayKey) =>
    t('number', {
      puzzle,
      weekday: format.dateTime(dateOfDay(day), {
        ...DAY_FORMAT,
        weekday: 'long',
      }),
    });

  /** "Monday 21 December". */
  const longDate = (day: DayKey) =>
    format.dateTime(dateOfDay(day), {
      ...DAY_FORMAT,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });

  /** What a mark says, for a long press and screen readers. */
  const markLabel = (marks: GuessMarks) => ({
    country: t(`marks.country.${marks.country}`),
    year:
      marks.year.state === 'hit'
        ? t('marks.year.hit')
        : t(
            `marks.year.${marks.year.state}${
              marks.year.direction === 'earlier' ? 'Earlier' : 'Later'
            }`,
          ),
    place:
      marks.place.state === 'hit'
        ? t('marks.place.hit')
        : t(
            `marks.place.${marks.place.state}${
              marks.place.direction === 'higher' ? 'Higher' : 'Lower'
            }`,
          ),
  });

  /** "9 h 40 min", or "40 min" in the last hour. */
  const timeLeft = (ms: number) => {
    const minutes = Math.max(1, Math.ceil(ms / 60_000));
    const hours = Math.floor(minutes / 60);

    return hours > 0
      ? t('result.timeHours', { hours, minutes: minutes % 60 })
      : t('result.timeMinutes', { minutes });
  };

  return {
    ordinal,
    clueName,
    clueShort,
    regionName,
    clueText,
    puzzleLabel,
    longDate,
    markLabel,
    timeLeft,
  };
};
