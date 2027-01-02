import gsap from 'gsap';

import { LOOK_TIMES } from '../timings';

import {
  circlePath,
  clipped,
  createPaint,
  paintName,
  resolveColor,
} from './canvas';
import {
  createBoardFade,
  createCircleMask,
  createName,
  createNumber,
  createPart,
  createSong,
  fadeAt,
  isShort,
} from './parts';
import type { BuildScene, Circle, TakenOver } from './types';

/*
 * ESC 2023: a ring in the flag's colours grows from the top left and wipes
 * the board away, the name shrinks to its size inside it, and a second ring
 * rises from below. At the end that one sweeps over everything: the name
 * goes under it, and what follows comes out behind it.
 *
 * In the flag parade the first ring wipes the last card away instead of the
 * board, and every second card is mirrored. The new ring rests short of the
 * corners, so the last card's rings leave by themselves meanwhile, outwards
 * from the middle of its first ring.
 */

const EXIT = LOOK_TIMES.bands.exitMs / 1000;
const END = LOOK_TIMES.bands.totalMs / 1000;
/** The first ring stops here, clear of the name. */
const RING_IN = 0.62;
/** The board fades from here on: the ring rests short of its last rows. */
const BOARD_FADES_AT = 0.3;
/** A card's rings are off the screen this long after the next one started. */
const RINGS_GONE = 0.58;
/** The name comes in after the ring, each copy a little after the last. */
const NAME_AT = 0.1;
const NAME_STEP = 0.075;
const NAME_FROM_SCALE = 7.5;
const BANDS = 3;
/** After that the last card isn't there any more. */
const CARD_GONE = 0.8;

interface Ring {
  x: number;
  y: number;
  /** Its outer edge. */
  r: number;
  /** Where the outer edge rests while the name is read. */
  rest: number;
  /** Width of one band. */
  band: number;
}

export const buildBands: BuildScene = (stage) => {
  const { layer, width, height, area, phone, colors, board, getNext } = stage;
  const { card, previous, mirrored } = stage;
  const mask = createCircleMask(layer);
  const fade = createBoardFade(board);
  // The board inside the zoomed box: a mask on the box itself would be in
  // other px than the page's in some browsers.
  const boardRows =
    board?.querySelector<HTMLElement>('.container-wrapping-flipper') ?? board;

  const paint = createPaint(stage);
  const [first, second = first, third = first] = colors.map((color) =>
    resolveColor(layer, color),
  );
  const right = area.left + area.width;
  const bottom = area.top + area.height;
  const centre = {
    x: area.left + area.width / 2,
    y: area.top + area.height / 2,
  };
  const short = !!card && isShort(stage);
  // A phone on its side is short: the bands follow the smaller measure.
  const band = phone
    ? width * 0.085
    : Math.max(short ? 13 : 18, height * 0.062);

  const room = area.width * (phone ? 0.88 : short ? 0.84 : 0.74);
  const maxName = phone
    ? Math.min(76, area.height * 0.2)
    : Math.min(240, area.height * (short ? 0.24 : 0.17));

  // The name first: the rings rest clear of it.
  const nameEl = createName(stage, area, maxName, room);
  const name = paintName(nameEl);
  /** The white one last, two copies in the flag's colours ahead of it. */
  const names = [second, first, '#fff'].map((color) => ({
    color,
    scale: NAME_FROM_SCALE,
    opacity: 0,
  }));
  const half = { x: nameEl.offsetWidth / 2, y: nameEl.offsetHeight / 2 };
  const air = phone ? 20 : short ? 16 : 44;

  const number = createNumber(
    stage,
    phone ? 1.15 : short ? 0.95 : Math.max(1.2, area.height / 400),
  );
  const song = createSong(
    stage,
    room,
    phone ? 21 : short ? 19 : Math.max(24, area.height * 0.052),
  );
  const gap = phone ? 14 : short ? 8 : Math.max(16, area.height * 0.03);
  const above = number ? number.height + gap : 0;
  const songHalf = song ? song.el.offsetWidth / 2 : 0;
  const below = song ? song.el.offsetHeight + gap : 0;
  // All of the words in the middle, the name where that leaves it.
  const nameY = centre.y + (above - below) / 2;
  const songBottom = nameY + half.y + below;

  // Small, so their masks are drawn in no time.
  const parts = [
    number &&
      createPart(stage, number.el, {
        left: centre.x - number.width / 2,
        top: nameY - half.y - above,
        width: number.width,
        height: number.height,
      }),
    song &&
      createPart(stage, song.el, {
        left: centre.x - songHalf,
        top: nameY + half.y + gap,
        width: songHalf * 2,
        height: below - gap,
      }),
  ].filter((part) => !!part);

  const sweep: Ring = phone
    ? { x: -width * 0.55, y: -height * 0.12, r: 0, rest: width * 1.62, band }
    : {
        x: area.left - area.width * 0.25,
        y: -height * 0.42,
        r: 0,
        rest: right + area.width * 0.12,
        band,
      };
  const rise: Ring = phone
    ? {
        x: width * 0.16,
        y: bottom + width * 0.22,
        r: 0,
        rest: width * 0.78,
        band,
      }
    : {
        x: area.left + area.width * 0.13,
        y: height * 1.16,
        r: 0,
        rest: height * 0.54,
        band,
      };

  // Clear of the name, and of what a card has under it.
  const corners = [
    { x: half.x, low: nameY + half.y * 0.6, bottom: nameY + half.y },
    ...(song ? [{ x: songHalf, low: songBottom, bottom: songBottom }] : []),
  ];

  sweep.rest = Math.max(
    sweep.rest,
    ...corners.map(
      ({ x, low }) =>
        Math.hypot(centre.x + x - sweep.x, low - sweep.y) + band * BANDS + air,
    ),
  );
  rise.rest = Math.max(
    band,
    Math.min(
      rise.rest,
      ...corners.map(
        ({ x, bottom: low }) =>
          Math.hypot(Math.max(0, centre.x - x - rise.x), rise.y - low) - air,
      ),
    ),
  );
  if (mirrored) {
    [sweep, rise].forEach((ring) => {
      ring.x = 2 * centre.x - ring.x;
    });
  }

  // A card's rings leave larger and larger round the middle of the first one:
  // this much, until that one is round the whole screen and the second below.
  const outwards = Math.max(
    Math.max(
      ...[0, width].map((x) => Math.hypot(x - sweep.x, height - sweep.y)),
    ) /
      (sweep.rest - band * BANDS),
    (height - sweep.y) / Math.max(1, rise.y - rise.rest * 1.05 - sweep.y),
  );

  const drawRing = (ctx: CanvasRenderingContext2D, ring: Ring) =>
    [first, second, third].forEach((color, i) => {
      const r = ring.r - ring.band * (i + 0.5);

      if (ring.r <= 0 || r <= 0) return;
      ctx.strokeStyle = color;
      // A hair more, so no line shows between two bands.
      ctx.lineWidth = ring.band + 0.8;
      ctx.beginPath();
      circlePath(ctx, { x: ring.x, y: ring.y, r });
      ctx.stroke();
    });
  /** Under the middle band: what's masked there ends unseen. */
  const under = (ring: Ring) => ({ ...ring, r: ring.r - ring.band * 1.5 });
  const corner = Math.hypot(width, height);

  const leave = gsap.parseEase('power1.in');
  const timeline = gsap.timeline({ paused: true });

  names.forEach((copy, i) => {
    const at = NAME_AT + i * NAME_STEP;

    timeline.to(copy, { scale: 1, duration: 0.56, ease: 'expo.out' }, at);
    timeline.set(copy, { opacity: 1 }, at);
    // Exactly under the white one by now.
    if (i < BANDS - 1) timeline.set(copy, { opacity: 0 }, 0.8);
  });

  if (number) {
    timeline.fromTo(
      number.el,
      { opacity: 0 },
      { opacity: 1, duration: 0.22, ease: 'none' },
      0.34,
    );
  }
  if (song) {
    timeline.fromTo(
      song.el,
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.42, ease: 'expo.out' },
      0.36,
    );
  }

  timeline
    .to(sweep, { r: sweep.rest, duration: RING_IN, ease: 'power2.out' }, 0)
    .to(
      sweep,
      { r: sweep.rest * 1.025, duration: EXIT - RING_IN, ease: 'none' },
      RING_IN,
    )
    .to(
      sweep,
      {
        r: sweep.rest + corner * 1.3,
        duration: END - EXIT - 0.04,
        ease: 'power2.in',
      },
      EXIT,
    )
    .to(rise, { r: rise.rest, duration: 0.62, ease: 'power3.out' }, 0.2)
    .to(
      rise,
      { r: rise.rest * 1.05, duration: EXIT - 0.82, ease: 'none' },
      0.82,
    )
    .to(
      rise,
      {
        r: corner * 1.25 + band * BANDS * 2,
        duration: END - EXIT,
        ease: 'power2.in',
      },
      EXIT,
    )
    .to(
      rise,
      { band: band * 1.9, duration: END - EXIT - 0.06, ease: 'power1.in' },
      EXIT,
    );

  const drawNames = (ctx: CanvasRenderingContext2D) =>
    names.forEach(({ color, scale, opacity }, i) => {
      if (!opacity) return;
      name.draw(ctx, {
        x: centre.x,
        y: nameY,
        scale,
        color,
        shadow: i === BANDS - 1,
      });
    });

  /** The rings, and the names over them as far as `at` lets them show. */
  const drawAt = (at: number, by?: TakenOver) => {
    paint.begin();

    const { ctx } = paint;

    if (!ctx) {
      // No canvas to write it on: the name itself, as it was measured.
      nameEl.style.visibility = at < EXIT && !by ? '' : 'hidden';

      return;
    }

    ctx.save();
    if (by) {
      const share = leave(Math.min(1, by.at / RINGS_GONE));
      const scale = 1 + (outwards - 1) * share;

      ctx.translate(sweep.x, sweep.y);
      ctx.scale(scale, scale);
      ctx.translate(-sweep.x, -sweep.y);
    }
    drawRing(ctx, sweep);
    drawRing(ctx, rise);
    ctx.restore();

    if (at < RING_IN) {
      clipped(ctx, under(sweep), 'inside', stage, () => drawNames(ctx));
    } else if (at < EXIT) drawNames(ctx);
    else clipped(ctx, under(rise), 'outside', stage, () => drawNames(ctx));

    if (by?.ring) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      circlePath(ctx, by.ring);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  };
  const showParts = (circle: Circle, side: 'inside' | 'outside') =>
    parts.forEach((part) => mask.show(part, circle, side));

  const draw = () => {
    const at = timeline.time();

    drawAt(at);

    if (at < EXIT) {
      if (previous) {
        if (at < CARD_GONE) previous.giveWay({ at, ring: under(sweep) });
      } else if (boardRows) {
        // Unseen from then on: its mask can stay until the way out.
        if (at < RING_IN) mask.show(boardRows, under(sweep), 'outside');
      }
      fade.set(
        previous
          ? 0
          : Math.min(
              1,
              Math.max(0, (RING_IN - at) / (RING_IN - BOARD_FADES_AT)),
            ),
      );
      if (at < RING_IN) showParts(under(sweep), 'inside');
      else parts.forEach(mask.open);

      return;
    }

    showParts(under(rise), 'outside');

    const next = getNext();

    if (next === boardRows && board) fade.set(1);
    else fade.set(0);
    if (next) {
      if (at < END) mask.show(next, under(rise), 'inside');
      else mask.release(next);
    }
  };

  timeline.eventCallback('onUpdate', draw);
  draw();

  return {
    timeline,
    clear: () => {
      timeline.kill();
      mask.releaseAll();
      fade.clear();
      paint.release();
      name.release();
      layer.replaceChildren();
    },
    giveWay: (by) => {
      if (!by.ring) {
        layer.style.opacity = String(fadeAt(by.at));

        return;
      }
      drawAt(timeline.time(), by);
      showParts(by.ring, 'outside');
    },
  };
};
