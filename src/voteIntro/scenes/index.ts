import type { VoteIntroLook } from '../looks';

import { buildBands } from './bands';
import { buildHeart } from './heart';
import type { BuildScene } from './types';

export const SCENES: Record<VoteIntroLook, BuildScene> = {
  bands: buildBands,
  heart: buildHeart,
};

/** Reduced motion: the look as it stands while the name is read. */
export const STILL_AT = 1.2;
