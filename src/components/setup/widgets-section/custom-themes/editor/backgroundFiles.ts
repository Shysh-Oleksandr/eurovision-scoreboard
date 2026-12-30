import type { BackgroundSlot, DraftMedia } from '../draft/model';

import {
  type BackgroundVideoLinkProblem,
  type BackgroundVideoProblem,
  checkBackgroundVideoLink,
} from '@/theme/backgroundVideo/backgroundVideoRules';
import {
  checkPortraitBgLink,
  type PortraitBgLinkProblem,
} from '@/theme/portraitBackground';

/** What the backend takes as a background image (no SVG). */
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export const IMAGE_ACCEPT = IMAGE_TYPES.join(', ');
export const IMAGE_MAX_MB = 1.5;

export type ImageProblem = 'imageType' | 'imageSize';

export const imageProblem = (file: File): ImageProblem | null => {
  if (!IMAGE_TYPES.includes(file.type)) return 'imageType';

  return file.size > IMAGE_MAX_MB * 1024 * 1024 ? 'imageSize' : null;
};

/** Texts under `widgets.themes.backgroundVideo`. */
export const VIDEO_PROBLEM_KEYS: Record<BackgroundVideoProblem, string> = {
  type: 'errorType',
  size: 'errorSize',
  duration: 'errorDuration',
  resolution: 'errorResolution',
  unplayable: 'errorUnplayable',
};

const VIDEO_LINK_PROBLEM_KEYS: Record<BackgroundVideoLinkProblem, string> = {
  https: 'errorHttps',
  page: 'errorPageLink',
};

const PORTRAIT_LINK_PROBLEM_KEYS: Record<PortraitBgLinkProblem, string> = {
  https: 'errorHttps',
  invalid: 'errorInvalid',
};

/**
 * Why a typed link can't be saved, as a text under `widgets.themes`. Any
 * link goes for the main image, as it always did.
 */
export const linkProblemKey = (
  slot: BackgroundSlot,
  { url, file }: DraftMedia,
): string | null => {
  if (file) return null;

  if (slot === 'portrait') {
    const problem = checkPortraitBgLink(url);

    return (
      problem && `portraitBackground.${PORTRAIT_LINK_PROBLEM_KEYS[problem]}`
    );
  }
  if (slot === 'video') {
    const problem = checkBackgroundVideoLink(url);

    return problem && `backgroundVideo.${VIDEO_LINK_PROBLEM_KEYS[problem]}`;
  }

  return null;
};

/** A file uploaded here once, not a link to somewhere else. */
export const isUploaded = (url: string) =>
  /\/themes\/bg-(?:images|videos)\//.test(url);
