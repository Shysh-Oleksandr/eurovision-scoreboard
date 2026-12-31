import { useCallback, useLayoutEffect, useRef } from 'react';

/** The same function for good, always running the latest one: for `memo`. */
export const useStable = <Args extends unknown[]>(
  run: (...args: Args) => void,
) => {
  const latest = useRef(run);

  useLayoutEffect(() => {
    latest.current = run;
  });

  return useCallback((...args: Args) => latest.current(...args), []);
};
