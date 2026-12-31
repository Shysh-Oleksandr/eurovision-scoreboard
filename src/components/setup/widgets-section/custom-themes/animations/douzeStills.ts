import { type DouzeOptions, sanitizeDouzeOptions } from '@/douze/options';
import { DOUZE_POINTS_ANIMATION_MODES } from '@/theme/themeSpecifics';
import type { DouzePointsAnimationMode } from '@/theme/types';

interface DouzeStill {
  /** The contest it recreates. */
  year: number;
  /** Its most telling moment, in its own time (speed 1). */
  atMs: number;
}

const STILLS: Record<DouzePointsAnimationMode, DouzeStill> = {
  year2013: { year: 2013, atMs: 1300 },
  year2016: { year: 2016, atMs: 900 },
  year2017: { year: 2017, atMs: 700 },
  year2018: { year: 2018, atMs: 900 },
  year2019: { year: 2019, atMs: 760 },
  year2021: { year: 2021, atMs: 900 },
  year2022: { year: 2022, atMs: 430 },
  parallelograms: { year: 2023, atMs: 0 },
  year2023: { year: 2023, atMs: 900 },
  year2024: { year: 2024, atMs: 900 },
  heartsGrid: { year: 2025, atMs: 880 },
  year2026: { year: 2026, atMs: 760 },
};

/** The 12 points animations as the editor lists them: newest first. */
export const DOUZE_ANIMATIONS = [...DOUZE_POINTS_ANIMATION_MODES]
  .reverse()
  .map((mode) => ({ mode, ...STILLS[mode] }));

/** The options a still shows: how fast it plays isn't one. */
export const stillOptions = (options: DouzeOptions | null) =>
  options && sanitizeDouzeOptions({ ...options, speed: undefined });
