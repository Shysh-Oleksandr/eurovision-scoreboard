import { useEffect, useState } from 'react';

/**
 * "Now" that changes on the tick's boundary (every minute for the row, every
 * second for an open event), so countdowns move together and nothing renders
 * in between. Paused while the page is hidden.
 */
export function useNow(tickMs: number, enabled = true): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = () => {
      const current = Date.now();

      setNow(current);
      timer = setTimeout(schedule, tickMs - (current % tickMs) + 5);
    };
    const onVisibility = () => {
      clearTimeout(timer);
      if (document.visibilityState === 'visible') schedule();
    };

    schedule();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [tickMs, enabled]);

  return now;
}
