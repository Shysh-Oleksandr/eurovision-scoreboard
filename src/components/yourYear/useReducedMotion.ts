import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

const subscribe = (onChange: () => void) => {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const media = window.matchMedia(QUERY);

  media.addEventListener('change', onChange);

  return () => media.removeEventListener('change', onChange);
};

const read = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.(QUERY).matches;

/** Whether the system asks for reduced motion, kept in step with it. */
export const useReducedMotion = () =>
  useSyncExternalStore(subscribe, read, () => false);
