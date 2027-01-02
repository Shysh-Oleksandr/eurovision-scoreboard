import type { Circle, IntroStage } from './types';

/*
 * What moves in a look is drawn on a canvas. As an SVG or as page text it was
 * drawn in tiles, all of them again every frame, and on a sharp screen at
 * 120 Hz some weren't ready: bands and letters were cut off along straight
 * lines (2026-12-28). A canvas shows a frame whole or not at all.
 */

/** Pixels a canvas may have: a big sharp screen gets a little less sharp. */
const MAX_PIXELS = 8e6;

export interface Paint {
  /**
   * Null where there's no canvas: in tests, and once the browser couldn't
   * give it its memory. Read it after `begin`.
   */
  readonly ctx: CanvasRenderingContext2D | null;
  /** Clears it, and measures in the layer's px from here on. */
  begin: () => void;
  /** Gives its memory back now, not when it's collected. */
  release: () => void;
}

/** A canvas as large as the layer, at the bottom of it. */
export const createPaint = ({ layer, width, height }: IntroStage): Paint => {
  const canvas = document.createElement('canvas');
  const ratio = Math.min(
    window.devicePixelRatio || 1,
    Math.sqrt(MAX_PIXELS / Math.max(1, width * height)),
  );

  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  layer.append(canvas);

  let ctx = canvas.getContext('2d');

  return {
    get ctx() {
      return ctx;
    },
    begin: () => {
      if (!ctx) return;
      try {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      } catch {
        // Firefox throws on every call once a canvas has failed, and from a
        // layout effect that took the whole page down (2026-12-29).
        ctx = null;
      }
    },
    release: () => {
      canvas.width = 0;
      canvas.height = 0;
    },
  };
};

export const circlePath = (
  ctx: CanvasRenderingContext2D,
  { x, y, r }: Circle,
) => {
  ctx.moveTo(x + Math.max(0, r), y);
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
};

/** Draws only what's inside the circle, or outside of it. */
export const clipped = (
  ctx: CanvasRenderingContext2D,
  circle: Circle,
  side: 'inside' | 'outside',
  { width, height }: Pick<IntroStage, 'width' | 'height'>,
  paint: () => void,
) => {
  ctx.save();
  ctx.beginPath();
  if (side === 'outside') ctx.rect(0, 0, width, height);
  circlePath(ctx, circle);
  ctx.clip('evenodd');
  paint();
  ctx.restore();
};

/** As `.dp-vote-intro-name.is-top` has it (styles.css). */
const SHADOWS = [
  { blur: 3, y: 1, alpha: 0.45 },
  { blur: 18, y: 3, alpha: 0.35 },
];
/** Room for the widest of them. */
const SHADOW_ROOM = 24;

export interface PaintedName {
  /** Its middle on `x`, `y`. */
  draw: (
    ctx: CanvasRenderingContext2D,
    at: {
      x: number;
      y: number;
      scale: number;
      color: string;
      shadow?: boolean;
    },
  ) => void;
  /** Gives its shadow's memory back, as `Paint.release`. */
  release: () => void;
}

/**
 * Draws a name as the page lays it out: `el` (`createName`) is measured and
 * stays unseen.
 */
export const paintName = (el: HTMLElement): PaintedName => {
  const style = getComputedStyle(el);
  const size = parseFloat(el.style.fontSize) || 1;
  const lines = Array.from(el.childNodes)
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map(({ textContent }) => textContent ?? '')
    .map((line) =>
      el.classList.contains('uppercase')
        ? line.toLocaleUpperCase(document.documentElement.lang || undefined)
        : line,
    );
  const room = {
    width: el.offsetWidth + SHADOW_ROOM * 2,
    height: el.offsetHeight + SHADOW_ROOM * 2,
  };

  el.style.visibility = 'hidden';

  /** The lines, their middle where the pen is. */
  const write = (ctx: CanvasRenderingContext2D) => {
    ctx.font = `${style.fontWeight || 800} ${size}px ${
      style.fontFamily || 'sans-serif'
    }`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${size * -0.01}px`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } =
      ctx.measureText('H');
    // In the middle of its line, as CSS puts it.
    const baseline = ((ascent ?? size * 0.95) - (descent ?? size * 0.25)) / 2;

    lines.forEach((line, i) =>
      ctx.fillText(line, 0, (i - (lines.length - 1) / 2) * size + baseline),
    );
  };

  let shadow: HTMLCanvasElement | null = null;

  // Blurring it anew every frame would cost more than all the rest.
  const getShadow = () => {
    if (shadow) return shadow;

    const ratio = Math.min(window.devicePixelRatio || 1, 2);

    shadow = document.createElement('canvas');
    shadow.width = Math.max(1, Math.round(room.width * ratio));
    shadow.height = Math.max(1, Math.round(room.height * ratio));

    const ctx = shadow.getContext('2d');

    if (!ctx) return shadow;
    // The words themselves are written beside it: only their shadow falls in.
    ctx.setTransform(ratio, 0, 0, ratio, -shadow.width / 2, shadow.height / 2);
    ctx.shadowOffsetX = shadow.width;
    SHADOWS.forEach(({ blur, y, alpha }) => {
      ctx.shadowColor = `rgb(0 0 0 / ${alpha})`;
      ctx.shadowBlur = blur * ratio;
      ctx.shadowOffsetY = y * ratio;
      write(ctx);
    });

    return shadow;
  };

  return {
    draw: (ctx, { x, y, scale, color, shadow: hasShadow }) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      if (hasShadow) {
        ctx.drawImage(
          getShadow(),
          -room.width / 2,
          -room.height / 2,
          room.width,
          room.height,
        );
      }
      ctx.fillStyle = color;
      write(ctx);
      ctx.restore();
    },
    release: () => {
      if (!shadow) return;
      shadow.width = 0;
      shadow.height = 0;
      shadow = null;
    },
  };
};

/** CSS colours a canvas can't take (`var(--accent)`, the theme's) as they are. */
export const resolveColor = (layer: HTMLElement, color: string): string => {
  if (!color.includes('var(')) return color;

  const probe = document.createElement('i');

  probe.style.color = color;
  layer.append(probe);

  const resolved = getComputedStyle(probe).color;

  probe.remove();

  return resolved || '#fff';
};
