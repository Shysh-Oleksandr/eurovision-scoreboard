import { useEffect } from 'react';
import { create } from 'zustand';

/**
 * How deep the snow on the edges is (docs/winter-effects.md). It starts thin
 * when the app opens and builds up while a show runs, reaching full depth
 * after ten minutes of it. Memory only: a reload starts fresh.
 */
export const FRESH_SNOW_DEPTH = 0.6;
export const FULL_SNOW_AFTER_MS = 10 * 60 * 1000;

interface SnowState {
  /** Time a show has been running (and on screen) since the app opened. */
  showMs: number;
  addShowTime: (ms: number) => void;
}

export const useSnowStore = create<SnowState>()((set) => ({
  showMs: 0,
  addShowTime: (ms) =>
    set((state) =>
      state.showMs >= FULL_SNOW_AFTER_MS
        ? state
        : { showMs: Math.min(FULL_SNOW_AFTER_MS, state.showMs + ms) },
    ),
}));

/** 0.6 (fresh) to 1 (full). */
export const snowDepthFor = (showMs: number): number =>
  FRESH_SNOW_DEPTH +
  (1 - FRESH_SNOW_DEPTH) *
    Math.min(1, Math.max(0, showMs / FULL_SNOW_AFTER_MS));

/** The depth in 5% steps, so the caps redraw a dozen times, not every tick. */
export const useSnowDepth = (): number =>
  useSnowStore((state) => Math.round(snowDepthFor(state.showMs) * 20) / 20);

const CLOCK_STEP_MS = 5000;

/** Counts show time while `running` and the page is on screen. */
export const useSnowDepthClock = (running: boolean) => {
  const addShowTime = useSnowStore((state) => state.addShowTime);

  useEffect(() => {
    if (!running) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') addShowTime(CLOCK_STEP_MS);
    }, CLOCK_STEP_MS);

    return () => window.clearInterval(timer);
  }, [running, addShowTime]);
};
