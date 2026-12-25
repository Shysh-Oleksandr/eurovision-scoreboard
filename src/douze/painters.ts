import { seededRandom } from './effects';
import type {
  DouzeIceShardsPainter,
  DouzePainter,
  DouzeSlabLine,
} from './model';

/**
 * Canvas painters: effects that change shape over time, so they are drawn
 * per frame from the animation's clock instead of moved as a picture. Pure
 * functions of (time state, size); the player calls them every frame while
 * playing and once per change while held.
 */

/** Painter inputs at one moment, in the canvas's own px. */
export interface PainterFrame {
  /** ms since the animation started. */
  t: number;
  /** Where the waves pinch, from the canvas's left edge. */
  pinchX: number;
  /** Visible span, from the canvas's left edge. */
  windowLeftX: number;
  windowRightX: number;
  /** The row's size, the unit painters' params are given in. */
  rowW: number;
  rowH: number;
  /** Slab painters: the followed part's resting box and where it is now. */
  slab?: SlabFrame;
}

/** A rounded box: x, y, w, h and the corner radii (tl, tr, br, bl), in px. */
export interface RoundedBox {
  x: number;
  y: number;
  w: number;
  h: number;
  radii: [number, number, number, number];
}

/** A slab painter's inputs, in the canvas's own px. */
export interface SlabFrame {
  /** Where the part rests (the slab's back). */
  back: RoundedBox;
  /** Where the part's transform puts it now (its face). */
  front: RoundedBox;
}

type Point = [number, number];

/**
 * The part of a rounded box's outline a lift up and to the left uncovers
 * (outward normals pointing right or down), as points: `right` from the
 * top-right corner's middle down to the bottom-right's middle, `bottom`
 * from there along the bottom to the bottom-left corner's middle.
 */
export const slabChains = (
  box: RoundedBox,
): { right: Point[]; bottom: Point[] } => {
  const [, tr, br, bl] = box.radii;
  const { x, y, w, h } = box;
  const arc = (
    cx: number,
    cy: number,
    r: number,
    from: number,
    to: number,
  ): Point[] => {
    if (r <= 0) return [[cx, cy]];

    const steps = Math.max(2, Math.ceil(r / 4));

    return Array.from({ length: steps + 1 }, (_, i) => {
      const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180;

      return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
    });
  };
  // Canvas angles: 0 is right, 90 is down.
  const right = [
    ...arc(x + w - tr, y + tr, tr, -45, 0),
    ...arc(x + w - br, y + h - br, br, 0, 45),
  ];
  const bottom = [
    ...arc(x + w - br, y + h - br, br, 45, 90),
    ...arc(x + bl, y + h - bl, bl, 90, 135),
  ];

  return { right, bottom };
};

/** The convex hull of points (monotone chain), counter-clockwise. */
export const convexHull = (points: Point[]): Point[] => {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  if (sorted.length < 3) return sorted;

  const cross = (o: Point, a: Point, b: Point) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => {
    const chain: Point[] = [];

    list.forEach((point) => {
      while (
        chain.length >= 2 &&
        cross(chain[chain.length - 2], chain[chain.length - 1], point) <= 0
      ) {
        chain.pop();
      }
      chain.push(point);
    });
    chain.pop();

    return chain;
  };

  return [...half(sorted), ...half([...sorted].reverse())];
};

const polygonPath = (points: Point[]): Path2D => {
  const path = new Path2D();

  points.forEach(([px, py], index) =>
    index === 0 ? path.moveTo(px, py) : path.lineTo(px, py),
  );
  path.closePath();

  return path;
};

const roundedBoxPath = (box: RoundedBox): Path2D => {
  const path = new Path2D();

  path.roundRect(box.x, box.y, box.w, box.h, box.radii);

  return path;
};

/** No visible lift: nothing to draw (the slab lies flat). */
const isFlat = ({ back, front }: SlabFrame) =>
  Math.abs(front.x - back.x) < 0.25 &&
  Math.abs(front.y - back.y) < 0.25 &&
  Math.abs(front.w - back.w) < 0.25 &&
  Math.abs(front.h - back.h) < 0.25;

/** The slab's sides: everything between the back and the face. */
const sidesRegion = (slab: SlabFrame) => {
  const back = slabChains(slab.back);
  const front = slabChains(slab.front);

  return {
    // The right side is drawn over the whole region, so the two colours
    // meet without a seam of background between their edges.
    all: convexHull([
      ...back.right,
      ...back.bottom,
      ...front.right,
      ...front.bottom,
    ]),
    right: convexHull([...back.right, ...front.right]),
  };
};

/** The face stays the part's own: whatever was drawn over it goes. */
const eraseFace = (ctx: CanvasRenderingContext2D, slab: SlabFrame) => {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fill(roundedBoxPath(slab.front));
  ctx.restore();
};

const paintSlabSides = (
  ctx: CanvasRenderingContext2D,
  slab: SlabFrame,
  colors: string[],
) => {
  if (isFlat(slab)) return;

  const { all, right } = sidesRegion(slab);

  ctx.fillStyle = colors[0] ?? '#fff';
  ctx.fill(polygonPath(all));
  ctx.fillStyle = colors[1] ?? colors[0] ?? '#fff';
  ctx.fill(polygonPath(right));
  eraseFace(ctx, slab);
};

const parseHex = (color: string): [number, number, number] | null => {
  const match = /^#([0-9a-f]{6})$/i.exec(color.trim());

  if (!match) return null;

  const value = parseInt(match[1], 16);

  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

/**
 * The slab lines' colour: the side's own, lighter on a dark side and darker
 * on a light one (the broadcast's light blue lines on France's blue, dark
 * red on Iceland's red, orange on Lithuania's yellow).
 */
export const slabLineColor = (color: string): string => {
  const rgb = parseHex(color);

  if (!rgb) return color;

  const linear = rgb.map((channel) => {
    const c = channel / 255;

    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance =
    0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  const [r, g, b] = rgb.map((channel) => channel / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;

  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }

  const lightness = Math.min(
    0.92,
    Math.max(0.08, l + (luminance < 0.15 ? 0.2 : -0.07)),
  );

  return `hsl(${Math.round(((h * 60 + 360) % 360) * 10) / 10}, ${
    Math.round(s * 1000) / 10
  }%, ${Math.round(lightness * 1000) / 10}%)`;
};

const paintSlabLines = (
  ctx: CanvasRenderingContext2D,
  slab: SlabFrame,
  lines: DouzeSlabLine[],
  width: number,
  colors: string[],
) => {
  if (isFlat(slab)) return;

  const { all } = sidesRegion(slab);
  const { front, back } = slab;
  const depth = back.y + back.h - (front.y + front.h);

  if (depth <= 0) return;

  ctx.save();
  ctx.clip(polygonPath(all));
  ctx.strokeStyle = slabLineColor(colors[0] ?? '#fff');
  ctx.lineWidth = width;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  lines.forEach(({ at, slant }) => {
    const x = front.x + at * front.w;
    const top = front.y + front.h;

    ctx.moveTo(x, top);
    ctx.lineTo(x + slant * depth, top + depth);
  });
  ctx.stroke();
  ctx.restore();
  eraseFace(ctx, slab);
};

const smoothstep = (value: number) => {
  const x = Math.min(1, Math.max(0, value));

  return x * x * (3 - 2 * x);
};

/**
 * A lattice of waves flowing right (the 2022 cymatics mesh). Each family is
 * `lines` sinusoids with evenly spread phases; far from the pinch they cross
 * as straight diagonals (the amplitude reaches past the row, which clips
 * them), near it they close into a funnel and pass through a point (the
 * white beam, later the 12 box).
 */
const paintWaveFlow = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  painter: Extract<DouzePainter, { type: 'waveFlow' }>,
  frame: PainterFrame,
  colors: string[],
) => {
  const { rowW, rowH } = frame;
  const cy = h / 2;
  const flow = (painter.speed * rowW * frame.t) / 1000;
  const pinchHalf = painter.pinchWidth * rowW * 0.5;
  const pinchRadius = Math.max(1, painter.pinchRadius * rowW);
  const left = Math.max(0, frame.windowLeftX);
  const right = Math.min(w, frame.windowRightX);

  if (right <= left) return;

  const step = Math.max(2, rowH / 14);
  const families = [
    { wavelength: painter.wavelength, alpha: 0.95 },
    { wavelength: painter.wavelength * 1.18, alpha: 0.4 },
  ];
  const envelope = (x: number) =>
    smoothstep((Math.abs(x - frame.pinchX) - pinchHalf) / pinchRadius);

  const trace = (wavelengthPx: number, amplitude: number, phase: number) => {
    ctx.beginPath();
    for (let x = left; x <= right + step; x += step) {
      const px = Math.min(x, right);
      const y =
        cy +
        amplitude *
          envelope(px) *
          Math.sin(((px - flow) / wavelengthPx) * Math.PI * 2 + phase);

      if (px === left) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
  };

  families.forEach((family) => {
    const wavelengthPx = family.wavelength * rowH;
    const amplitude = painter.amplitude * rowH;

    for (let i = 0; i < painter.lines; i += 1) {
      const phase = (i / painter.lines) * Math.PI * 2;

      ctx.strokeStyle = colors[i % colors.length];
      // A wide faint pass under a thin bright one: the glow, without blur.
      trace(wavelengthPx, amplitude, phase);
      ctx.globalAlpha = 0.18 * family.alpha;
      ctx.lineWidth = painter.lineWidth * 3.5;
      ctx.stroke();
      ctx.globalAlpha = 0.85 * family.alpha;
      ctx.lineWidth = painter.lineWidth;
      ctx.stroke();
    }
  });

  ctx.globalAlpha = 1;

  // Where the lines collapse into one they stack into a hard bright line. In
  // the broadcast they vanish into something white (the beam, the 12 box),
  // so erase them around the pinch with a soft edge.
  const fade = pinchRadius * 0.35;
  const erase = ctx.createLinearGradient(
    frame.pinchX - pinchHalf - fade,
    0,
    frame.pinchX + pinchHalf + fade,
    0,
  );
  const inner = fade / (pinchHalf * 2 + fade * 2);

  erase.addColorStop(0, 'rgba(0,0,0,0)');
  erase.addColorStop(inner, 'rgba(0,0,0,1)');
  erase.addColorStop(1 - inner, 'rgba(0,0,0,1)');
  erase.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = erase;
  ctx.fillRect(frame.pinchX - pinchHalf - fade, 0, (pinchHalf + fade) * 2, h);

  // Soft edges on the window: fade the drawing out at both ends.
  const soft = Math.min((right - left) / 2, rowW * painter.edgeSoftness);

  ctx.globalCompositeOperation = 'destination-in';

  const mask = ctx.createLinearGradient(left, 0, right, 0);
  const span = right - left;

  mask.addColorStop(0, 'rgba(0,0,0,0)');
  mask.addColorStop(soft / span, 'rgba(0,0,0,1)');
  mask.addColorStop(1 - soft / span, 'rgba(0,0,0,1)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
};

type GlitterPainter = Extract<DouzePainter, { type: 'glitter' }>;

/** One glitter dot, in the canvas's px. */
export interface GlitterDot {
  x: number;
  y: number;
  r: number;
  /** Where in its twinkle it starts, 0–1. */
  phase: number;
  /** Index into the painter's colours. */
  color: number;
}

/** The painter's dots for a canvas of this size: the same every frame. */
export const glitterDots = (
  painter: GlitterPainter,
  w: number,
  h: number,
  rowH: number,
): GlitterDot[] => {
  const rand = seededRandom(painter.seed);
  const count = Math.round(
    (painter.density * w * h) / Math.max(1, rowH * rowH),
  );

  return Array.from({ length: count }, () => ({
    x: rand() * w,
    y: rand() * h,
    r: painter.size * rowH * (0.3 + 0.7 * rand() ** 2),
    phase: rand(),
    color: Math.floor(rand() * painter.colors.length),
  }));
};

/** A dot's brightness at `t`: dim most of the time, flaring now and then. */
export const twinkle = (phase: number, t: number, twinkleMs: number) => {
  const wave = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t / twinkleMs + phase));

  return 0.2 + 0.8 * wave * wave;
};

/** A soft dot in a colour, white at its core, drawn once and stamped. */
const dotSprites = new Map<string, HTMLCanvasElement>();
const dotSprite = (doc: Document, color: string): HTMLCanvasElement | null => {
  const cached = dotSprites.get(color);

  if (cached) return cached;

  const sprite = doc.createElement('canvas');
  const ctx = sprite.getContext('2d');

  if (!ctx) return null;

  sprite.width = 32;
  sprite.height = 32;

  // A soft round mask, tinted (gradient stops into a transparent black
  // would grey the dot's rim), then a small white core over it.
  const mask = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);

  mask.addColorStop(0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.4, 'rgba(255,255,255,0.55)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 32, 32);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 32, 32);
  ctx.globalCompositeOperation = 'source-over';

  const core = ctx.createRadialGradient(16, 16, 0, 16, 16, 6);

  core.addColorStop(0, 'rgba(255,255,255,0.9)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, 32, 32);
  dotSprites.set(color, sprite);

  return sprite;
};

const paintGlitter = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  painter: GlitterPainter,
  frame: PainterFrame,
  colors: string[],
) => {
  const sprites = colors.map((color) =>
    dotSprite(ctx.canvas.ownerDocument, color),
  );

  glitterDots(painter, w, h, frame.rowH).forEach((dot) => {
    const sprite = sprites[dot.color];

    if (!sprite) return;

    ctx.globalAlpha = twinkle(dot.phase, frame.t, painter.twinkleMs);
    ctx.drawImage(sprite, dot.x - dot.r, dot.y - dot.r, dot.r * 2, dot.r * 2);
  });
  ctx.globalAlpha = 1;
};

/** One ice shard: a triangle from a base edge to a tip, in the canvas's px. */
export interface IceShard {
  /** The base's middle. */
  x: number;
  y: number;
  /** Where it points, in radians (0: right, π/2: down). */
  angle: number;
  /** Base to tip at full size, and half the base's width. */
  length: number;
  halfWidth: number;
  /** Facets are the ice's body, drawn first; spikes are its splinters. */
  kind: 'facet' | 'dark' | 'light';
  /** Index into the painter's tints (`iceTints`). */
  tint: number;
  /** Opacity at full light. */
  alpha: number;
  /** Where in its shimmer it starts, 0–1. */
  phase: number;
}

/**
 * The painter's shards for a canvas of this size: the same every frame.
 * Scattered a little past the canvas's edges, so the row cuts them as it
 * cuts the broadcast's.
 */
export const iceShards = (
  painter: DouzeIceShardsPainter,
  w: number,
  h: number,
  rowH: number,
): IceShard[] => {
  const rand = seededRandom(painter.seed);
  const unit = Math.max(1, rowH);
  const count = Math.round((painter.density * w * h) / (unit * unit));

  return Array.from({ length: count }, () => {
    const roll = rand();
    const kind: IceShard['kind'] =
      roll < 0.5 ? 'facet' : roll < 0.65 ? 'dark' : 'light';
    // Splinters lean upright or along the diagonals; facets any way.
    const steep = kind !== 'facet' && rand() < 0.6;
    const angle = steep
      ? Math.PI / 2 + (rand() - 0.5) * 1.4 + (rand() < 0.5 ? Math.PI : 0)
      : rand() * Math.PI * 2;
    const size = 0.35 + 0.65 * rand();
    const isFacet = kind === 'facet';

    return {
      x: -0.3 * unit + rand() * (w + 0.6 * unit),
      y: -0.3 * h + rand() * h * 1.6,
      angle,
      length: (isFacet ? 0.6 : 1) * painter.length * unit * size,
      halfWidth:
        unit *
        (isFacet
          ? 0.25 + 0.35 * rand()
          : kind === 'dark'
          ? 0.015 + 0.03 * rand()
          : 0.04 + 0.1 * rand()),
      kind,
      // Facets: mostly the ice's light, some the ice itself or turned
      // toward lavender and green; splinters: white or light (bright), or
      // the deep colour (crevices).
      tint: isFacet
        ? [1, 1, 0, 0, 3, 4, 5][Math.floor(rand() * 7)]
        : kind === 'dark'
        ? 2
        : [5, 5, 1, 0][Math.floor(rand() * 4)],
      alpha: isFacet ? 0.45 + 0.4 * rand() : 0.65 + 0.35 * rand(),
      phase: rand(),
    };
  });
};

const hexOf = ([r, g, b]: [number, number, number]) =>
  `#${[r, g, b]
    .map((channel) =>
      Math.round(Math.min(255, Math.max(0, channel)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/** The colour turned `degrees` round the hue wheel (keeps its lightness). */
const turnHue = (
  [r, g, b]: [number, number, number],
  degrees: number,
): [number, number, number] => {
  // Rotation about the grey axis: a hue turn that keeps the colour's
  // lightness about as it was.
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const k = (1 - cos) / 3;
  const q = Math.sqrt(1 / 3) * sin;

  return [
    r * (cos + k) + g * (k - q) + b * (k + q),
    r * (k + q) + g * (cos + k) + b * (k - q),
    r * (k - q) + g * (k + q) + b * (cos + k),
  ];
};

/**
 * The ice's tints from its three colours (ice, light, deep): those three,
 * the ice turned toward lavender and toward green (the broadcast's facets),
 * and the light halfway to white. A colour that isn't `#rrggbb` stands in
 * for its turns.
 */
export const iceTints = (colors: string[]): string[] => {
  const [ice = '#bfe6f0', light = ice, deep = ice] = colors;
  const iceRgb = parseHex(ice);
  const lightRgb = parseHex(light);

  return [
    ice,
    light,
    deep,
    iceRgb ? hexOf(turnHue(iceRgb, 40)) : ice,
    iceRgb ? hexOf(turnHue(iceRgb, -30)) : ice,
    lightRgb
      ? hexOf([
          (lightRgb[0] + 255) / 2,
          (lightRgb[1] + 255) / 2,
          (lightRgb[2] + 255) / 2,
        ])
      : light,
  ];
};

/**
 * How lit a shard centred at `x` is (0–1) with the band's front at
 * `frontX` and its tail at `tailX`, and how far it has grown (0–1).
 * Nothing ahead of the front's soft edge; brightest just behind the front;
 * fading over the last 0.8 row heights before the tail.
 */
export const iceLight = (
  x: number,
  frontX: number,
  tailX: number,
  rowH: number,
  painter: Pick<DouzeIceShardsPainter, 'softness' | 'grow'>,
): { light: number; grown: number } => {
  const soft = Math.max(1, painter.softness * rowH);
  const behind = frontX - x;

  if (behind < -soft || x < tailX) return { light: 0, grown: 0 };

  const edge = Math.min(1, (behind + soft) / soft);
  const tail = Math.min(1, (x - tailX) / Math.max(1, 0.8 * rowH));
  const nearFront = 0.55 + 0.45 * Math.exp(-Math.max(0, behind) / (3 * rowH));
  const grown = smoothstep(
    (behind + soft) / (soft + Math.max(1, painter.grow * rowH)),
  );

  return { light: edge * tail * nearFront, grown };
};

const shardCache = new WeakMap<
  DouzeIceShardsPainter,
  { key: string; shards: IceShard[] }
>();

/**
 * A shard drawn once per colour and stamped: a soft-edged triangle from
 * its base (left, full height) to its tip (right), brightest at the base.
 * Facets fade less toward the tip than splinters do.
 */
const shardSprites = new Map<string, HTMLCanvasElement>();
const shardSprite = (
  doc: Document,
  color: string,
  facet: boolean,
): HTMLCanvasElement | null => {
  const key = `${facet ? 'f' : 's'}${color}`;
  const cached = shardSprites.get(key);

  if (cached) return cached;

  const sprite = doc.createElement('canvas');
  const ctx = sprite.getContext('2d');

  if (!ctx) return null;

  const w = 96;
  const h = facet ? 64 : 24;
  const pad = 4;

  sprite.width = w;
  sprite.height = h;

  const fill = ctx.createLinearGradient(pad, 0, w - pad, 0);

  fill.addColorStop(0, 'rgba(255,255,255,1)');
  fill.addColorStop(0.55, `rgba(255,255,255,${facet ? 0.75 : 0.5})`);
  fill.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fill;
  // Soft edges: the shape is drawn with a blur once, here, not per frame.
  ctx.filter = 'blur(1px)';
  ctx.beginPath();
  ctx.moveTo(pad, pad);
  ctx.lineTo(w - pad, h / 2);
  ctx.lineTo(pad, h - pad);
  ctx.closePath();
  ctx.fill();
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  shardSprites.set(key, sprite);

  return sprite;
};

const paintIceShards = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  painter: DouzeIceShardsPainter,
  frame: PainterFrame,
  colors: string[],
) => {
  const { rowH, t } = frame;
  const frontX = frame.windowRightX;
  const tailX = frame.windowLeftX;

  if (frontX <= tailX) return;

  const key = `${w}x${h}@${rowH}`;
  let cached = shardCache.get(painter);

  if (!cached || cached.key !== key) {
    cached = { key, shards: iceShards(painter, w, h, rowH) };
    shardCache.set(painter, cached);
  }

  const doc = ctx.canvas.ownerDocument;
  const tints = iceTints(colors);
  const order: IceShard['kind'][] = ['facet', 'light', 'dark'];

  order.forEach((kind) => {
    // Light adds up where shards cross, so the ice glows; its crevices
    // are cut out of it, so what's under the ice shows through them.
    ctx.globalCompositeOperation =
      kind === 'dark' ? 'destination-out' : 'lighter';
    cached.shards.forEach((shard) => {
      if (shard.kind !== kind) return;

      const centreX = shard.x + (Math.cos(shard.angle) * shard.length) / 2;
      const { light, grown } = iceLight(centreX, frontX, tailX, rowH, painter);

      if (light <= 0.01) return;

      const sprite = shardSprite(
        doc,
        tints[shard.tint] ?? tints[0],
        kind === 'facet',
      );

      if (!sprite) return;

      const shimmer =
        0.75 +
        0.25 *
          Math.sin(
            Math.PI * 2 * (t / Math.max(1, painter.shimmerMs) + shard.phase),
          );
      const length = shard.length * (0.25 + 0.75 * grown);
      const strength = kind === 'facet' ? 0.45 : kind === 'dark' ? 0.6 : 0.7;

      ctx.globalAlpha = Math.min(1, strength * shard.alpha * light * shimmer);
      ctx.save();
      ctx.translate(shard.x, shard.y);
      ctx.rotate(shard.angle);
      ctx.drawImage(sprite, 0, -shard.halfWidth, length, shard.halfWidth * 2);
      ctx.restore();
    });
  });
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
};

export const paint = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  painter: DouzePainter,
  frame: PainterFrame,
  colors: string[],
) => {
  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (painter.type) {
    case 'waveFlow':
      paintWaveFlow(ctx, w, h, painter, frame, colors);
      break;
    case 'slabSides':
      if (frame.slab) paintSlabSides(ctx, frame.slab, colors);
      break;
    case 'glitter':
      paintGlitter(ctx, w, h, painter, frame, colors);
      break;
    case 'iceShards':
      paintIceShards(ctx, w, h, painter, frame, colors);
      break;
    case 'slabLines':
      if (frame.slab) {
        paintSlabLines(
          ctx,
          frame.slab,
          painter.lines,
          Math.max(1, painter.width * frame.rowH),
          colors,
        );
      }
      break;
    default:
      break;
  }
};
