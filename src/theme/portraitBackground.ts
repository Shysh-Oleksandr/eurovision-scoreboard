/**
 * A custom theme's optional background image for portrait screens
 * (docs/background-video.md §6): phones, tablets held upright and narrow
 * windows show it instead of the main image. Pure CSS: one injected rule
 * with `!important`, so it beats the inline backgrounds that
 * `applyCustomTheme`, the no-flash script and `PageWrapper` set, and turning
 * the screen switches it without a listener.
 *
 * The no-flash script in `app/layout.tsx` builds the same rule from
 * `PORTRAIT_BG_CSS_START` / `_END` and repeats `checkPortraitBgLink`'s test;
 * keep them in step.
 */

/**
 * Taller than wide, or narrow. The width half keeps the image while a phone's
 * keyboard shrinks the viewport into a landscape shape; a phone turned
 * sideways is wider than this and gets the main image.
 */
export const PORTRAIT_BG_MEDIA = '(orientation: portrait), (max-width: 600px)';

/**
 * What paints the theme background: the page, the body (`applyCustomTheme`),
 * the simulation wrapper while it has a background (`PageWrapper` adds the
 * class only then, so it never covers a playing video) and the video layer's
 * still.
 */
export const PORTRAIT_BG_SELECTOR =
  'html, body, .dp-theme-bg, [data-background-video]';

export const PORTRAIT_BG_STYLE_ID = 'custom-theme-portrait-bg';

/**
 * Characters that would end the CSS `url("…")` early or aren't in a real
 * link. The backend refuses the same ones.
 */
const UNSAFE_URL_CHARS = /["'()\\\s]/;

export type PortraitBgLinkProblem = 'https' | 'invalid';

/** Why a typed link can't be saved, or null ('' is fine: no portrait image). */
export const checkPortraitBgLink = (
  raw: string,
): PortraitBgLinkProblem | null => {
  const url = raw.trim();

  if (!url) return null;
  if (!url.startsWith('https://')) return 'https';
  if (UNSAFE_URL_CHARS.test(url)) return 'invalid';

  return null;
};

/** The rule around the image's URL (shared with the no-flash script). */
export const PORTRAIT_BG_CSS_START = `@media ${PORTRAIT_BG_MEDIA} { ${PORTRAIT_BG_SELECTOR} { background-image: url("`;
export const PORTRAIT_BG_CSS_END = '") !important; } }';

/** The injected rule for a saved portrait image, or '' when there's none. */
export const buildPortraitBgCss = (url: string | undefined | null): string => {
  const trimmed = url?.trim() ?? '';

  if (!trimmed || checkPortraitBgLink(trimmed)) return '';

  return `${PORTRAIT_BG_CSS_START}${trimmed}${PORTRAIT_BG_CSS_END}`;
};

/** Add, replace or remove the rule for the active theme. */
export const applyPortraitBackground = (
  url: string | undefined | null,
): void => {
  if (typeof document === 'undefined') return;
  const css = buildPortraitBgCss(url);
  let style = document.getElementById(PORTRAIT_BG_STYLE_ID);

  if (!css) {
    style?.remove();

    return;
  }
  if (!style) {
    style = document.createElement('style');
    style.id = PORTRAIT_BG_STYLE_ID;
    document.head.appendChild(style);
  }
  if (style.textContent !== css) style.textContent = css;
};
