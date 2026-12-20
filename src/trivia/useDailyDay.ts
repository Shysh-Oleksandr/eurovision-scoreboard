import { useEffect, useState } from 'react';

import { DayKey, dayKeyOf, msUntilNextDay } from './daily/dates';

/**
 * While developing, `?triviaDay=2026-12-25` makes that the puzzle's "today"
 * (to try other days and the weeks around the start). Ignored in production.
 */
const devDay = (): DayKey | null => {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') {
    return null;
  }
  const day = new URLSearchParams(window.location.search).get('triviaDay');

  return day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
};

/**
 * The player's local day, moving on at midnight (and when the page returns
 * from the background past one), so a screen left open rolls to the next
 * puzzle by itself.
 */
export const useDailyDay = (): DayKey => {
  const [day, setDay] = useState<DayKey>(
    () => devDay() ?? dayKeyOf(new Date()),
  );

  useEffect(() => {
    if (devDay()) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const sync = () => {
      clearTimeout(timer);
      setDay(dayKeyOf(new Date()));
      timer = setTimeout(sync, msUntilNextDay(new Date()) + 50);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') sync();
    };

    sync();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return day;
};
