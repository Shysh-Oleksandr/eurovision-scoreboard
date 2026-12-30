import { toFixedIfDecimal } from '@/helpers/toFixedIfDecimal';

/** One colour: the numbers as they were written, so nothing drifts. */
export interface Color {
  /** 0–360 */
  h: number;
  /** 0–100 */
  s: number;
  /** 0–100 */
  l: number;
  /** 0–1 */
  a: number;
}

/** Where a colour is in the area (`s` across, `v` up) and on the sliders. */
export interface Hsv {
  h: number;
  /** 0–1 */
  s: number;
  /** 0–1 */
  v: number;
}

export type Rgb = [number, number, number];

export const BLACK: Color = { h: 0, s: 0, l: 0, a: 1 };

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const round2 = (value: number) => Math.round(value * 100) / 100;

const wrapHue = (h: number) =>
  h >= 0 && h <= 360 ? h : ((h % 360) + 360) % 360;

/** Whole channels, 0–255. */
export const toRgb = ({ h, s, l }: Color): Rgb => {
  const light = l / 100;
  const spread = (s / 100) * Math.min(light, 1 - light);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const value = light - spread * Math.max(-1, Math.min(k - 3, 9 - k, 1));

    return Math.round(clamp(value, 0, 1) * 255);
  };

  return [channel(0), channel(8), channel(4)];
};

export const fromRgb = ([red, green, blue]: Rgb, a = 1): Color => {
  const [r, g, b] = [red, green, blue].map((c) => clamp(c, 0, 255) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const l = max - d / 2;

  if (!d) return { h: 0, s: 0, l: l * 100, a };

  let h = (r - g) / d + 4;

  if (max === r) h = ((g - b) / d + 6) % 6;
  else if (max === g) h = (b - r) / d + 2;

  return { h: h * 60, s: (d / (1 - Math.abs(2 * l - 1))) * 100, l: l * 100, a };
};

/**
 * Grey has no hue and black no saturation either: those come from `last`, so
 * the thumbs stay where they were.
 */
export const toHsv = ({ h, s, l }: Color, last?: Hsv): Hsv => {
  const light = l / 100;
  const v = light + (s / 100) * Math.min(light, 1 - light);
  const saturation = v ? 2 * (1 - light / v) : 0;

  return {
    h: saturation || !last ? h : last.h,
    s: v || !last ? saturation : last.s,
    v,
  };
};

/** In whole channels, so what's stored is exactly the hex that's shown. */
export const fromHsv = ({ h, s, v }: Hsv, a: number): Color => {
  const l = v * (1 - s / 2);
  const spread = Math.min(l, 1 - l);

  return fromRgb(
    toRgb({ h, s: spread ? ((v - l) / spread) * 100 : 0, l: l * 100, a }),
    a,
  );
};

export const toHex = (color: Color) =>
  `#${toRgb(color)
    .map((c) => c.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;

/** `50% ` → 0.5, `0.5` → 0.5, nothing → 1. */
const readAlpha = (text: string | undefined) => {
  if (text === undefined) return 1;

  return clamp(parseFloat(text) / (text.endsWith('%') ? 100 : 1), 0, 1);
};

const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const NUMBER = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[-+]?\\d+)?';
const FUNCTION = new RegExp(
  `^(rgb|hsl)a?\\(\\s*(${NUMBER}%?)(?:deg)?[\\s,]+(${NUMBER}%?)[\\s,]+(${NUMBER}%?)(?:[\\s,/]+(${NUMBER}%?))?\\s*\\)$`,
  'i',
);
/** How the themes store a solid: `h s% l%`, with transparency `h s% l% a`. */
const STORED = new RegExp(
  `^(${NUMBER})\\s+(${NUMBER})%\\s+(${NUMBER})%(?:\\s*[\\s/]\\s*(${NUMBER}%?))?$`,
  'i',
);

const hsl = (h: string, s: string, l: string, a?: string): Color => ({
  h: wrapHue(parseFloat(h)),
  s: clamp(parseFloat(s), 0, 100),
  l: clamp(parseFloat(l), 0, 100),
  a: readAlpha(a),
});

/** A solid colour in any of the stored or CSS forms; null for anything else. */
export const readColor = (text: string): Color | null => {
  const value = text.trim();

  if (HEX.test(value)) {
    const short = value.length < 6;
    const digits = [...value.slice(1)].map((c) => (short ? c + c : c)).join('');
    const channel = (i: number) => parseInt(digits.slice(i, i + 2), 16);

    return fromRgb(
      [channel(0), channel(2), channel(4)],
      digits.length === 8 ? round2(channel(6) / 255) : 1,
    );
  }

  const stored = STORED.exec(value);

  if (stored) return hsl(stored[1], stored[2], stored[3], stored[4]);

  const call = FUNCTION.exec(value);

  if (!call) return null;

  const [, name, x, y, z, a] = call;

  if (name.toLowerCase() === 'hsl') return hsl(x, y, z, a);

  return fromRgb(
    [x, y, z].map((c) =>
      Math.round(parseFloat(c) * (c.endsWith('%') ? 2.55 : 1)),
    ) as Rgb,
    readAlpha(a),
  );
};

export interface TypedColor {
  color: Color;
  /** The text said how transparent it is. */
  hasAlpha: boolean;
  /** `#03A`: also the start of a longer hex, so not a finished one yet. */
  isShort: boolean;
}

/** What someone types or pastes: also a hex without `#`. */
export const readTypedColor = (text: string): TypedColor | null => {
  const value = text.trim().replace(/;$/, '');
  const bare = /^[0-9a-f]+$/i.test(value);
  const color = readColor(bare ? `#${value}` : value);

  if (!color) return null;

  const isHex = bare || value.startsWith('#');
  const digits = isHex ? value.replace('#', '').length : 0;
  const parts = value.match(new RegExp(NUMBER, 'gi'))?.length ?? 0;

  return {
    color,
    hasAlpha: isHex ? digits === 4 || digits === 8 : parts > 3,
    isShort: isHex && digits < 6,
  };
};

/**
 * A solid as the themes store it. Two decimals give every hex back exactly;
 * whole numbers, as the old picker wrote, don't (#0033A0 became #00329E).
 */
export const writeColor = ({ h, s, l, a }: Color) => {
  const [hue, saturation, light, alpha] = [h, s, l, a].map((n) =>
    toFixedIfDecimal(round2(n)),
  );
  const solid = `${hue} ${saturation}% ${light}%`;

  return round2(a) < 1 ? `${solid} ${alpha}` : solid;
};

/** For CSS and gradient stops: `rgba(…)` with commas, which every reader takes. */
export const writeRgba = (color: Color) =>
  `rgba(${[...toRgb(color), round2(color.a)].join(', ')})`;
