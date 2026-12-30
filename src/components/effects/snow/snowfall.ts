/**
 * The falling snow (docs/winter-effects.md), drawn on two full-screen
 * canvases by one animation loop:
 * - the back canvas sits under every modal's backdrop and holds the far and
 *   middle bands: many small, slow, dim flakes and the body of the snowfall;
 * - the near canvas sits above every modal (below menus, toasts and sheets)
 *   and holds a few large soft flakes, so the setup and every dialog get
 *   snow without flakes crossing every label.
 * Size, speed and brightness go together within a band, every flake sways
 * on its own slow phase, and the wind turns gradually. Up to 7, intensity
 * adds flakes and makes them a little bigger without making them fall
 * faster; 8–10 turn it into a blizzard (`intensityLevels`).
 *
 * Loaded lazily by `SnowfallAnimation`, only while winter effects show.
 */

export interface FlakeBand {
  /** Flakes on a 1440 × 900 screen; scaled by the screen's area. */
  count: number;
  radius: readonly [number, number];
  /** Fall speed, CSS px per 60 fps frame. */
  speed: readonly [number, number];
  /** Sideways drift, CSS px per frame; the target turns every few seconds. */
  wind: readonly [number, number];
  alpha: readonly [number, number];
  /** Sideways sway, CSS px per frame at its widest. */
  sway: readonly [number, number];
  /** Radians per frame. */
  swayRate: readonly [number, number];
  /** Drawn as a soft-edged sprite (near flakes only). */
  soft?: boolean;
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const REFERENCE_AREA = 1440 * 900;
const MAX_DPR = 2;
/** Frames between wind and speed target changes, before jitter. */
const CHANGE_FRAMES = 200;
/** How much of the gap to a new target a flake closes per frame. */
const EASE_PER_FRAME = 0.01;
/** A sweep's push fades by this factor per frame. */
const SWEEP_DECAY = 0.93;
/** Flakes this far from a sweeping row's path are pushed. */
const SWEEP_REACH_PX = 70;

/**
 * Intensity 1–10 as two dials: `t` runs from light (1) to steady snow (7,
 * as heavy as 10 was before 2026-11-25) by adding flakes; `storm` then
 * takes 8–10 to a blizzard: more and bigger flakes, falling faster and
 * leaning with a stronger wind.
 */
export const intensityLevels = (intensity: number) => {
  const level = Math.min(10, Math.max(1, intensity));

  return {
    t: Math.min(1, (level - 1) / 6),
    storm: Math.max(0, (level - 7) / 3),
  };
};

const scaled = (
  [low, high]: readonly [number, number],
  factor: number,
): [number, number] => [low * factor, high * factor];

/** The far and middle bands (the back canvas), for intensity 1–10. */
export const backBands = (intensity: number): FlakeBand[] => {
  const { t, storm } = intensityLevels(intensity);

  return [
    {
      count: Math.round(40 + 220 * t + 300 * storm),
      radius: [0.5, 1.15 + 0.3 * t + 0.25 * storm],
      speed: scaled([0.32, 0.7], 1 + 1.2 * storm),
      wind: [-0.15 + 0.5 * storm, 0.35 + 0.45 * t + 0.9 * storm],
      alpha: [0.35, 0.7],
      sway: [0.1, 0.3 + 0.15 * storm],
      swayRate: [0.008, 0.02],
    },
    {
      count: Math.round(14 + 80 * t + 116 * storm),
      radius: [1.3, 2 + 0.5 * t + 0.4 * storm],
      speed: scaled([0.65, 1.1], 1 + 1.2 * storm),
      wind: [-0.2 + 0.6 * storm, 0.5 + 0.6 * t + 1.1 * storm],
      alpha: [0.7, 0.95],
      sway: [0.2, 0.45 + 0.2 * storm],
      swayRate: [0.01, 0.025],
    },
  ];
};

/** The near band (the canvas above modals), for intensity 1–10. */
export const nearBands = (intensity: number): FlakeBand[] => {
  const { t, storm } = intensityLevels(intensity);

  return [
    {
      count: Math.round(5 + 17 * t + 22 * storm),
      radius: [2.6, 3.9 + 1.3 * t + 0.6 * storm],
      speed: scaled([1.2, 1.75], 1 + 1 * storm),
      wind: [-0.3 + 0.7 * storm, 0.8 + 0.8 * t + 1.4 * storm],
      alpha: [0.7, 0.95],
      sway: [0.3, 0.7 + 0.3 * storm],
      swayRate: [0.012, 0.03],
      soft: true,
    },
  ];
};

/** Flakes a band gets on a screen of this area (CSS px²). */
export const flakeCount = (
  band: FlakeBand,
  area: number,
  minCount = 0,
): number =>
  Math.max(
    minCount,
    Math.round(
      band.count * Math.min(1.8, Math.max(0.3, area / REFERENCE_AREA)),
    ),
  );

const between = ([low, high]: readonly [number, number]) =>
  low + Math.random() * (high - low);

/**
 * A row moving from `from` to `to` (a new leader climbing) pushes the flakes
 * along its path with it, and those beside the path aside, fading over
 * `SWEEP_REACH_PX`. Returns the push for a flake at (x, y), scaled by
 * `jitter`, or null when it's out of reach; null for no move at all.
 */
export const sweepPushes = (from: Rect, to: Rect) => {
  const fromX = from.left + from.width / 2;
  const fromY = from.top + from.height / 2;
  const dx = to.left + to.width / 2 - fromX;
  const dy = to.top + to.height / 2 - fromY;
  const distance = Math.hypot(dx, dy);

  if (distance < 1) return null;
  const ux = dx / distance;
  const uy = dy / distance;
  // How far the row reaches across its path: its width when it climbs,
  // its height when it moves sideways.
  const halfExtent =
    (Math.abs(uy) * Math.max(from.width, to.width) +
      Math.abs(ux) * Math.max(from.height, to.height)) /
    2;
  const strength = Math.min(4.5, 1.8 + distance / 160);

  return (x: number, y: number, jitter = 1) => {
    const px = x - fromX;
    const py = y - fromY;
    // Along the path (0 at the start, `distance` at the end) and across it.
    const along = px * ux + py * uy;
    const across = px * -uy + py * ux;

    if (along < -SWEEP_REACH_PX || along > distance + SWEEP_REACH_PX) {
      return null;
    }
    const outside = Math.max(0, Math.abs(across) - halfExtent);

    if (outside > SWEEP_REACH_PX) return null;
    const push = strength * (1 - outside / SWEEP_REACH_PX) * jitter;
    const aside = (across < 0 ? -1 : 1) * push * 0.45;

    return { x: ux * push - uy * aside, y: uy * push + ux * aside };
  };
};

interface Flake {
  band: FlakeBand;
  x: number;
  y: number;
  radius: number;
  alpha: number;
  speed: number;
  targetSpeed: number;
  wind: number;
  targetWind: number;
  phase: number;
  swayRate: number;
  sway: number;
  nextChange: number;
  age: number;
  /** A sweeping row's push, fading. */
  pushX: number;
  pushY: number;
}

let softSprite: HTMLCanvasElement | null = null;

const getSoftSprite = () => {
  if (softSprite) return softSprite;
  const canvas = document.createElement('canvas');

  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');

  if (context) {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);

    gradient.addColorStop(0, 'rgb(255 255 255 / 100%)');
    gradient.addColorStop(0.42, 'rgb(255 255 255 / 92%)');
    gradient.addColorStop(1, 'rgb(255 255 255 / 0%)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
  }
  softSprite = canvas;

  return canvas;
};

class SnowField {
  private readonly context: CanvasRenderingContext2D | null;

  private flakes: Flake[] = [];

  private width = 0;

  private height = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private bands: FlakeBand[],
    private readonly minCount: number,
  ) {
    this.context = canvas.getContext('2d');
    this.resize();
  }

  resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    const areaChanged =
      Math.abs(width * height - this.width * this.height) >
      0.25 * Math.max(1, this.width * this.height);

    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.context?.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (areaChanged) this.populate();
  }

  setBands(bands: FlakeBand[]) {
    this.bands = bands;
    this.populate();
  }

  /** New flakes spread over the whole screen, so it never starts empty. */
  private populate() {
    const area = this.width * this.height;
    const flakes: Flake[] = [];

    for (const band of this.bands) {
      const count = flakeCount(band, area, band.soft ? this.minCount : 0);

      for (let i = 0; i < count; i += 1) {
        flakes.push({
          band,
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          radius: between(band.radius),
          // Steps of 0.05, so flakes of one band batch into a few fills.
          alpha: Math.round(between(band.alpha) * 20) / 20,
          speed: between(band.speed),
          targetSpeed: between(band.speed),
          wind: between(band.wind),
          targetWind: between(band.wind),
          phase: Math.random() * Math.PI * 2,
          swayRate: between(band.swayRate),
          sway: between(band.sway),
          nextChange: Math.random() * CHANGE_FRAMES,
          age: 0,
          pushX: 0,
          pushY: 0,
        });
      }
    }
    flakes.sort((a, b) => a.alpha - b.alpha);
    this.flakes = flakes;
  }

  step(frames: number) {
    const decay = SWEEP_DECAY ** frames;

    for (const flake of this.flakes) {
      flake.age += frames;
      if (flake.age > flake.nextChange) {
        flake.targetSpeed = between(flake.band.speed);
        flake.targetWind = between(flake.band.wind);
        flake.nextChange =
          flake.age + CHANGE_FRAMES * (0.6 + Math.random() * 0.8);
      }
      const ease = Math.min(1, EASE_PER_FRAME * frames);

      flake.speed += (flake.targetSpeed - flake.speed) * ease;
      flake.wind += (flake.targetWind - flake.wind) * ease;
      flake.phase += flake.swayRate * frames;
      flake.y += (flake.speed + flake.pushY) * frames;
      flake.x +=
        (flake.wind + Math.sin(flake.phase) * flake.sway + flake.pushX) *
        frames;
      flake.pushX *= decay;
      flake.pushY *= decay;

      const reach = flake.radius * 3;

      if (flake.y - reach > this.height) {
        flake.y = -reach;
        flake.x = Math.random() * this.width;
      } else if (flake.y + reach < -40) {
        // Pushed off the top by a sweep: let it fall back in.
        flake.y = -reach;
      }
      if (flake.x - reach > this.width) flake.x = -reach;
      else if (flake.x + reach < 0) flake.x = this.width + reach;
    }
  }

  draw() {
    const { context } = this;

    if (!context) return;
    context.clearRect(0, 0, this.width, this.height);
    context.fillStyle = '#fff';

    // Hard flakes in batches of one alpha (the list is sorted by alpha).
    let batchAlpha = -1;
    let open = false;

    for (const flake of this.flakes) {
      if (flake.band.soft) continue;
      if (flake.alpha !== batchAlpha) {
        if (open) context.fill();
        batchAlpha = flake.alpha;
        context.globalAlpha = batchAlpha;
        context.beginPath();
        open = true;
      }
      context.moveTo(flake.x + flake.radius, flake.y);
      context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
    }
    if (open) context.fill();

    const sprite = getSoftSprite();

    for (const flake of this.flakes) {
      if (!flake.band.soft) continue;
      const size = flake.radius * 2.6;

      context.globalAlpha = flake.alpha;
      context.drawImage(
        sprite,
        flake.x - size / 2,
        flake.y - size / 2,
        size,
        size,
      );
    }
    context.globalAlpha = 1;
  }

  /** A row moved from `from` to `to`: see `sweepPushes`. */
  sweep(from: Rect, to: Rect) {
    const pushOf = sweepPushes(from, to);

    if (!pushOf) return;
    for (const flake of this.flakes) {
      const push = pushOf(flake.x, flake.y, 0.6 + Math.random() * 0.6);

      if (push) {
        flake.pushX += push.x;
        flake.pushY += push.y;
      }
    }
  }
}

export interface SnowfallController {
  setIntensity: (intensity: number) => void;
  /** A row moved from `from` to `to` (viewport px): sweep the snow. */
  sweep: (from: Rect, to: Rect) => void;
  destroy: () => void;
}

/** Fewest near flakes on any screen, so a phone still sees snow. */
const MIN_NEAR_FLAKES = 6;

/** Wakes this long before a capped frame is due, to catch its refresh (ms). */
const WAKE_EARLY_MS = 4;

export function startSnowfall(
  backCanvas: HTMLCanvasElement,
  nearCanvas: HTMLCanvasElement,
  intensity: number,
  /** Draws at most this often; the flakes fall as fast as ever. */
  maxFps?: number,
): SnowfallController {
  const back = new SnowField(backCanvas, backBands(intensity), 0);
  const near = new SnowField(nearCanvas, nearBands(intensity), MIN_NEAR_FLAKES);
  const fields = [back, near];
  let frame = 0;
  let last = performance.now();
  let resizeTimer: number | undefined;
  let wakeTimer: number | undefined;

  // Asleep between capped frames: a frame asked for and skipped still costs.
  const scheduleNext = () => {
    if (!maxFps) {
      frame = requestAnimationFrame(tick);

      return;
    }
    wakeTimer = window.setTimeout(() => {
      frame = requestAnimationFrame(tick);
    }, 1000 / maxFps - WAKE_EARLY_MS);
  };

  const tick = (now: number) => {
    // Long gaps (a hidden tab) don't fling the flakes.
    const frames = Math.min(3, (now - last) / (1000 / 60));

    last = now;
    for (const field of fields) {
      field.step(frames);
      field.draw();
    }
    scheduleNext();
  };

  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      for (const field of fields) field.resize();
    }, 150);
  };

  frame = requestAnimationFrame(tick);
  window.addEventListener('resize', onResize);

  return {
    setIntensity: (next) => {
      back.setBands(backBands(next));
      near.setBands(nearBands(next));
    },
    sweep: (from, to) => {
      for (const field of fields) field.sweep(from, to);
    },
    destroy: () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(wakeTimer);
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
    },
  };
}
