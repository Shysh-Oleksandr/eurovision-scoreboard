import gsap from 'gsap';

import { getVoterHeart } from '../colors';
import { LOOK_TIMES } from '../timings';

import { createPaint, resolveColor } from './canvas';
import {
  createBoardFade,
  createName,
  createNumber,
  createSong,
  fadeAt,
  isShort,
  svgEl,
} from './parts';
import type { BuildScene, IntroStage } from './types';

import {
  HEART_2026_ASPECT,
  HEART_2026_HEIGHT,
  HEART_2026_OUTER_PATH,
  HEART_2026_OUTLINE_PATH,
  HEART_2026_VIEWBOX,
  HEART_2026_WIDTH,
  heart2026MaskStyle,
} from '@/graphics/elements/eurovisionHeart';
import { getFlagPath } from '@/helpers/getFlagPath';
import type { BaseCountry } from '@/models';
import { isJurorCode, jurorInitials } from '@/state/jurors';

/*
 * ESC 2026: the flag in a heart grows where the board was, thin hearts in its
 * colours spread from it, and the name stands under it. At the end the heart
 * grows past the screen and fades over what follows.
 *
 * In the flag parade the next heart grows inside the last one, whose words go
 * at once.
 */

const EXIT = LOOK_TIMES.heart.exitMs / 1000;
const END = LOOK_TIMES.heart.totalMs / 1000;
const BOARD_OUT = 0.16;
const HEART_AT = 0.1;
/** The last card's heart shows round the new one until about here. */
const COVERED_FROM = 0.26;
const COVERED_AT = 0.4;

/** A flag or a picture with no heart of its own, cut to one. */
const createCutHeart = ({ voter }: IntroStage): HTMLElement => {
  const box = document.createElement('div');
  const inside = document.createElement('div');
  const isJuror = isJurorCode(voter.code);
  const src = isJuror ? voter.flag : getFlagPath(voter as BaseCountry);
  const outline = svgEl('svg', { viewBox: HEART_2026_VIEWBOX });

  Object.assign(inside.style, heart2026MaskStyle);
  inside.className = 'dp-vote-intro-cut';

  const showInitials = () => {
    const initials = document.createElement('span');

    initials.textContent = jurorInitials(voter.name);
    inside.replaceChildren(initials);
  };

  if (src) {
    const img = document.createElement('img');

    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    // A juror's link that fails: the initials, as in the window.
    img.onerror = showInitials;
    img.src = src;
    inside.append(img);
  } else {
    showInitials();
  }

  outline.append(svgEl('path', { d: HEART_2026_OUTLINE_PATH, fill: '#fff' }));
  box.append(inside, outline);

  return box;
};

const createHeart = (stage: IntroStage): HTMLElement => {
  const heart = getVoterHeart(stage.voter);
  const el = document.createElement('div');

  el.className = 'dp-vote-intro-heart';

  if (heart) {
    const img = document.createElement('img');

    img.alt = '';
    img.onerror = () => el.replaceChildren(createCutHeart(stage));
    img.src = heart;
    el.append(img);
  } else {
    el.append(createCutHeart(stage));
  }

  return el;
};

export const buildHeart: BuildScene = (stage) => {
  const { layer, area, phone, colors, board, getNext } = stage;
  const { card, previous, mirrored } = stage;
  const paint = createPaint(stage);
  const fade = createBoardFade(board);
  const [first, second = first, third = first] = colors.map((color) =>
    resolveColor(layer, color),
  );
  const centreX = area.left + area.width / 2;

  const short = !!card && isShort(stage);

  // A card's words first: a phone on its side has little left for the heart.
  const room = area.width * (phone ? 0.88 : short ? 0.9 : 0.74);
  const maxName = card
    ? Math.min(phone ? 50 : 150, area.height * 0.125)
    : Math.min(phone ? 50 : 150, area.height * 0.13);
  // The number stands before the name, as on a row of the board.
  const number = createNumber(
    stage,
    phone ? 1.15 : short ? 0.9 : Math.max(1.1, area.height / 440),
  );
  const side = number ? number.width + (phone ? 10 : short ? 9 : 18) : 0;
  const name = createName(stage, area, maxName, room - side);
  const song = createSong(
    stage,
    room,
    phone ? 21 : short ? 18 : Math.max(24, area.height * 0.05),
  );
  const songGap = phone ? 12 : short ? 5 : 14;
  const songHeight = song ? songGap + song.el.offsetHeight : 0;
  const cardGap = phone ? 16 : short ? 8 : 20;

  const height = card
    ? Math.min(
        area.height - cardGap - name.offsetHeight - songHeight,
        area.height * 0.52,
        area.width * (phone ? 0.6 : 0.42),
      )
    : Math.min(area.height * 0.5, area.width * (phone ? 0.62 : 0.42));
  const gap = card ? cardGap : phone ? 20 : Math.max(10, height * 0.07);

  // Outlines, so they cross nothing for long and never muddy the colours.
  const ripples = [first, second, third, '#fff'].map((color, i) => ({
    color,
    width: Math.max(3, (phone ? 9 : height / 27) - i * 2),
    scale: 0.05,
    opacity: 0,
  }));
  const outline =
    typeof Path2D === 'undefined' ? null : new Path2D(HEART_2026_OUTER_PATH);

  const heart = createHeart(stage);

  layer.append(heart);
  // The words over it, while it grows.
  [number?.el, name, song?.el].forEach((el) => el && layer.append(el));

  name.classList.add('is-top');

  const wordsHeight = gap + name.offsetHeight + songHeight;
  // From card to card the heart stays where most of them have it.
  const usualHeight = card
    ? gap + maxName + songGap + (phone ? 50 : area.height * 0.06)
    : 0;
  // The heart and the words together in the middle of the board's place.
  const top =
    area.top +
    Math.max(
      0,
      (area.height - height - Math.max(usualHeight, wordsHeight)) / 2,
    );
  const centreY = top + height / 2;

  Object.assign(heart.style, {
    left: `${centreX}px`,
    top: `${centreY}px`,
    width: `${height * HEART_2026_ASPECT}px`,
    height: `${height}px`,
    fontSize: `${height * 0.24}px`,
  });
  name.style.top = `${top + height + gap}px`;
  if (number) {
    name.style.left = `${centreX + side / 2}px`;
    number.place(
      centreX - side / 2 - name.offsetWidth / 2,
      top + height + gap + (name.offsetHeight - number.height) / 2,
    );
  }
  if (song) {
    song.place(centreX, top + height + gap + name.offsetHeight + songGap);
    gsap.set(song.el, { xPercent: -50 });
  }
  gsap.set(heart, { xPercent: -50, yPercent: -50 });
  gsap.set(name, { xPercent: -50 });

  const timeline = gsap.timeline({ paused: true });

  ripples.forEach((ripple, i) => {
    const at = 0.16 + i * 0.08;

    timeline
      .fromTo(
        ripple,
        { scale: 0.05 },
        {
          scale: 2.9 - i * 0.44,
          duration: 0.95 + i * 0.1,
          ease: 'power3.out',
        },
        at,
      )
      .fromTo(
        ripple,
        { opacity: 0 },
        { opacity: 1, duration: 0.1, ease: 'none' },
        at,
      )
      // Gone before the name is read.
      .to(
        ripple,
        { opacity: 0, duration: 0.36, ease: 'power1.in' },
        0.44 + i * 0.09,
      );
  });

  timeline
    .fromTo(
      heart,
      { scale: 0.04, rotation: mirrored ? 14 : -14, autoAlpha: 0 },
      { scale: 1, rotation: 0, duration: 0.66, ease: 'expo.out' },
      HEART_AT,
    )
    .to(heart, { autoAlpha: 1, duration: 0.06, ease: 'none' }, HEART_AT)
    .to(
      heart,
      { scale: 1.05, duration: EXIT - HEART_AT - 0.66, ease: 'none' },
      HEART_AT + 0.66,
    )
    .fromTo(
      name,
      { opacity: 0, y: 22 },
      { opacity: 1, y: 0, duration: 0.4, ease: 'expo.out' },
      0.32,
    )
    .to(heart, { scale: 4.6, duration: END - EXIT, ease: 'power2.in' }, EXIT)
    .to(heart, { opacity: 0, duration: 0.34, ease: 'none' }, EXIT + 0.2);

  if (number) {
    timeline.fromTo(
      number.el,
      { opacity: 0 },
      { opacity: 1, duration: 0.2, ease: 'none' },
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

  const words = [name, number?.el, song?.el].filter((el) => !!el);

  timeline.to(words, { opacity: 0, duration: 0.18, ease: 'none' }, EXIT);

  const draw = () => {
    const at = timeline.time();

    paint.begin();
    ripples.forEach(({ color, width: lineWidth, scale, opacity }) => {
      const { ctx } = paint;

      if (!ctx || !outline || opacity <= 0) return;

      const k = (scale * height) / HEART_2026_HEIGHT;

      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.strokeStyle = color;
      ctx.lineJoin = 'round';
      ctx.translate(centreX, centreY);
      ctx.scale(k, k);
      ctx.translate(-HEART_2026_WIDTH / 2, -HEART_2026_HEIGHT / 2);
      ctx.lineWidth = lineWidth / k;
      ctx.stroke(outline);
      ctx.restore();
    });

    if (previous && at < EXIT) {
      if (at < COVERED_AT + 0.1) previous.giveWay({ at });
      fade.set(0);
    } else if (at < EXIT) fade.set(Math.max(0, 1 - at / BOARD_OUT));
    // The list comes in by itself; the board fades back in.
    else if (board && getNext() && board.contains(getNext())) {
      fade.set(Math.min(1, (at - EXIT) / (END - EXIT)));
    } else fade.set(0);
  };

  timeline.eventCallback('onUpdate', draw);
  draw();

  return {
    timeline,
    clear: () => {
      timeline.kill();
      fade.clear();
      paint.release();
      layer.replaceChildren();
    },
    giveWay: (by) => {
      words.forEach((el) => {
        el.style.opacity = String(fadeAt(by.at));
      });
      heart.style.opacity = String(
        Math.min(
          1,
          Math.max(0, 1 - (by.at - COVERED_FROM) / (COVERED_AT - COVERED_FROM)),
        ),
      );
    },
  };
};
