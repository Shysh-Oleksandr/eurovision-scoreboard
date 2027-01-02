import { describe, expect, it } from 'vitest';

import { matchPhotos } from './matchPhotos';

const ENTRIES = [
  { code: 'NO', name: 'Norway', artist: 'Kyle Alessandro' },
  { code: 'GR', name: 'Greece', artist: 'Klavdia' },
  { code: 'CH', name: 'Switzerland', artist: 'Zoë Më' },
  { code: 'IS', name: 'Iceland', artist: 'Væb' },
  { code: 'IE', name: 'Ireland' },
  { code: 'MK', name: 'F.Y.R. Macedonia' },
  { code: 'BA', name: 'Bosnia & Herzegovina' },
  { code: 'custom-1', name: 'Їжак', flagCode: 'UA' },
];
const match = (files: string[], filled: string[] = []) =>
  matchPhotos(
    files,
    ENTRIES,
    (e) => (e.code === 'MK' ? ['North Macedonia'] : []),
    (code) => !filled.includes(code),
  ).map((m) => m && (m.isByName ? m.code : `(${m.code})`));

describe('matchPhotos', () => {
  it('a country’s name, whatever stands around it', () => {
    expect(
      match([
        '06_greece-final.JPG',
        'NORWAY.png',
        'Bosnia and Herzegovina 2.webp',
        'north-macedonia.jpg',
        'їжак.jpg',
      ]),
    ).toEqual(['GR', 'NO', 'BA', 'MK', 'custom-1']);
  });

  it('an artist, without the accents', () => {
    expect(match(['zoe me live.jpg', 'Kyle_Alessandro_01.jpg'])).toEqual([
      'CH',
      'NO',
    ]);
  });

  it('a code of its own, not two letters of another word', () => {
    expect(match(['GR.jpg', 'no.png', '03 CH.jpg'])).toEqual([
      'GR',
      'NO',
      'CH',
    ]);
    expect(match(['this is it.jpg', 'grand.jpg', 'no photo.jpg'])).toEqual([
      '(NO)',
      '(GR)',
      '(CH)',
    ]);
    expect(match(['rehearsal IS 2.jpg'])).toEqual(['IS']);
  });

  it('what a camera says means nothing: from the top, in their order', () => {
    expect(match(['IMG_4031.HEIC', '1.jpg', 'DSC 0002.jpg'])).toEqual([
      '(NO)',
      '(GR)',
      '(CH)',
    ]);
  });

  it('names first, the rest into what’s still empty', () => {
    expect(match(['IMG_1.jpg', 'norway.jpg', 'IMG_2.jpg'], ['GR'])).toEqual([
      '(CH)',
      'NO',
      '(IS)',
    ]);
    // A named one replaces the photo that was there.
    expect(match(['greece.jpg'], ['GR'])).toEqual(['GR']);
  });

  it('a second one of a country is like one without a name', () => {
    expect(match(['greece 1.jpg', 'greece 2.jpg'])).toEqual(['GR', '(NO)']);
  });

  it('the longest name wins', () => {
    expect(
      matchPhotos(
        ['guinea bissau.jpg', 'guinea.jpg'],
        [
          { code: 'GN', name: 'Guinea' },
          { code: 'GW', name: 'Guinea-Bissau' },
        ],
        () => [],
        () => true,
      ).map((m) => m?.code),
    ).toEqual(['GW', 'GN']);
  });

  it('a code everyone shares is nobody’s', () => {
    expect(
      matchPhotos(
        ['IMG_1.jpg', 'SE.jpg', 'mira lund.jpg'],
        ['Otto', 'Kajsa', 'Mira Lund'].map((name, i) => ({
          code: `custom-${i}`,
          name,
          flagCode: 'SE',
        })),
        () => [],
        () => true,
      ),
    ).toEqual([
      { code: 'custom-0', isByName: false },
      { code: 'custom-1', isByName: false },
      { code: 'custom-2', isByName: true },
    ]);
  });

  it('more photos than rows', () => {
    const filled = ENTRIES.slice(1).map((e) => e.code);

    expect(match(['a.jpg', 'b.jpg'], filled)).toEqual(['(NO)', null]);
  });
});
