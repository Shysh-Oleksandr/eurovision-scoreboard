import { describe, expect, it } from 'vitest';

import { type DesignElement, parseDesign, walkElements } from '../model/design';

import { buildYourYearDesign } from './yourYear';

import {
  ASPECT_RATIO_PRESETS,
  ShareImageAspectRatio,
} from '@/state/generalStore';

const input = {
  title: 'Your 2026 in DouzePoints',
  caption: 'And our 12 points go to…',
  label: 'The season planner',
  fact: 'Your contests crowned Bulgaria 7 times.',
  flag: { countryCode: 'BG' },
};

const visit = (aspectRatio: ShareImageAspectRatio, over = {}) => {
  const els: DesignElement[] = [];

  walkElements(
    buildYourYearDesign({ ...input, ...over, aspectRatio }).elements,
    (el) => els.push(el),
  );

  return els;
};

const texts = (els: DesignElement[]) =>
  els.flatMap((el) =>
    el.type === 'text' && el.text.trim() ? [`${el.id}:${el.text}`] : [],
  );

describe('buildYourYearDesign', () => {
  it.each(Object.values(ShareImageAspectRatio))(
    'is the heart, its fact, the announcement and the label (%s)',
    (aspectRatio) => {
      const els = visit(aspectRatio);

      // Wide draws the heart column first; the words read the same.
      expect([...texts(els)].sort()).toEqual(
        [
          `title:${input.title}`,
          `fact:${input.fact}`,
          `caption:${input.caption}`,
          `label:${input.label}`,
        ].sort(),
      );
      expect(els.find((el) => el.type === 'flag')).toMatchObject({
        countryCode: 'BG',
        shape: 'heart',
      });
    },
  );

  it.each(Object.values(ShareImageAspectRatio))(
    'is a valid design the size of its preset (%s)',
    (aspectRatio) => {
      const design = parseDesign(
        buildYourYearDesign({ ...input, aspectRatio }),
      );

      expect(design.canvas.width).toBe(ASPECT_RATIO_PRESETS[aspectRatio].width);
      expect(design.canvas.height).toBe(
        ASPECT_RATIO_PRESETS[aspectRatio].height,
      );
    },
  );

  it('adds the reason only when given', () => {
    const els = visit(ShareImageAspectRatio.PORTRAIT, {
      why: 'Seven seasons.',
    });

    expect(texts(els)).toContain('why:Seven seasons.');
    expect(texts(visit(ShareImageAspectRatio.PORTRAIT))).not.toContain(
      'why:Seven seasons.',
    );
  });

  it('follows the heart setting and leaves the heart out without a champion', () => {
    const white = visit(ShareImageAspectRatio.SQUARE, {
      use2026WhiteHeart: true,
    }).find((el) => el.type === 'flag');

    expect(white).toMatchObject({ use2026WhiteHeart: true });

    const none = visit(ShareImageAspectRatio.SQUARE, {
      flag: undefined,
      fact: undefined,
    });

    expect(none.some((el) => el.type === 'flag')).toBe(false);
    expect(texts(none)).toEqual([
      `title:${input.title}`,
      `caption:${input.caption}`,
      `label:${input.label}`,
    ]);
  });
});
