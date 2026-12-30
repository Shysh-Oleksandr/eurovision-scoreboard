import { describe, expect, it } from 'vitest';

import { readColor, toHex } from './color';
import {
  addStop,
  barBackground,
  colorAt,
  Gradient,
  gradientAngle,
  gradientFrom,
  moveStop,
  nextFreePlace,
  readGradient,
  removeStop,
  setAngle,
  setKind,
  setStopColor,
  stopPlaces,
  writeGradient,
} from './gradient';
import FIXTURE from './storedColors.fixture.json';

const read = (value: string) => readGradient(value) as Gradient;
const RED = readColor('#ff0000')!;

describe('repairs', () => {
  it.each([
    ['linear-gradient(deg, #f00 0%, #00f 100%)', '0deg'],
    ['linear-gradient(NaNdeg, #f00 0%, #00f 100%)', '0deg'],
    ['linear-gradient(0 deg, #f00 0%, #00f 100%)', '0deg'],
    ['linear-gradient(360 deg,    #f00 0%, #00f 100%)', '360deg'],
  ])('%s', (value, line) => {
    expect(writeGradient(read(value))).toBe(
      `linear-gradient(${line}, #f00 0%, #00f 100%)`,
    );
  });

  it('puts a stop without a number at the start', () => {
    expect(
      writeGradient(read('radial-gradient(circle, #f00 NaN%, #00f 100%)')),
    ).toBe('radial-gradient(circle, #f00 0%, #00f 100%)');
  });

  it('completes a gradient with one stop', () => {
    expect(
      writeGradient(read('linear-gradient(360 deg, RGBA(253, 9, 9, 0.52) 0%)')),
    ).toBe(
      'linear-gradient(360deg, RGBA(253, 9, 9, 0.52) 0%, rgba(253, 9, 9, 0.52) 100%)',
    );
  });

  it('reads hsl() stops', () => {
    const { stops } = read(
      'linear-gradient(90deg, hsl(219, 76%, 26%) 18%, hsla(0, 100%, 50%, 0.25) 80%)',
    );

    expect(stops.map(({ color, at }) => [toHex(color), color.a, at])).toEqual([
      ['#103375', 1, 18],
      ['#FF0000', 0.25, 80],
    ]);
  });
});

describe('unreadable', () => {
  it.each([
    'linear-gradient(',
    'linear-gradient()',
    'linear-gradient(90deg)',
    'linear-gradient(90deg, nonsense 0%, #fff 100%)',
    'linear-gradient(red, #fff)',
    'linear-gradient(90deg, #f00 0%, #00f 100%), linear-gradient(#fff, #000)',
    'conic-gradient(#f00, #00f)',
    'url(x), gradient(',
  ])('%s', (value) => expect(readGradient(value)).toBeNull());
});

describe('what the picker does not edit', () => {
  it.each([
    'radial-gradient(circle at 30% 40%, #f00 0%, #00f 100%)',
    'radial-gradient(ellipse, #f00, #00f)',
    'radial-gradient(#f00, #00f 80%)',
    'linear-gradient(to right, #f00, #0f0, #00f)',
    'linear-gradient(#f00 10% 20%, #00f)',
    'repeating-linear-gradient(45deg, #f00 0px, #00f 10px)',
    'linear-gradient(90deg, #f00 0%, #0f0 80%, #ff0 50%, #00f 100%)',
  ])('%s stays', (value) => {
    expect(writeGradient(read(value))).toBe(value);

    // Another stop's colour changes nothing else.
    const edited = writeGradient(setStopColor(read(value), 0, RED));

    expect(edited.replace(/rgba\(255, 0, 0, 1\)/, '#f00')).toBe(value);
  });

  it('keeps every other stop of a saved gradient as it was written', () => {
    for (const value of FIXTURE.gradients) {
      const gradient = read(value);
      const edits = [
        setStopColor(gradient, 1, RED),
        moveStop(gradient, 1, 33).gradient,
        addStop(gradient, 42).gradient,
        removeStop(gradient, 1).gradient,
        setKind(gradient, gradient.kind === 'linear' ? 'radial' : 'linear'),
      ];

      for (const edited of edits) {
        const texts = edited.stops.map((stop) => stop.text);

        gradient.stops.forEach((stop, i) => {
          if (i !== 1) expect(texts).toContain(stop.text);
        });
        expect(read(writeGradient(edited))).toEqual(edited);
      }
    }
  });
});

describe('places', () => {
  it('are where CSS puts the stops', () => {
    const places = (value: string) => stopPlaces(read(value).stops);

    expect(places('linear-gradient(#f00, #0f0, #00f)')).toEqual([0, 50, 100]);
    expect(places('linear-gradient(#f00 20%, #0f0, #ff0, #00f 80%)')).toEqual([
      20, 40, 60, 80,
    ]);
    expect(places('linear-gradient(#f00 10% 30%, #0f0, #00f)')).toEqual([
      10, 65, 100,
    ]);
    // A stop before its neighbour starts where that one is.
    expect(places('linear-gradient(#f00 0%, #0f0 80%, #00f 50%)')).toEqual([
      0, 80, 80,
    ]);
  });

  it('shows the stops on a straight bar', () => {
    expect(
      barBackground(read('radial-gradient(circle, #f00, #0f0, #00f 90%)')),
    ).toBe(
      'linear-gradient(90deg, rgba(255, 0, 0, 1) 0%, rgba(0, 255, 0, 1) 45%, rgba(0, 0, 255, 1) 90%)',
    );
  });
});

describe('moving a stop', () => {
  const three = 'linear-gradient(90deg, #f00 0%, #0f0 50%, #00f 100%)';

  it('changes only its place', () => {
    const { gradient, index } = moveStop(read(three), 1, 60);

    expect(index).toBe(1);
    expect(writeGradient(gradient)).toBe(three.replace('50%', '60%'));
  });

  it('goes past its neighbours', () => {
    const { gradient, index } = moveStop(read(three), 0, 70);

    expect(index).toBe(1);
    expect(writeGradient(gradient)).toBe(
      'linear-gradient(90deg, #0f0 50%, #f00 70%, #00f 100%)',
    );
  });

  it('leaves neighbours without a place where they were', () => {
    const { gradient } = moveStop(
      read('linear-gradient(#f00, #0f0, #ff0, #00f)'),
      0,
      10,
    );

    expect(writeGradient(gradient)).toBe(
      'linear-gradient(#f00 10%, #0f0 33.33%, #ff0 66.67%, #00f)',
    );
  });

  it('moves both ends of a stretch', () => {
    const { gradient } = moveStop(
      read('linear-gradient(#f00 10% 20%, #00f)'),
      0,
      30,
    );

    expect(writeGradient(gradient)).toBe('linear-gradient(#f00 30% 40%, #00f)');
  });

  it('stays on the bar', () => {
    expect(moveStop(read(three), 1, 140).gradient.stops[1].at).toBe(100);
    expect(moveStop(read(three), 1, -5).gradient.stops[1].at).toBe(0);
  });
});

describe('adding and removing', () => {
  const two = 'linear-gradient(90deg, #f00 0%, #00f 100%)';

  it('adds a stop in the colour that is there', () => {
    const { gradient, index } = addStop(read(two), 50);

    expect(index).toBe(1);
    expect(writeGradient(gradient)).toBe(
      'linear-gradient(90deg, #f00 0%, rgba(128, 0, 128, 1) 50%, #00f 100%)',
    );
  });

  it('mixes see-through colours as browsers do', () => {
    const mixed = colorAt(
      read('linear-gradient(90deg, rgba(255,0,0,0) 0%, #00f 100%)'),
      50,
    );

    expect([toHex(mixed), mixed.a]).toEqual(['#0000FF', 0.5]);
  });

  it('finds the middle after the picked stop, before the last', () => {
    const gradient = read(
      'linear-gradient(90deg, #f00 0%, #0f0 40%, #00f 100%)',
    );

    expect(nextFreePlace(gradient, 0)).toBe(20);
    expect(nextFreePlace(gradient, 2)).toBe(70);
  });

  it('removes one, but keeps two', () => {
    const { gradient, index } = removeStop(addStop(read(two), 50).gradient, 1);

    expect(index).toBe(0);
    expect(writeGradient(gradient)).toBe(two);
    expect(removeStop(gradient, 0).gradient).toBe(gradient);
  });
});

describe('the angle and the kind', () => {
  it.each([
    ['45deg, ', 45],
    ['', 180],
    ['to right, ', 90],
    ['to left top, ', 315],
    ['0.25turn, ', 90],
    ['-90deg, ', -90],
  ])('reads "%s"', (line, angle) => {
    expect(gradientAngle(read(`linear-gradient(${line}#f00, #00f)`))).toBe(
      angle,
    );
  });

  it('writes degrees from 0 to 359', () => {
    const gradient = read('linear-gradient(to right, #f00, #00f)');

    expect(setAngle(gradient, 405).line).toBe('45deg');
    expect(setAngle(gradient, -45).line).toBe('315deg');
    expect(setAngle(gradient, 360).line).toBe('0deg');
  });

  it('changes the kind and nothing else', () => {
    const gradient = read('repeating-linear-gradient(20deg, #f00, #00f 10%)');
    const radial = setKind(gradient, 'radial');

    expect(writeGradient(radial)).toBe(
      'repeating-radial-gradient(circle, #f00, #00f 10%)',
    );
    expect(setKind(radial, 'linear', gradient.line)).toEqual(gradient);
  });

  it('starts a gradient from a solid colour', () => {
    expect(writeGradient(gradientFrom(RED, 'linear'))).toBe(
      'linear-gradient(90deg, rgba(255, 0, 0, 1) 0%, rgba(140, 0, 0, 1) 100%)',
    );
    expect(writeGradient(gradientFrom(readColor('#000')!, 'radial'))).toBe(
      'radial-gradient(circle, rgba(0, 0, 0, 1) 0%, rgba(77, 77, 77, 1) 100%)',
    );
  });
});
