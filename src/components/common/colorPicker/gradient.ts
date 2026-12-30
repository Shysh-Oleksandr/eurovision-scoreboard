import {
  clamp,
  Color,
  fromRgb,
  readColor,
  Rgb,
  round2,
  toRgb,
  writeRgba,
} from './color';

export type GradientKind = 'linear' | 'radial';

export interface GradientStop {
  color: Color;
  /** Its place in per cent; null when it has none or it's in other units. */
  at: number | null;
  /** The stop as it's stored: what isn't edited is written back as it was. */
  text: string;
  /** What follows the colour in `text`: "40%", "10% 20%" or nothing. */
  place: string;
}

export interface Gradient {
  kind: GradientKind;
  /** The CSS function: "linear-gradient", "repeating-radial-gradient"… */
  name: string;
  /** What stands before the stops: "90deg", "circle at 30% 40%" or nothing. */
  line: string;
  stops: GradientStop[];
}

export interface StopEdit {
  gradient: Gradient;
  /** Where the stop is in the list now. */
  index: number;
}

export const MIN_STOPS = 2;

const FUNCTION =
  /^((?:repeating-)?(linear|radial)-gradient)\s*\(([^]*)\)\s*;?$/i;
const STOP = /^(#[0-9a-f]+|[a-z]+\([^()]*\))\s*(.*)$/i;
const LENGTH = /^-?(?:\d+\.?\d*|\.\d+)(?:%|[a-z]+)?$/i;
const ANGLE = /(-?(?:\d+\.?\d*|\.\d+))(deg|turn|grad|rad)\b/i;
const LINES: Record<GradientKind, RegExp> = {
  linear: /^(?:$|to\s|in\s|-?[\d.]+(?:deg|turn|grad|rad)\b)/i,
  radial:
    /^(?:$|circle|ellipse|closest-|farthest-|at\s|in\s|[\d.]+(?:%|[a-z]+))/i,
};
const DEGREES: Record<string, number> = {
  deg: 1,
  turn: 360,
  grad: 0.9,
  rad: 180 / Math.PI,
};
const SIDES: Record<string, number> = {
  top: 0,
  right: 90,
  bottom: 180,
  left: 270,
  'top right': 45,
  'bottom right': 135,
  'bottom left': 225,
  'top left': 315,
};

/** The parts between the commas that aren't inside brackets. */
const splitParts = (body: string) => {
  const parts: string[] = [];
  let depth = 0;
  let part = '';

  for (const char of body) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(part);
      part = '';
    } else {
      part += char;
    }
  }

  return [...parts, part].map((text) => text.trim());
};

/**
 * What the old picker could leave behind: an angle that was only "deg" or
 * "NaNdeg", "0 deg" with a space, and "NaN%" places.
 */
const repair = (text: string) =>
  text
    .replace(/^(?:NaN\s*)?deg\b/i, '0deg')
    .replace(/(\d)\s+deg\b/i, '$1deg')
    .replace(/NaN%/gi, '0%');

const readStop = (text: string): GradientStop | null => {
  const match = STOP.exec(text);
  const color = match && readColor(match[1]);

  if (!color) return null;

  const [, , place] = match;
  const lengths = place.split(/\s+/).filter(Boolean);

  if (lengths.length > 2 || !lengths.every((l) => LENGTH.test(l))) return null;

  const [first] = lengths;
  const at = /%$|^-?0$/.test(first ?? '') ? parseFloat(first) : null;

  return { color, at, text, place };
};

const makeStop = (color: Color, place: string): GradientStop => ({
  color,
  at: /%$/.test(place.split(' ')[0]) ? parseFloat(place) : null,
  text: `${writeRgba(color)} ${place}`.trim(),
  place,
});

/** A linear or radial gradient, repaired; null for anything else. */
export const readGradient = (value: string): Gradient | null => {
  const match = FUNCTION.exec(value.trim());

  if (!match) return null;

  const kind = match[2].toLowerCase() as GradientKind;
  const parts = splitParts(match[3]).map(repair);
  // The first part is a stop when it starts with a colour.
  const line = STOP.test(parts[0]) ? '' : parts.shift() ?? '';
  const stops = parts.map(readStop);

  if (!LINES[kind].test(line)) return null;
  if (!stops.length || !stops.every((stop) => stop !== null)) return null;

  // One stop isn't a gradient to CSS: the same colour to the end.
  if (stops.length === 1) stops.push(makeStop(stops[0].color, '100%'));

  return {
    kind,
    name: match[1],
    line,
    stops,
  };
};

export const writeGradient = ({ name, line, stops }: Gradient) =>
  `${name}(${[line, ...stops.map((stop) => stop.text)]
    .filter(Boolean)
    .join(', ')})`;

interface Span {
  start: number;
  end: number;
}

/** Where CSS puts each stop: the ones without a place share the gap. */
const stopSpans = (stops: GradientStop[]): Span[] => {
  const last = stops.length - 1;
  let reached = -Infinity;
  const spans = stops.map(({ at, place }, i): Span | null => {
    const own = at ?? (i === 0 ? 0 : i === last ? 100 : null);

    if (own === null) return null;

    const start = Math.max(own, reached);
    const end = parseFloat(place.split(/\s+/)[1]);

    reached = Number.isFinite(end) ? Math.max(start, end) : start;

    return { start, end: reached };
  });

  return spans.map((span, i) => {
    if (span) return span;

    let from = i;
    let to = i;

    while (!spans[from]) from -= 1;
    while (!spans[to]) to += 1;

    const start = spans[from]!.end;
    const at = start + ((spans[to]!.start - start) * (i - from)) / (to - from);

    return { start: at, end: at };
  });
};

/** Where each stop starts, in per cent. */
export const stopPlaces = (stops: GradientStop[]): number[] =>
  stopSpans(stops).map(({ start }) => start);

/** The stops on a straight bar, left to right. */
export const barBackground = ({ stops }: Gradient) => {
  const places = stopPlaces(stops);

  return `linear-gradient(90deg, ${stops
    .map(({ color, at, place }, i) => {
      const end = at === null ? undefined : place.split(/\s+/)[1];

      return [writeRgba(color), `${round2(places[i])}%`, end]
        .filter(Boolean)
        .join(' ');
    })
    .join(', ')})`;
};

/** The colour the gradient has at a place, mixed as browsers mix it. */
export const colorAt = ({ stops }: Gradient, at: number): Color => {
  const spans = stopSpans(stops);
  const next = spans.findIndex(({ start }) => start > at);

  if (next === 0) return stops[0].color;
  if (next < 0) return stops[stops.length - 1].color;

  const from = stops[next - 1].color;
  const to = stops[next].color;
  const start = spans[next - 1].end;
  const t = Math.max(0, (at - start) / (spans[next].start - start));
  const a = from.a + (to.a - from.a) * t;

  if (!a) return { ...from, a: 0 };

  const target = toRgb(to);

  return fromRgb(
    toRgb(from).map((c, i) =>
      Math.round((c * from.a * (1 - t) + target[i] * to.a * t) / a),
    ) as Rgb,
    round2(a),
  );
};

/**
 * Moving, adding or removing a stop would also shift its neighbours that have
 * no place of their own: those get the one they had.
 */
const holdPlaces = (
  stops: GradientStop[],
  before: Map<GradientStop, number>,
): GradientStop[] => {
  const places = stopPlaces(stops);

  return stops.map((stop, i) => {
    const place = before.get(stop);

    if (stop.at !== null || place === undefined) return stop;
    if (Math.abs(places[i] - place) < 0.01) return stop;

    return withPlace(stop, `${round2(place)}%`);
  });
};

const withPlace = (stop: GradientStop, place: string): GradientStop => {
  const color = stop.place
    ? stop.text.slice(0, -stop.place.length).trim()
    : stop.text;

  return {
    ...stop,
    at: parseFloat(place),
    text: `${color} ${place}`,
    place,
  };
};

const placesOf = (stops: GradientStop[]) => {
  const places = stopPlaces(stops);

  return new Map(stops.map((stop, i) => [stop, places[i]]));
};

export const setStopColor = (
  gradient: Gradient,
  index: number,
  color: Color,
): Gradient => ({
  ...gradient,
  stops: gradient.stops.map((stop, i) =>
    i === index
      ? {
          ...stop,
          color,
          text: `${writeRgba(color)} ${stop.place}`.trim(),
        }
      : stop,
  ),
});

/** Moves a stop, past its neighbours if need be; the rest keep their order. */
export const moveStop = (
  gradient: Gradient,
  index: number,
  to: number,
): StopEdit => {
  const before = placesOf(gradient.stops);
  const stop = gradient.stops[index];
  const at = round2(clamp(to, 0, 100));
  const [, end] = stop.place.split(/\s+/);
  // A stop that covers a stretch ("10% 20%") moves as a whole.
  const stretch =
    stop.at !== null && end?.endsWith('%')
      ? ` ${round2(parseFloat(end) + at - stop.at)}%`
      : '';
  const moved = withPlace(stop, `${at}%${stretch}`);
  const stops = [...gradient.stops];
  let i = index;

  stops[i] = moved;

  const swap = (j: number) => {
    stops[i] = stops[j];
    stops[j] = moved;
    i = j;
  };

  while (i < stops.length - 1 && at > (before.get(stops[i + 1]) as number)) {
    swap(i + 1);
  }
  while (i > 0 && at < (before.get(stops[i - 1]) as number)) swap(i - 1);

  return {
    gradient: { ...gradient, stops: holdPlaces(stops, before) },
    index: i,
  };
};

/** A new stop at a place, in the colour that's there: nothing changes yet. */
export const addStop = (gradient: Gradient, at: number): StopEdit => {
  const before = placesOf(gradient.stops);
  const place = round2(clamp(at, 0, 100));
  const next = gradient.stops.findIndex(
    (stop) => (before.get(stop) as number) > place,
  );
  const index = next < 0 ? gradient.stops.length : next;
  const stops = [...gradient.stops];

  stops.splice(index, 0, makeStop(colorAt(gradient, place), `${place}%`));

  return {
    gradient: { ...gradient, stops: holdPlaces(stops, before) },
    index,
  };
};

/** Where "Add stop" puts one: halfway to the stop after the picked one. */
export const nextFreePlace = ({ stops }: Gradient, index: number) => {
  const places = stopPlaces(stops);
  const from = index < stops.length - 1 ? index : index - 1;

  return Math.round(clamp((places[from] + places[from + 1]) / 2, 0, 100));
};

export const removeStop = (gradient: Gradient, index: number): StopEdit => {
  if (gradient.stops.length <= MIN_STOPS) return { gradient, index };

  const before = placesOf(gradient.stops);
  const stops = gradient.stops.filter((_, i) => i !== index);

  return {
    gradient: { ...gradient, stops: holdPlaces(stops, before) },
    index: Math.max(0, index - 1),
  };
};

/** The angle in degrees; "to right" and the like as what they come close to. */
export const gradientAngle = ({ line }: Gradient): number => {
  const angle = ANGLE.exec(line);

  if (angle) {
    return round2(parseFloat(angle[1]) * DEGREES[angle[2].toLowerCase()]);
  }

  const side = /\bto\s+([a-z\s]+)$/i.exec(line)?.[1].toLowerCase().split(/\s+/);

  if (!side) return 180;

  return SIDES[side.join(' ')] ?? SIDES[[...side].reverse().join(' ')] ?? 180;
};

export const setAngle = (gradient: Gradient, degrees: number): Gradient => {
  const angle = `${round2(((degrees % 360) + 360) % 360)}deg`;

  return {
    ...gradient,
    line: ANGLE.test(gradient.line)
      ? gradient.line.replace(ANGLE, angle)
      : angle,
  };
};

export const DEFAULT_LINES: Record<GradientKind, string> = {
  linear: '90deg',
  radial: 'circle',
};

/** The stops stay; the angle or the circle comes from `line`. */
export const setKind = (
  gradient: Gradient,
  kind: GradientKind,
  line = DEFAULT_LINES[kind],
): Gradient =>
  kind === gradient.kind
    ? gradient
    : {
        ...gradient,
        kind,
        name: gradient.name.replace(/linear|radial/i, kind),
        line,
      };

/** From a solid colour to a darker one (a dark one: to a lighter one). */
export const gradientFrom = (color: Color, kind: GradientKind): Gradient => {
  const l = color.l > 25 ? color.l * 0.55 : color.l + 30;

  return {
    kind,
    name: `${kind}-gradient`,
    line: DEFAULT_LINES[kind],
    stops: [makeStop(color, '0%'), makeStop({ ...color, l }, '100%')],
  };
};
