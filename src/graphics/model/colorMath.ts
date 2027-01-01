import {
  contrastRatio,
  oklchFromRgb,
  oklchToHex,
  oklchToRgb,
  parseCssColorToRgb,
  Rgb,
  srgbToOklab,
} from '@/theme/oklch';

/** Mixing and comparing `#rrggbb` colours, the way CSS `color-mix` does. */

const BLACK: Rgb = { r: 0, g: 0, b: 0 };
const rgbOf = (hex: string): Rgb => parseCssColorToRgb(hex) ?? BLACK;

const toHex = ({ r, g, b }: Rgb) =>
  `#${[r, g, b]
    .map((v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

const between = (a: number, b: number, share: number) =>
  a * share + b * (1 - share);

/** `color-mix(in srgb, a percent%, b)`. */
export const mixSrgb = (a: string, percent: number, b: string): string => {
  const [x, y] = [rgbOf(a), rgbOf(b)];
  const k = percent / 100;

  return toHex({
    r: between(x.r, y.r, k),
    g: between(x.g, y.g, k),
    b: between(x.b, y.b, k),
  });
};

/** `color-mix(in oklab, a percent%, b)`. */
export const mixOklab = (a: string, percent: number, b: string): string => {
  const [x, y] = [srgbToOklab(rgbOf(a)), srgbToOklab(rgbOf(b))];
  const k = percent / 100;
  const at = { a: between(x.a, y.a, k), b: between(x.b, y.b, k) };

  return toHex(
    oklchToRgb(
      between(x.L, y.L, k) * 100,
      Math.hypot(at.a, at.b),
      (Math.atan2(at.b, at.a) * 180) / Math.PI,
    ),
  );
};

const linear = (v: number) =>
  v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;

/** WCAG relative luminance, 0–1. */
export const relativeLuminance = (hex: string): number => {
  const { r, g, b } = rgbOf(hex);

  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
};

/** Large, bold text needs 3:1. */
const MIN_CONTRAST = 3;

/** The colour, lighter in steps until large text in it reads on `bg`. */
export const readableOn = (
  color: string,
  bg: string,
  min = MIN_CONTRAST,
): string => {
  const ground = relativeLuminance(bg);
  const { L, C, H } = oklchFromRgb(rgbOf(color));
  let out = color;

  for (
    let l = L;
    l <= 96 && contrastRatio(relativeLuminance(out), ground) < min;
    l += 2
  ) {
    out = oklchToHex(l, C, H ?? 0);
  }

  return out;
};
