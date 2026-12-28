import { describe, expect, it } from 'vitest';

import { fitWinner, POLE_WIDTH } from './layout';
import { easeOut, swing } from './motion';

const SCREENS = [
  { name: 'small phone', width: 320, height: 568 },
  { name: 'phone', width: 390, height: 844 },
  { name: 'phone on its side', width: 844, height: 390 },
  { name: 'small phone on its side', width: 667, height: 320 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'laptop', width: 1440, height: 900 },
  { name: 'short window', width: 1280, height: 600 },
  { name: 'big screen', width: 2560, height: 1440 },
];

describe('fitWinner', () => {
  for (const style of ['flag', 'row'] as const) {
    for (const { name, width, height } of SCREENS) {
      it(`keeps the ${style} popup on a ${name}`, () => {
        for (const textHeight of [130, 250]) {
          const { side, flag, text, row } = fitWinner(
            style,
            width,
            height,
            textHeight,
          );

          expect(flag.left).toBeGreaterThanOrEqual(0);
          expect(flag.top).toBeGreaterThanOrEqual(0);
          expect(flag.left + flag.width).toBeLessThanOrEqual(width);
          expect(text.left + text.width).toBeLessThanOrEqual(width);
          expect(
            text.top + Math.min(textHeight, text.maxHeight),
          ).toBeLessThanOrEqual(height);
          // The words never lie on the flag.
          if (side) {
            expect(text.left).toBeGreaterThan(flag.left + flag.width);
          } else {
            expect(text.top).toBeGreaterThan(flag.top + flag.height);
          }
          if (style === 'row') {
            expect(row.left).toBeGreaterThanOrEqual(0);
            expect(row.left + row.width).toBeLessThanOrEqual(width);
            expect(row.top).toBeLessThan(flag.top + flag.height);
          } else {
            expect(flag.left).toBeGreaterThanOrEqual(POLE_WIDTH);
          }
        }
      });
    }
  }

  it('makes the flag smaller for more words, not the words', () => {
    const short = fitWinner('flag', 390, 600, 180);
    const long = fitWinner('flag', 390, 600, 320);

    expect(long.flag.width).toBeLessThan(short.flag.width);
    expect(long.text.width).toBe(short.text.width);
  });
});

describe('the motion', () => {
  it('swings past its place once and settles', () => {
    expect(swing(0, 3.5, 4.7)).toBe(1);
    expect(swing(700, 3.5, 4.7)).toBeLessThan(0);
    expect(Math.abs(swing(3000, 3.5, 4.7))).toBeLessThan(0.001);
  });

  it('eases from 0 to 1', () => {
    expect(easeOut(-1)).toBe(0);
    expect(easeOut(1)).toBe(1);
  });
});
