/**
 * Keeps the screen on while pictures are made, where the phone allows it
 * (asked for in the press itself; the iPhone app may refuse). Returns what
 * lets it go dark again.
 */
export function keepAwake(): () => void {
  let isOver = false;
  let lock: WakeLockSentinel | null = null;
  const ask = () => {
    if (isOver || document.visibilityState !== 'visible') return;
    navigator.wakeLock?.request('screen').then(
      (given) => {
        if (isOver) void given.release();
        else lock = given;
      },
      // Refused: it goes dark when it does.
      () => {},
    );
  };

  ask();
  // The system takes it back when the app is left.
  document.addEventListener('visibilitychange', ask);

  return () => {
    isOver = true;
    document.removeEventListener('visibilitychange', ask);
    lock?.release().catch(() => {});
  };
}

/** Resolves at once while the page is in view, else when it is again. */
export const untilVisible = (): Promise<void> =>
  new Promise((resolve) => {
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', check);
      resolve();
    };

    document.addEventListener('visibilitychange', check);
    check();
  });
