import {
  Color,
  readColor,
  round2,
  toHex,
  writeColor,
  writeRgba,
} from './color';
import {
  Gradient,
  gradientAngle,
  readGradient,
  stopPlaces,
  writeGradient,
} from './gradient';

/** Colours as themes store them: `h s% l%`, `h s% l% a` or a CSS gradient. */

export const isGradientValue = (value: string | undefined): boolean =>
  /gradient\(/i.test(value ?? '');

export type ReadValue =
  | { color: Color; gradient?: undefined }
  | { gradient: Gradient; color?: undefined };

/** Any stored value; null when it can't be read. */
export const readValue = (value: string | undefined): ReadValue | null => {
  if (!value) return null;

  if (isGradientValue(value)) {
    const gradient = readGradient(value);

    return gradient && { gradient };
  }

  const color = readColor(value);

  return color && { color };
};

/**
 * CSS for a `background` (and, for solids, any colour). Undefined for a value
 * that can't be read.
 */
export const paintValue = (value: string | undefined): string | undefined => {
  const read = readValue(value);

  if (!read) return undefined;
  if (read.gradient) return writeGradient(read.gradient);

  return read.color.a < 1 ? writeRgba(read.color) : toHex(read.color);
};

/** `#RRGGBB` of a solid, without its transparency. Undefined for the rest. */
export const valueToHex = (value: string | undefined): string | undefined => {
  const color = readValue(value)?.color;

  return color && toHex(color);
};

/**
 * Any readable value in the format themes store, from a hex or `hsl(…)` too.
 * A gradient stays as it is, but for its repairs.
 */
export const toStoredValue = (
  value: string | undefined,
): string | undefined => {
  const read = readValue(value);

  if (!read) return undefined;

  return read.gradient ? writeGradient(read.gradient) : writeColor(read.color);
};

const colorKey = (color: Color) => {
  const alpha = round2(color.a);

  return alpha < 1 ? `${toHex(color)}/${alpha}` : toHex(color);
};

const lineKey = (gradient: Gradient) =>
  gradient.kind === 'linear'
    ? `${gradientAngle(gradient) % 360}deg`
    : gradient.line.toLowerCase().replace(/\s+/g, ' ') || 'ellipse';

/**
 * One text for every way to write what looks the same: two values are the
 * same colour on the screen when these are equal. An unreadable value is its
 * own text.
 */
export const normalizeValue = (value: string | undefined): string => {
  const read = readValue(value);

  if (!read) return (value ?? '').trim();
  if (!read.gradient) return colorKey(read.color);

  const { gradient } = read;
  const places = stopPlaces(gradient.stops);
  const stops = gradient.stops.map((stop, i) => {
    const end = stop.place.split(/\s+/)[1] ?? '';

    return `${colorKey(stop.color)} ${round2(places[i])}% ${end}`.trim();
  });

  return [gradient.name.toLowerCase(), lineKey(gradient), ...stops].join(', ');
};

interface Look {
  exact: string;
  /** Of a solid: its whole hue, saturation and lightness. */
  whole?: string;
  isWhole?: boolean;
}

/** A value to compare with many others (`isSameLook`) without reading it again. */
export const lookOf = (value: string | undefined): Look => {
  const exact = normalizeValue(value);
  const color = readValue(value)?.color;

  if (!color) return { exact };

  const { h, s, l, a } = color;
  const light = Math.round(l);
  const saturation = light === 0 || light === 100 ? 0 : Math.round(s);
  const hue = saturation ? Math.round(h) % 360 : 0;

  return {
    exact,
    whole: [hue, saturation, light, round2(a)].join(' '),
    isWhole: [h, s, l].every((n) => Number.isInteger(n)),
  };
};

export const isSameLook = (a: Look, b: Look): boolean =>
  a.exact === b.exact ||
  (a.whole !== undefined &&
    a.whole === b.whole &&
    Boolean(a.isWhole || b.isWhole));

/**
 * As `normalizeValue`, and also when they only differ by the old picker's
 * rounding to whole numbers: "221 100% 31%" was #0033A0 when it was picked.
 * For grouping colours and marking the picked one; whether a value still is
 * the theme's own needs `normalizeValue`, or a hex close to it would be lost.
 */
export const isSameValue = (
  a: string | undefined,
  b: string | undefined,
): boolean => isSameLook(lookOf(a), lookOf(b));
