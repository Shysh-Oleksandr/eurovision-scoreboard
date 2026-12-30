import {
  getInterfaceTokens,
  INTERFACE_TOKEN_VARS,
  interfaceTokensToCssVars,
  InterfaceTokenVar,
} from './oklch';
import { applyPortraitBackground } from './portraitBackground';
import { getThemeForYear, getThemeBackground } from './themes';
import { ThemeColors } from './types';

import { toFixedIfDecimal } from '@/helpers/toFixedIfDecimal';
import { ensureFontsReady, getFontCssVars } from '@/theme/customFonts';
import { resolveThemeFonts } from '@/theme/fontResolution';
import { CustomTheme } from '@/types/customTheme';

// Constants for primary/gray shade generation
const PRIMARY_SL = {
  700: [86, 59],
  750: [62, 46],
  800: [61, 36],
  900: [64, 26],
  950: [67, 19],
} as const;

const GRAY_SL = {
  500: [26, 60],
  600: [21, 42],
  900: [31, 26],
} as const;

/** Lightweight HSVA shape used by shade slider */
type HSVA = { h: number; s: number; v: number; a?: number };

// Baseline values mirrored from CustomizeThemeModal initial state
const DEFAULT_S = 80;
const DEFAULT_V = 60;

/**
 * Adjust given S/L with user-selected HSVA so users can make palette lighter/darker
 * - Keeps relative differences across shades while applying global S and L adjustments
 */
function adjustSLWithHsva(s: number, l: number, hsva: HSVA): [number, number] {
  // Saturation: multiply by factor relative to baseline
  const satFactor = Math.max(hsva.s, 0) / DEFAULT_S;
  const sAdj = Math.max(0, Math.min(100, s * satFactor));

  // Lightness: scale multiplicatively by V ratio to preserve ordering
  const vRatio = (Math.max(hsva.v, 0) || 0.0001) / DEFAULT_V;
  const lAdj = Math.max(0, Math.min(80, l * vRatio));

  return [sAdj, lAdj];
}

/** Build primary palette using HSVA (hue from hsva.h, S/L adjusted globally) */
export function buildPrimaryFromHsva(hsva: HSVA): Record<string, string> {
  const hue = hsva.h;

  return Object.fromEntries(
    Object.entries(PRIMARY_SL).map(([key, [s, l]]) => {
      const [sAdj, lAdj] = adjustSLWithHsva(s, l, hsva);

      return [
        key,
        `${toFixedIfDecimal(hue)} ${toFixedIfDecimal(sAdj)}% ${toFixedIfDecimal(
          lAdj,
        )}%`,
      ];
    }),
  );
}

/** Build gray palette using HSVA (hue from hsva.h, S/L adjusted globally) */
export function buildGrayFromHsva(hsva: HSVA): Record<string, string> {
  const hue = hsva.h;

  return Object.fromEntries(
    Object.entries(GRAY_SL).map(([key, [s, l]]) => {
      const [sAdj, lAdj] = adjustSLWithHsva(s, l, hsva);

      return [
        key,
        `${toFixedIfDecimal(hue)} ${toFixedIfDecimal(sAdj)}% ${toFixedIfDecimal(
          lAdj,
        )}%`,
      ];
    }),
  );
}

/**
 * Build palettes from hue and an optional shadeValue (0-100).
 * Fallback: if shadeValue is missing, use DEFAULT_V baseline to preserve legacy look.
 */
function buildPalettesFromHueAndShade(
  hue: number,
  shadeValue?: number,
): { primary: Record<string, string>; gray: Record<string, string> } {
  const hsva: HSVA = {
    h: hue,
    s: DEFAULT_S,
    v: typeof shadeValue === 'number' ? shadeValue : DEFAULT_V,
    a: 1,
  };

  return {
    primary: buildPrimaryFromHsva(hsva),
    gray: buildGrayFromHsva(hsva),
  };
}

/**
 * Interface tokens (`--prim-hue/-l/-c`, `--accent-h/-l/-c`) for a custom theme,
 * read off its generated primary ramp so custom and built-in themes share the
 * same basis (see src/theme/oklch.ts). The shade slider therefore lightens or
 * darkens the Event Setup modal along with the rest of the theme.
 */
export function getCustomThemeInterfaceVars(
  theme: Pick<CustomTheme, 'hue' | 'shadeValue'>,
): Record<InterfaceTokenVar, string> {
  const { primary } = buildPalettesFromHueAndShade(theme.hue, theme.shadeValue);

  return interfaceTokensToCssVars(
    getInterfaceTokens({ 800: primary[800], 900: primary[900] }),
  );
}

/** `--prim-hue` for a custom theme (see `getCustomThemeInterfaceVars`). */
export function getCustomThemePrimHue(
  theme: Pick<CustomTheme, 'hue' | 'shadeValue'>,
): number {
  return Number(getCustomThemeInterfaceVars(theme)['--prim-hue']);
}

/**
 * Parse color overrides from storage format to usable colors
 */
function parseOverrides(
  overrides: Record<string, string>,
): Partial<ThemeColors> {
  const parsed: any = {};

  for (const [path, value] of Object.entries(overrides)) {
    const keys = path.split('.');
    let current = parsed;

    for (let i = 0; i < keys.length - 1; i += 1) {
      const key = keys[i];

      if (!current[key]) {
        current[key] = {};
      }
      current = current[key];
    }

    const lastKey = keys[keys.length - 1];

    current[lastKey] = value;
  }

  return parsed;
}

/**
 * Convert ThemeColors to CSS variable map
 */
export function toCssVarMap(colors: ThemeColors): Record<string, string> {
  const vars: Record<string, string> = {};

  const set = (key: string, cssValue: string | undefined) => {
    // Optional tokens (`leaderPlaceContainerBg`) a theme leaves out.
    if (!cssValue) return;

    // Handle different formats and normalize to "h s% l%"
    let triplet = cssValue;

    // Skip gradients for CSS variables that are consumed via hsl(var(...))
    if (/gradient\(/i.test(cssValue)) {
      return; // do not set var; components can render gradients inline
    }

    // If it's in hsl(...) format, extract the content and remove commas
    const hslMatch = cssValue.match(/hsl\(([^)]+)\)/i);

    if (hslMatch) {
      // Remove commas and normalize spacing
      triplet = hslMatch[1].replace(/,/g, '').replace(/\s+/g, ' ').trim();
    }

    // If it's already in "h s% l%" format, use as-is
    // Otherwise, assume it's already in the correct format
    vars[`--twc-${key}`] = triplet;
  };

  // primary, gray
  Object.entries(colors.primary).forEach(([k, value]) =>
    set(`primary-${k}`, value),
  );
  Object.entries(colors.gray).forEach(([k, value]) => set(`gray-${k}`, value));

  // simple single tokens
  set('appBgColor', colors.appBgColor);
  set('animatedBorder', colors.animatedBorder);

  // countryItem.*
  Object.entries(colors.countryItem).forEach(([k, value]) =>
    set(`countryItem-${k}`, value),
  );

  // panelInfo.*
  Object.entries(colors.panelInfo).forEach(([k, value]) =>
    set(`panelInfo-${k}`, value as string),
  );

  return vars;
}

/** Build CSS variables for a custom theme without injecting global styles. */
export function getCssVarsForCustomTheme(
  theme: CustomTheme,
): Record<string, string> {
  const base = getThemeForYear(theme.baseThemeYear).colors;
  const { primary, gray } = buildPalettesFromHueAndShade(
    theme.hue,
    theme.shadeValue,
  );

  const parsedOverrides = parseOverrides(theme.overrides || {});
  const merged: ThemeColors = {
    ...base,
    primary: { ...base.primary, ...primary },
    gray: { ...base.gray, ...gray },
    countryItem: {
      ...base.countryItem,
      ...(parsedOverrides.countryItem || {}),
    },
    panelInfo: { ...base.panelInfo, ...(parsedOverrides.panelInfo || {}) },
    appBgColor: primary[800],
    animatedBorder: 'hsl(0, 0%, 100%)',
  } as ThemeColors;

  return toCssVarMap(merged);
}

/**
 * Apply custom theme at runtime
 */
export function applyCustomTheme(theme: CustomTheme, preview = false): void {
  const base = getThemeForYear(theme.baseThemeYear).colors;
  const { primary, gray } = buildPalettesFromHueAndShade(
    theme.hue,
    theme.shadeValue,
  );

  // Merge base + derived + overrides
  const parsedOverrides = parseOverrides(theme.overrides || {});
  const merged: ThemeColors = {
    ...base,
    primary: { ...base.primary, ...primary },
    gray: { ...base.gray, ...gray },
    countryItem: {
      ...base.countryItem,
      ...(parsedOverrides.countryItem || {}),
    },
    panelInfo: { ...base.panelInfo, ...(parsedOverrides.panelInfo || {}) },
    appBgColor: primary[800], // Use primary.800 color
    animatedBorder: 'hsl(0, 0%, 100%)', // Always white
  };

  // Inject CSS variables
  const vars = toCssVarMap(merged);
  const styleId = preview ? 'custom-theme-preview-vars' : 'custom-theme-vars';
  const selector = preview
    ? '[data-theme="custom-preview"]'
    : '[data-theme="custom"]';

  let style = document.getElementById(styleId) as HTMLStyleElement | null;

  if (!style) {
    style = document.createElement('style');
    style.id = styleId;
    document.head.appendChild(style);
  }

  // Document-level font variables are owned by `applyDocumentFonts` (inline on
  // <html>). The preview block must carry its own so the editor renders the
  // theme being edited, not the active one.
  let fontVarLines: string[] = [];

  if (preview) {
    const fonts = resolveThemeFonts(theme);

    ensureFontsReady(fonts);
    fontVarLines = Object.entries(getFontCssVars(fonts)).map(
      ([k, v]) => `  ${k}: ${v};`,
    );
  }

  const interfaceVars = getCustomThemeInterfaceVars(theme);

  // The preview block carries its own interface tokens so the theme editor's
  // surfaces follow the theme being edited, not the active one.
  const cssText = fontVarLines
    .concat(
      preview
        ? Object.entries(interfaceVars).map(([k, v]) => `  ${k}: ${v};`)
        : [],
    )
    .concat(Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`))
    .join('\n');

  style.textContent = `${selector} {\n${cssText}\n}`;

  if (!preview) {
    // Set theme attribute
    document.documentElement.setAttribute('data-theme', 'custom');

    // Theme-derived interface palette (tokens.css): inline beats the compiled
    // [data-theme="YYYY"] rule while a custom theme is active.
    Object.entries(interfaceVars).forEach(([k, v]) => {
      document.documentElement.style.setProperty(k, v);
    });

    // Apply background image if present
    if (theme.backgroundImageUrl) {
      document.body.style.backgroundImage = `url(${theme.backgroundImageUrl})`;
      document.body.style.backgroundSize = 'cover';
      document.body.style.backgroundPosition = 'center';
      document.body.style.backgroundAttachment = 'fixed';
    } else {
      // Use background from base theme
      const baseBg = getThemeBackground(theme.baseThemeYear);

      document.body.style.backgroundImage = `url(${baseBg})`;
      document.body.style.backgroundSize = 'cover';
      document.body.style.backgroundPosition = 'center';
      document.body.style.backgroundAttachment = 'fixed';
    }

    // The optional image for portrait screens (a CSS rule over the above).
    applyPortraitBackground(theme.backgroundImagePortraitUrl);
  }
}

/**
 * Clear custom theme and revert to static theme
 */
export function clearCustomTheme(): void {
  // Remove custom theme style
  const style = document.getElementById('custom-theme-vars');

  if (style) {
    style.remove();
  }
  // Remove preview style if present
  const previewStyle = document.getElementById('custom-theme-preview-vars');

  if (previewStyle) {
    previewStyle.remove();
  }

  // Remove data-theme attribute if it's "custom"
  if (document.documentElement.getAttribute('data-theme') === 'custom') {
    document.documentElement.removeAttribute('data-theme');
  }

  // Let the built-in theme's compiled interface-token rule take over again.
  INTERFACE_TOKEN_VARS.forEach((name) => {
    document.documentElement.style.removeProperty(name);
  });

  // Clear background styles
  applyPortraitBackground(null);
  document.body.style.backgroundImage = '';
  document.body.style.backgroundSize = '';
  document.body.style.backgroundPosition = '';
  document.body.style.backgroundAttachment = '';
}

/**
 * Get default theme colors for a given base theme year and hue
 */
export function getDefaultThemeColors(
  baseThemeYear: string,
  hueOrHsva: HSVA,
): ThemeColors {
  const base = getThemeForYear(baseThemeYear).colors;

  const { primary, gray } = buildPalettesFromHueAndShade(
    hueOrHsva.h,
    hueOrHsva.v,
  );

  return {
    ...base,
    primary: { ...base.primary, ...primary },
    gray: { ...base.gray, ...gray },
  };
}

// Accent surface is always hsl(hue, 88%, 62%) — only the hue varies, so its
// perceived brightness swings wildly (yellow/green/cyan read far lighter than
// blue). Used for the --t-acc values in getCardThemeVars below.
const ACCENT_S = 88;
const ACCENT_L = 62;

/** HSL (s/l in 0–100) → sRGB channels in 0–1. */
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sN = s / 100;
  const lN = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sN * Math.min(lN, 1 - lN);
  const f = (n: number) =>
    lN - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));

  return [f(0), f(8), f(4)];
}

/** WCAG relative luminance (0–1) of an sRGB color. */
function relativeLuminance([r, g, b]: [number, number, number]): number {
  const lin = (x: number) =>
    x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;

  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Luminance above this reads as "light" → needs a dark foreground instead of white. */
export const READABLE_FG_LUMINANCE_CUTOFF = 0.55;

/** Parse "h s% l%" or "hsl(h, s%, l%)" (commas optional) into [h, s, l]. */
function parseHsl(color: string): [number, number, number] | null {
  const nums = color.match(/-?\d*\.?\d+/g);

  if (!nums || nums.length < 3) return null;

  return [Number(nums[0]), Number(nums[1]), Number(nums[2])];
}

/**
 * Pick a readable foreground for an arbitrary HSL surface color (e.g. a theme's
 * primary-700 fill). White for dark surfaces; a dark, on-hue color for light
 * ones. Falls back to white if the color can't be parsed.
 */
export function getReadableForegroundColor(
  color: string,
  cutoff = READABLE_FG_LUMINANCE_CUTOFF,
): string {
  const hsl = parseHsl(color);

  if (!hsl) return '#ffffff';

  const [h, s, l] = hsl;

  return relativeLuminance(hslToRgb(h, s, l)) > cutoff
    ? `hsl(${h}, ${Math.max(s, 60)}%, 14%)`
    : '#ffffff';
}

/**
 * Scoreboard font variables for a theme card: the card's preview (which
 * carries `.dp-scoreboard-font`) renders in the theme's scoreboard font while
 * the rest of the card stays in the app UI font.
 */
export function getFontCssVarsForCustomTheme(
  theme: CustomTheme,
): Record<string, string> {
  return getFontCssVars(resolveThemeFonts(theme), { includeUi: false });
}

/** A custom theme's card background from its two colour settings alone. */
export const getThemeColorsForCard = (hue: number, shade = 60): string => {
  const sf = Math.max(shade, 1) / 60;

  return `linear-gradient(150deg, hsl(${hue}, ${Math.round(
    55 * sf,
  )}%, ${Math.round(24 * sf)}%), hsl(${hue}, ${Math.round(
    67 * sf,
  )}%, ${Math.round(10 * sf)}%))`;
};

/**
 * Compute per-card CSS variables for custom theme cards.
 * Returns --t-a/--t-b (background surfaces), --t-bd (border), --t-acc/--t-acc-d (accent).
 */
export function getCardThemeVars(theme: CustomTheme): Record<string, string> {
  const h = theme.hue;
  // Scale saturation/lightness relative to DEFAULT_V=60 baseline
  const sf =
    Math.max(typeof theme.shadeValue === 'number' ? theme.shadeValue : 60, 1) /
    60;

  return {
    '--t-a': `hsl(${h}, ${Math.round(67 * sf)}%, ${Math.round(12 * sf)}%)`,
    '--t-b': `hsl(${h}, ${Math.round(55 * sf)}%, ${Math.round(20 * sf)}%)`,
    '--t-bd': `hsla(${h}, 80%, 60%, 0.30)`,
    '--t-acc': `hsl(${h}, ${ACCENT_S}%, ${ACCENT_L}%)`,
    '--t-acc-d': `hsl(${h}, ${ACCENT_S}%, 50%)`,
  };
}
