import { describe, expect, it } from 'vitest';

import { draftFromTheme, type ThemeDraft } from '../draft/model';

import { isRichColorKey, TABLE_KEYS } from './boardColors';
import {
  abilitiesOf,
  baseColor,
  colorOf,
  douzeColors,
  isColorChanged,
  themePalette,
  withColors,
} from './themeColors';

const draftOf = (year = '2026', patch: Partial<ThemeDraft> = {}) => ({
  ...draftFromTheme(null, 'new', year),
  ...patch,
});
const withMode = (
  mode: ThemeDraft['options']['douzePointsAnimationMode'],
  douzeOptions: ThemeDraft['douzeOptions'] = null,
) => {
  const draft = draftOf();

  return {
    ...draft,
    douzeOptions,
    options: { ...draft.options, douzePointsAnimationMode: mode },
  };
};

/** The fields of the old Colors tab, one by one. */
const OLD_FIELDS = `
juryBg juryCountryText juryPointsBg juryPointsText juryLastPointsBg
juryLastPointsText juryReceivedBg juryReceivedText juryReceivedPointsBg
juryReceivedPointsText juryPlaceContainerBg juryPlaceText
juryVotingBg juryVotingText juryVotingPointsBg juryVotingPointsText
televoteUnfinishedBg televoteUnfinishedText televoteUnfinishedPointsBg
televoteUnfinishedPointsText televoteLastPointsBg televoteLastPointsText
televoteUnfinishedPlaceContainerBg televoteUnfinishedPlaceText
televoteActiveBg televoteActiveText televoteActivePointsBg
televoteActivePointsText televoteActiveLastPointsBg
televoteActiveLastPointsText televoteActivePlaceContainerBg
televoteActivePlaceText televoteOutline
televoteFinishedBg televoteFinishedText televoteFinishedPointsBg
televoteFinishedPointsText televoteFinishedLastPointsBg
televoteFinishedLastPointsText televoteFinishedPlaceContainerBg
televoteFinishedPlaceText
unqualifiedBg unqualifiedText unqualifiedPointsBg unqualifiedPointsText
unqualifiedLastPointsBg unqualifiedLastPointsText
unqualifiedPlaceContainerBg unqualifiedPlaceText
leaderPlaceContainerBg leaderPlaceText
activeBg activeText inactiveBg inactiveText`
  .trim()
  .split(/\s+/)
  .map((key) =>
    /^(in)?active/.test(key) ? `panelInfo.${key}` : `countryItem.${key}`,
  );

describe('the table of colours', () => {
  it('has all 55 exactly once', () => {
    expect(OLD_FIELDS).toHaveLength(55);
    expect(TABLE_KEYS).toHaveLength(55);
    expect(new Set(TABLE_KEYS)).toEqual(new Set(OLD_FIELDS));
  });

  it('allows gradients behind rows, place numbers and the strip', () => {
    expect(TABLE_KEYS.filter(isRichColorKey)).toEqual([
      'countryItem.juryBg',
      'countryItem.juryPlaceContainerBg',
      'countryItem.juryReceivedBg',
      'countryItem.juryVotingBg',
      'countryItem.televoteUnfinishedBg',
      'countryItem.televoteUnfinishedPlaceContainerBg',
      'countryItem.televoteActiveBg',
      'countryItem.televoteActivePlaceContainerBg',
      'countryItem.televoteFinishedBg',
      'countryItem.televoteFinishedPlaceContainerBg',
      'countryItem.unqualifiedBg',
      'countryItem.unqualifiedPlaceContainerBg',
      'countryItem.leaderPlaceContainerBg',
      'panelInfo.activeBg',
      'panelInfo.inactiveBg',
    ]);
  });
});

describe('changing colours', () => {
  const KEY = 'countryItem.juryBg';

  it('keeps a change, and forgets one back to the base’s value', () => {
    const changed = withColors(draftOf(), [KEY], '210 50% 40%');

    expect(changed.overrides).toEqual({ [KEY]: '210 50% 40%' });
    expect(isColorChanged(changed, KEY)).toBe(true);

    const back = withColors(changed, [KEY], baseColor('2026', KEY));

    expect(back.overrides).toEqual({});
    expect(withColors(changed, [KEY], undefined).overrides).toEqual({});
  });

  it('keeps a hex close to the base’s, and other keys it doesn’t know', () => {
    const draft = draftOf('2026', {
      overrides: { 'countryItem.juryHoverBg': '1 2% 3%' },
    });
    const close = withColors(draft, [KEY], '0 0% 99.61%');

    expect(close.overrides[KEY]).toBe('0 0% 99.61%');
    expect(close.overrides['countryItem.juryHoverBg']).toBe('1 2% 3%');
  });

  it('keeps an optional colour that looks like its stand-in', () => {
    const LEADER = 'countryItem.leaderPlaceContainerBg';
    const standIn = colorOf(draftOf(), LEADER);

    expect(standIn).toBe(
      baseColor('2026', 'countryItem.televoteFinishedPlaceContainerBg'),
    );
    expect(isColorChanged(draftOf(), LEADER)).toBe(false);
    expect(withColors(draftOf(), [LEADER], standIn).overrides).toEqual({
      [LEADER]: standIn,
    });
  });

  it('changes the animation’s own colours and the veil', () => {
    const draft = withMode('year2026', { speed: 1.5 });
    const custom = withColors(draft, ['douze.custom.0'], '0 100% 50%');

    expect(custom.douzeOptions).toMatchObject({
      speed: 1.5,
      colors: 'custom',
    });
    expect(custom.douzeOptions?.custom?.[0]).toBe('#ff0000');
    expect(colorOf(custom, 'douze.custom.0')).toBe('#ff0000');

    const veil = withColors(withMode('year2022'), ['douze.veil'], '#123456');

    expect(veil.douzeOptions).toEqual({ veil: '#123456' });
    expect(withColors(veil, ['douze.veil'], undefined).douzeOptions).toBeNull();
  });
});

describe('the colours in this theme', () => {
  it('holds every colour on the board once, most used first', () => {
    const palette = themePalette(draftOf());
    const refs = palette.flatMap((color) => color.refs);

    expect(new Set(refs).size).toBe(refs.length);
    expect(palette.map((color) => color.refs.length)).toEqual(
      palette.map((color) => color.refs.length).sort((a, b) => b - a),
    );
    // 2026 sets neither: their stand-ins are on the board already.
    expect(refs).not.toContain('countryItem.leaderPlaceText');
    expect(refs).not.toContain('countryItem.juryVotingBg');
    expect(refs).toContain('panelInfo.inactiveBg');
  });

  it('sees one colour in different spellings', () => {
    const draft = draftOf('2026', {
      overrides: {
        'countryItem.juryBg': '221 100% 31%',
        'countryItem.juryReceivedBg': '#00329e',
        'countryItem.televoteActiveBg': 'rgba(0, 50, 158, 1)',
      },
    });
    const refs = themePalette(draft).find((color) =>
      color.refs.includes('countryItem.juryBg'),
    )?.refs;

    expect(refs).toEqual(
      expect.arrayContaining([
        'countryItem.juryReceivedBg',
        'countryItem.televoteActiveBg',
      ]),
    );
  });

  it('includes the animation’s, only those it plays in', () => {
    const refsOf = (draft: ThemeDraft) =>
      themePalette(draft).flatMap((color) => color.refs);

    expect(refsOf(withMode('year2026'))).not.toContain(
      'countryItem.douzePointsBg',
    );
    expect(refsOf(withMode('heartsGrid'))).toContain(
      'countryItem.douzePointsBg',
    );
    expect(refsOf(withMode('heartsGrid', { colors: 'flag' }))).not.toContain(
      'countryItem.douzePointsBg',
    );
  });

  it('recolours the whole theme from its palette alone', () => {
    let draft: ThemeDraft = draftOf();
    const { length } = themePalette(draft);

    for (let i = 0; i < length; i += 1) {
      const { refs } = themePalette(draftOf())[i];

      draft = withColors(draft, refs, `${i * 17} 77% 41%`);
    }
    expect(
      themePalette(draft).every(({ value }) => /77% 41%$/.test(value)),
    ).toBe(true);
  });

  it('offers only what every place can draw', () => {
    const draft = draftOf();

    expect(abilitiesOf(draft, ['countryItem.juryBg'])).toEqual({
      allowsGradient: true,
      allowsAlpha: true,
    });
    expect(
      abilitiesOf(draft, ['countryItem.juryBg', 'countryItem.juryPointsText']),
    ).toEqual({ allowsGradient: false, allowsAlpha: false });
  });
});

describe('the animation’s colours', () => {
  const labels = (draft: ThemeDraft) =>
    douzeColors(draft).map(({ label, number }) =>
      number ? `${label} ${number}` : label,
    );

  it('follow the animation, its colour source and its parts', () => {
    expect(labels(withMode('heartsGrid'))).toEqual(['hearts', 'name']);
    expect(labels(withMode('heartsGrid', { off: ['name'] }))).toEqual([
      'hearts',
    ]);
    expect(labels(withMode('heartsGrid', { colors: 'flag' }))).toEqual([
      'name',
    ]);
    expect(labels(withMode('year2022'))).toContain('veil');
  });
});
