import { useLayoutEffect, useMemo } from 'react';

import { activeDouzeOptions } from '../draft/model';
import { useThemeDraft, useThemeDraftStore } from '../draft/ThemeDraftProvider';
import { themeFontsOf } from '../fonts/themeFonts';
import type { ThemePreviewLook } from '../preview/PreviewScene';

import { useDebounce } from '@/hooks/useDebounce';
import { useThrottledValue } from '@/hooks/useThrottledValue';
import { checkBackgroundVideoLink } from '@/theme/backgroundVideo/backgroundVideoRules';
import { applyCustomTheme } from '@/theme/themeUtils';
import type { CustomTheme } from '@/types/customTheme';

/**
 * Every tick of the live colours rewrites the preview theme's <style> tag,
 * which restyles the whole document (10–25 ms at 4× slowdown). Ten a second
 * keep a drag at 60 fps with the preview still following it. A throttle, not
 * a debounce: the drag's own stream would keep a debounce from ever firing.
 */
const LIVE_COLOR_MS = 100;

/** Only its colours are ever read. */
const PREVIEW_THEME: CustomTheme = {
  _id: 'preview',
  name: 'Preview',
  userId: 'preview',
  isPublic: false,
  likes: 0,
  saves: 0,
  baseThemeYear: '',
  hue: 0,
  overrides: {},
  createdAt: '',
  updatedAt: '',
};

export const useLiveOverrides = () =>
  useThrottledValue(
    useThemeDraft((d) => d.overrides),
    LIVE_COLOR_MS,
  );

/**
 * Dresses `data-theme="custom-preview"` (the editor) in the draft's colours.
 * A component that draws nothing, so its ticks render only itself.
 */
export function LiveThemeColors(): null {
  const baseThemeYear = useThemeDraft((d) => d.baseThemeYear);
  const hue = useThrottledValue(
    useThemeDraft((d) => d.hue),
    LIVE_COLOR_MS,
  );
  const shadeValue = useThrottledValue(
    useThemeDraft((d) => d.shadeValue),
    LIVE_COLOR_MS,
  );
  const overrides = useLiveOverrides();

  // Before the stills under it measure themselves: they read these colours.
  useLayoutEffect(() => {
    applyCustomTheme(
      { ...PREVIEW_THEME, baseThemeYear, hue, shadeValue, overrides },
      true,
    );
  }, [baseThemeYear, hue, shadeValue, overrides]);

  return null;
}

/** What the preview's board is drawn from; the same object until it changes. */
export function useDraftLook(
  onBackgroundVideoError: (url: string) => void,
): ThemePreviewLook {
  const { fileUrls } = useThemeDraftStore();
  const baseThemeYear = useThemeDraft((d) => d.baseThemeYear);
  const options = useThemeDraft((d) => d.options);
  const ownDouzeOptions = useThemeDraft((d) => d.douzeOptions);
  const fontsDraft = useThemeDraft((d) => d.fonts);
  const { image, video } = useThemeDraft((d) => d.backgrounds);
  const overrides = useLiveOverrides();
  // Links load once typing pauses, not one request per keystroke.
  const videoLink = useDebounce(video.url.trim(), 500);
  const imageLink = useDebounce(image.url.trim(), 300);

  const fonts = useMemo(() => themeFontsOf(fontsDraft), [fontsDraft]);
  const douzeOptions = useMemo(
    () => activeDouzeOptions({ options, douzeOptions: ownDouzeOptions }),
    [options, ownDouzeOptions],
  );
  const backgroundImage = image.file
    ? fileUrls.urlOf(image.file)
    : (image.url.trim() && imageLink) || null;
  const backgroundVideo = video.file
    ? fileUrls.urlOf(video.file)
    : videoLink && !checkBackgroundVideoLink(videoLink)
    ? videoLink
    : null;

  return useMemo(
    () => ({
      ...options,
      baseThemeYear,
      overrides,
      fonts,
      backgroundImage,
      backgroundVideo,
      onBackgroundVideoError: () =>
        backgroundVideo && onBackgroundVideoError(backgroundVideo),
      douzeOptions,
    }),
    [
      options,
      baseThemeYear,
      overrides,
      fonts,
      backgroundImage,
      backgroundVideo,
      onBackgroundVideoError,
      douzeOptions,
    ],
  );
}
