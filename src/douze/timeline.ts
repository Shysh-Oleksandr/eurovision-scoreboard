import type {
  DouzeAnchor,
  DouzeBox,
  DouzeKeyframe,
  DouzeLayer,
  DouzeX,
} from './model';

/** A box in px, relative to the player's positioned parent. */
export interface PxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type AnchorRects = Partial<Record<DouzeAnchor, PxRect>>;

/** The layer's box in px, or null when its anchor isn't on this row. */
export const resolveBox = (
  box: DouzeBox,
  anchors: AnchorRects,
): PxRect | null => {
  const anchor = anchors[box.anchor];
  const anchorY = anchors[box.anchorY ?? box.anchor];
  const { row } = anchors;

  if (!anchor || !anchorY || !row) return null;

  const rh = row.h;
  const w =
    (box.w ?? (box.wRh !== undefined ? 0 : 1)) * anchor.w + (box.wRh ?? 0) * rh;
  const h =
    (box.h ?? (box.hRh !== undefined ? 0 : 1)) * anchorY.h +
    (box.hRh ?? 0) * rh;

  const x = anchor.x + (box.x ?? 0) * anchor.w + (box.xRh ?? 0) * rh;
  const left =
    box.left === undefined ? x : row.x + resolvePosition(box.left, anchors);

  return {
    x: left,
    y: anchorY.y + (box.y ?? 0) * anchorY.h + (box.yRh ?? 0) * rh,
    w: Math.max(0, x + w - left),
    h: Math.max(0, h),
  };
};

/** Closer than this (px) to a clip's side, a box ends on it. */
const FLUSH = 1;

export type Bleed = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

/**
 * How far a clipped box has to reach on each side to cover its clip whole:
 * `px` past the clip on the sides the two share, 0 on the others. The browser
 * puts every animated layer on whole screen pixels by itself, so a box as big
 * as the row could end a pixel short of it, and a line of the row's own
 * colours showed (zoomed boards and previews). The clip ends where the row
 * does.
 */
export const bleedPastClip = (box: PxRect, clip: PxRect, px: number): Bleed => {
  /** `gap`: from the box's side out to the clip's. */
  const side = (gap: number) => (Math.abs(gap) < FLUSH ? gap + px : 0);

  return {
    top: side(box.y - clip.y),
    right: side(clip.x + clip.w - (box.x + box.w)),
    bottom: side(clip.y + clip.h - (box.y + box.h)),
    left: side(box.x - clip.x),
  };
};

/**
 * How far a repainted copy reaches under the parts cut out of it (`cutBy`)
 * that start where it ends: a square total beside the 12 box.
 */
export const bleedUnderCovers = (
  box: PxRect,
  covers: (PxRect | undefined)[],
  px: number,
): Pick<Bleed, 'left' | 'right'> => {
  const meets = (gap: (cover: PxRect) => number) =>
    covers.some((cover) => !!cover && Math.abs(gap(cover)) < FLUSH);

  return {
    left: meets((cover) => cover.x + cover.w - box.x) ? px : 0,
    right: meets((cover) => cover.x - (box.x + box.w)) ? px : 0,
  };
};

/** Less than this (px) between the flag and the row's edge is no gap. */
const FLAG_GAP = 1;

/**
 * Whether the row shows round its flag: a small rectangle, a round flag and
 * (on some rows) a square one don't fill the row's height or start past its
 * left edge. A big rectangle does fill it.
 */
export const flagLeavesGap = ({ row, flag }: AnchorRects): boolean =>
  !!row &&
  !!flag &&
  (flag.x - row.x > FLAG_GAP ||
    flag.y - row.y > FLAG_GAP ||
    row.y + row.h - (flag.y + flag.h) > FLAG_GAP);

/** Whether the part is the flag, or lies over it (the 12 box over the flag). */
export const liesOnFlag = (
  part: DouzeAnchor,
  anchors: AnchorRects,
): boolean => {
  const { flag } = anchors;
  const rect = anchors[part];

  return (
    !!flag &&
    !!rect &&
    rect.x >= flag.x - FLAG_GAP &&
    rect.x + rect.w <= flag.x + flag.w + FLAG_GAP
  );
};

type AnimatedProp = Exclude<keyof DouzeKeyframe, 't' | 'ease'>;

const ANIMATED_PROPS: AnimatedProp[] = [
  'opacity',
  'x',
  'y',
  'scale',
  'scaleX',
  'scaleY',
  'rotate',
  'reveal',
  'revealX',
  'revealLeftX',
  'windowLeft',
  'windowRight',
  'pinch',
];

const DEFAULTS: Required<Pick<DouzeKeyframe, AnimatedProp>> = {
  opacity: 1,
  x: 0,
  y: 0,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  rotate: 0,
  reveal: 1,
  revealX: 0,
  revealLeftX: 0,
  windowLeft: 0,
  windowRight: 0,
  pinch: 0,
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

type FilledKeyframe = Required<Pick<DouzeKeyframe, AnimatedProp | 't'>> & {
  ease?: string;
};

/**
 * Every keyframe with every property filled in. Each property is its own
 * track: a keyframe that leaves it out gets the value interpolated (in time)
 * between the nearest keyframes that set it; before the first and after the
 * last it holds. Values that aren't numbers (`{ centreOn }`) hold from the
 * previous one.
 */
export const fillKeyframes = (keyframes: DouzeKeyframe[]): FilledKeyframe[] => {
  const sorted = [...keyframes].sort((a, b) => a.t - b.t);

  const valueAt = (prop: AnimatedProp, index: number) => {
    const own = sorted[index][prop];

    if (own !== undefined) return own;

    let before = index - 1;

    while (before >= 0 && sorted[before][prop] === undefined) before -= 1;

    let after = index + 1;

    while (after < sorted.length && sorted[after][prop] === undefined) {
      after += 1;
    }

    const previous = before >= 0 ? sorted[before][prop] : undefined;
    const next = after < sorted.length ? sorted[after][prop] : undefined;

    if (previous === undefined) return next ?? DEFAULTS[prop];
    if (
      next === undefined ||
      typeof previous !== 'number' ||
      typeof next !== 'number'
    ) {
      return previous;
    }

    const t0 = sorted[before].t;
    const t1 = sorted[after].t;
    const share = t1 === t0 ? 0 : (sorted[index].t - t0) / (t1 - t0);

    return previous + (next - previous) * share;
  };

  return sorted.map(
    (frame, index) =>
      ({
        ...Object.fromEntries(
          ANIMATED_PROPS.map((prop) => [prop, valueAt(prop, index)]),
        ),
        t: frame.t,
        ease: frame.ease,
      } as FilledKeyframe),
  );
};

const edgeOf = (rect: PxRect, edge: 'left' | 'centre' | 'right' = 'left') =>
  rect.x + (edge === 'left' ? 0 : edge === 'right' ? rect.w : rect.w / 2);

/**
 * Where a fill beside the flag starts, in px (`at: 'fill'`): the flag's
 * right edge, or the row's left edge when the row shows round the flag.
 */
const fillStart = (flag: PxRect, anchors: AnchorRects) =>
  anchors.row && flagLeavesGap(anchors) ? anchors.row.x : flag.x + flag.w;

/**
 * The part edge a placement is on, in px: its `on` edge, or a share of the
 * way from there to its `toward` edge. Null when the part isn't on the row.
 */
const placementEdge = (
  x: Exclude<DouzeX, number>,
  anchors: AnchorRects,
): number | null => {
  const target = anchors[x.on];

  if (!target) return null;

  const from =
    x.at === 'fill'
      ? fillStart(target, anchors)
      : edgeOf(target, x.at ?? 'left');
  const toward = x.toward && anchors[x.toward.on];

  if (!x.toward || !toward) return from;

  return from + (x.share ?? 0) * (edgeOf(toward, x.toward.at ?? 'left') - from);
};

/** A move in px. */
const resolveX = (
  x: DouzeX,
  layerBox: PxRect,
  anchors: AnchorRects,
): number => {
  const rowW = anchors.row?.w ?? 0;

  if (typeof x === 'number') return x * rowW;

  const edge = placementEdge(x, anchors);

  if (edge === null) return 0;

  return (
    edge -
    edgeOf(layerBox, x.align ?? 'left') +
    (x.offset ?? 0) * rowW +
    (x.offsetRh ?? 0) * (anchors.row?.h ?? 0)
  );
};

/** A position in the row, in px from the row's left edge. */
const resolvePosition = (x: DouzeX, anchors: AnchorRects): number => {
  const { row } = anchors;

  if (!row) return 0;
  if (typeof x === 'number') return x * row.w;

  const edge = placementEdge(x, anchors);

  if (edge === null) return 0;

  return edge - row.x + (x.offset ?? 0) * row.w + (x.offsetRh ?? 0) * row.h;
};

/** The state a canvas painter needs at time `t` (linear between keyframes). */
export interface PainterTracks {
  pinch: number;
  windowLeft: number;
  windowRight: number;
}

/**
 * Samples a canvas layer's `pinch` (px from the row's left edge) and window
 * shares at any moment; placements are resolved once, up front.
 */
export const painterSampler = (
  layer: DouzeLayer,
  anchors: AnchorRects,
): ((t: number) => PainterTracks) => {
  const rowW = anchors.row?.w || 1;
  const frames = fillKeyframes(
    layer.keyframes.map((k) =>
      k.pinch === undefined
        ? k
        : { ...k, pinch: resolvePosition(k.pinch, anchors) / rowW },
    ),
  );

  return (t) => {
    if (frames.length === 0) {
      return { pinch: 0, windowLeft: 0, windowRight: 0 };
    }

    let index = frames.findIndex((frame) => frame.t > t);

    if (index === -1) index = frames.length;

    const before = frames[Math.max(0, index - 1)];
    const after = frames[Math.min(frames.length - 1, index)];
    const share =
      after.t === before.t
        ? 0
        : Math.min(1, Math.max(0, (t - before.t) / (after.t - before.t)));
    const lerp = (a: number, b: number) => a + (b - a) * share;

    return {
      pinch: lerp(before.pinch as number, after.pinch as number) * rowW,
      windowLeft: lerp(before.windowLeft, after.windowLeft),
      windowRight: lerp(before.windowRight, after.windowRight),
    };
  };
};

/** A cubic-bezier timing function (CSS), solved for x by Newton then bisection. */
const cubicBezier = (x1: number, y1: number, x2: number, y2: number) => {
  const at = (a: number, b: number, s: number) =>
    3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  const slope = (a: number, b: number, s: number) =>
    3 * a * (1 - s) ** 2 + 6 * (b - a) * s * (1 - s) + 3 * (1 - b) * s * s;

  return (x: number) => {
    if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;

    let s = x;

    for (let i = 0; i < 8; i += 1) {
      const error = at(x1, x2, s) - x;
      const d = slope(x1, x2, s);

      if (Math.abs(error) < 1e-6) return at(y1, y2, s);
      if (Math.abs(d) < 1e-6) break;
      s -= error / d;
    }

    let lo = 0;
    let hi = 1;

    s = x;
    for (let i = 0; i < 40; i += 1) {
      if (at(x1, x2, s) < x) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }

    return at(y1, y2, s);
  };
};

const NAMED_EASES: Record<string, [number, number, number, number]> = {
  ease: [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
};

/**
 * A CSS easing as a function of progress (0..1), as the browser plays a
 * keyframe's `easing`: linear, the named ones, `cubic-bezier()` and
 * `steps()`. Anything else is linear.
 */
export const easingFunction = (ease?: string): ((x: number) => number) => {
  const value = (ease ?? 'linear').trim();

  if (NAMED_EASES[value]) return cubicBezier(...NAMED_EASES[value]);

  const bezier = /^cubic-bezier\(([^)]+)\)$/.exec(value);

  if (bezier) {
    const [x1, y1, x2, y2] = bezier[1].split(',').map(Number);

    if ([x1, y1, x2, y2].every(Number.isFinite)) {
      return cubicBezier(x1, y1, x2, y2);
    }
  }

  const steps = /^steps\(\s*(\d+)\s*(?:,\s*([\w-]+)\s*)?\)$/.exec(value);

  if (steps) {
    const count = Math.max(1, Number(steps[1]));
    const start = steps[2] === 'start' || steps[2] === 'jump-start';

    return (x) =>
      x >= 1 ? 1 : Math.min(1, Math.floor(x * count + (start ? 1 : 0)) / count);
  }

  return (x) => x;
};

/** A transform-origin (`'170% 460%'`, px or keywords) as a point in px. */
export const resolveOrigin = (
  origin: string | undefined,
  box: PxRect,
): { x: number; y: number } => {
  const keywords: Record<string, number> = {
    left: 0,
    top: 0,
    center: 0.5,
    right: 1,
    bottom: 1,
  };
  const [xPart = '50%', yPart = '50%'] = (origin ?? '').trim().split(/\s+/);
  const length = (part: string, size: number) => {
    if (part in keywords) return keywords[part] * size;
    if (part.endsWith('%')) return (parseFloat(part) / 100) * size;

    const px = parseFloat(part);

    return Number.isFinite(px) ? px : size / 2;
  };

  return {
    x: box.x + length(xPart || '50%', box.w),
    y: box.y + length(yPart || '50%', box.h),
  };
};

/** Where a layer's transform puts it at one moment (px; scale about `origin`). */
export interface TransformState {
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  opacity: number;
}

/**
 * Samples a layer's transform at any moment, as its Web Animation plays it
 * (`toWebKeyframes`: each keyframe's ease to the next; placements resolved
 * up front). For painters that draw around a moving layer (`slabSides`).
 * Rotation isn't sampled.
 */
export const transformSampler = (
  layer: DouzeLayer,
  layerBox: PxRect,
  anchors: AnchorRects,
): ((t: number) => TransformState) => {
  const rowW = anchors.row?.w || 1;
  const rowH = anchors.row?.h ?? 0;
  const frames = fillKeyframes(
    layer.keyframes.map((k) =>
      k.x !== undefined && typeof k.x !== 'number'
        ? { ...k, x: resolveX(k.x, layerBox, anchors) / rowW }
        : k,
    ),
  );
  const eases = frames.map((frame) => easingFunction(frame.ease));
  const stateOf = (frame: (typeof frames)[number]): TransformState => ({
    tx: (frame.x as number) * rowW,
    ty: frame.y * rowH,
    sx: frame.scale * frame.scaleX,
    sy: frame.scale * frame.scaleY,
    opacity: frame.opacity,
  });

  return (t) => {
    if (frames.length === 0) {
      return { tx: 0, ty: 0, sx: 1, sy: 1, opacity: 1 };
    }

    const index = frames.findIndex((frame) => frame.t > t);

    if (index === 0) return stateOf(frames[0]);
    if (index === -1) return stateOf(frames[frames.length - 1]);

    const before = frames[index - 1];
    const after = frames[index];
    const share = eases[index - 1](
      after.t === before.t ? 1 : (t - before.t) / (after.t - before.t),
    );
    const a = stateOf(before);
    const b = stateOf(after);
    const lerp = (from: number, to: number) => from + (to - from) * share;

    return {
      tx: lerp(a.tx, b.tx),
      ty: lerp(a.ty, b.ty),
      sx: lerp(a.sx, b.sx),
      sy: lerp(a.sy, b.sy),
      opacity: lerp(a.opacity, b.opacity),
    };
  };
};

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * The layer's keyframes as Web Animations keyframes over the whole
 * animation (`durationMs`), so every layer shares one clock: holding the
 * animation at a moment is setting `currentTime` on each.
 */
export const toWebKeyframes = (
  layer: DouzeLayer,
  layerBox: PxRect,
  anchors: AnchorRects,
  durationMs: number,
  /** How far clipped layers reach past the row (`bleedPastClip`). */
  bleedPx = 0,
): Keyframe[] => {
  const rowW = anchors.row?.w || 1;
  // Placements become row widths first, so the track interpolates.
  const frames = fillKeyframes(
    layer.keyframes.map((k) => {
      const resolved = { ...k };

      if (k.x !== undefined && typeof k.x !== 'number') {
        resolved.x = resolveX(k.x, layerBox, anchors) / rowW;
      }
      if (k.revealX !== undefined && typeof k.revealX !== 'number') {
        resolved.revealX = resolvePosition(k.revealX, anchors) / rowW;
      }
      if (k.revealLeftX !== undefined && typeof k.revealLeftX !== 'number') {
        resolved.revealLeftX = resolvePosition(k.revealLeftX, anchors) / rowW;
      }

      return resolved;
    }),
  );

  if (frames.length === 0) return [];

  const usesRevealX = layer.keyframes.some((k) => k.revealX !== undefined);
  const usesReveal =
    !usesRevealX && layer.keyframes.some((k) => k.reveal !== undefined);
  const rowH = anchors.row?.h ?? 0;
  const usesRevealLeftX =
    usesRevealX && layer.keyframes.some((k) => k.revealLeftX !== undefined);
  const revealEdgeClip = edgeClip(layer, layerBox, anchors, bleedPx);

  const toWeb = (
    frame: (typeof frames)[number],
    offset: number,
    easing?: string,
  ): Keyframe => {
    const tx = round((frame.x as number) * rowW);
    const ty = round(frame.y * rowH);
    const sx = frame.scale * frame.scaleX;
    const sy = frame.scale * frame.scaleY;
    const web: Keyframe = {
      offset,
      opacity: frame.opacity,
      transform: `translate(${tx}px, ${ty}px) rotate(${frame.rotate}deg) scale(${sx}, ${sy})`,
      easing: easing ?? 'linear',
    };

    if (usesReveal) {
      const hidden = round((1 - clamp01(frame.reveal)) * 100);

      web.clipPath =
        layer.revealFrom === 'right'
          ? `inset(0 0 0 ${hidden}%)`
          : `inset(0 ${hidden}% 0 0)`;
    }

    if (usesRevealX) {
      web.clipPath = revealEdgeClip(
        (frame.revealX as number) * rowW,
        usesRevealLeftX ? (frame.revealLeftX as number) * rowW : undefined,
      );
    }

    return web;
  };

  return spanWholeDuration(frames, durationMs, toWeb);
};

/**
 * The clip for a `revealX` edge at `edgeX` (px from the row's left edge):
 * in the row's frame (its height, from its left or to its right end), so
 * every layer on the same track is cut along the same line whatever its
 * own box. Insets aren't clamped, so the edge interpolates in step on every
 * layer (an inset past the box hides it all). `leftX` (a `revealLeftX`
 * edge, px from the row's left edge) moves the window's left side.
 */
const edgeClip = (
  layer: DouzeLayer,
  box: PxRect,
  anchors: AnchorRects,
  bleedPx: number,
): ((edgeX: number, leftX?: number) => string) => {
  const row = anchors.row ?? box;
  // A part layer clips the real part, which may draw past its box (a 12
  // box taller than the row, a shadow): only the moving edge may cut it.
  // A clipped layer keeps what reaches past the row, for its clip to cut.
  const pad = layer.kind === 'part' ? round(row.h) : layer.clipTo ? bleedPx : 0;
  const top = round(row.y - box.y - pad);
  const bottom = round(box.y + box.h - (row.y + row.h) - pad);
  const r = layer.revealEdge === 'round' ? round(row.h / 2) : 0;

  if (layer.revealFrom === 'right') {
    const right = round(box.x + box.w - (row.x + row.w) - pad);

    return (edgeX) =>
      `inset(${top}px ${right}px ${bottom}px ${round(
        row.x + edgeX - box.x,
      )}px round ${r}px 0 0 ${r}px)`;
  }

  const left = round(row.x - box.x - pad);

  return (edgeX, leftX) =>
    `inset(${top}px ${round(box.x + box.w - (row.x + edgeX))}px ${bottom}px ${
      leftX === undefined ? left : round(row.x + leftX - box.x)
    }px round 0 ${r}px ${r}px 0)`;
};

/**
 * Keyframes covering 0..1 of the duration: the first and last values are
 * held before and after the layer's own keyframes (without a frame at offset
 * 0 the browser would use the element's own style, i.e. visible).
 */
const spanWholeDuration = <F extends { t: number; ease?: string }>(
  frames: F[],
  durationMs: number,
  toWeb: (frame: F, offset: number, easing?: string) => Keyframe,
): Keyframe[] => {
  const clampOffset = (t: number) => clamp01(t / durationMs);
  const web: Keyframe[] = [];
  const [first] = frames;
  const last = frames[frames.length - 1];

  if (clampOffset(first.t) > 0) web.push(toWeb(first, 0));

  frames.forEach((frame) => {
    web.push(toWeb(frame, clampOffset(frame.t), frame.ease));
  });

  if (clampOffset(last.t) < 1) web.push(toWeb(last, 1));

  return web;
};

/**
 * The `windowLeft` / `windowRight` keyframes as a clip on the layer's
 * `clipTo` wrapper, or [] when the layer has no window.
 */
export const toWindowKeyframes = (
  layer: DouzeLayer,
  durationMs: number,
): Keyframe[] => {
  const usesWindow = layer.keyframes.some(
    (k) => k.windowLeft !== undefined || k.windowRight !== undefined,
  );

  // Canvas painters draw their own (soft-edged) window.
  if (!layer.clipTo || !usesWindow || layer.kind === 'canvas') return [];

  return spanWholeDuration(
    fillKeyframes(layer.keyframes),
    durationMs,
    (frame, offset, easing) => ({
      offset,
      clipPath: `inset(-100% ${round(
        clamp01(frame.windowRight) * 100,
      )}% -100% ${round(clamp01(frame.windowLeft) * 100)}%)`,
      easing: easing ?? 'linear',
    }),
  );
};
