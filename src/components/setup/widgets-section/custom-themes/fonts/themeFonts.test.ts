import { describe, expect, it } from 'vitest';

import { fontFacts } from './fontFacts';
import { builtinSelection, customSelection } from './fontSelection';
import {
  changeBaseFonts,
  dropFont,
  isFontChanged,
  openThemeFonts,
  pickFont,
  refreshFont,
  themeFontFields,
  themeFontsOf,
  undoFont,
} from './themeFonts';
import { namedLetters } from './useFontText';

import type { CustomTheme } from '@/types/customTheme';
import type { ThemeFontSnapshot } from '@/types/font';

const font = (id: string, weights = [700]): ThemeFontSnapshot => ({
  _id: id,
  name: `Font ${id}`,
  isVariable: false,
  faces: weights.map((weight) => ({
    url: `https://cdn/${id}-${weight}.woff2`,
    format: 'woff2',
    weight,
    weightRange: [400, 700],
  })),
});

const GOTHAM = { fontAlias: 'gotham' };
const PLAIN = {};

describe('the theme editor’s fonts', () => {
  it('opens a new theme on its base’s fonts', () => {
    const draft = openThemeFonts(GOTHAM);

    expect(draft.ui).toEqual(builtinSelection('gotham'));
    expect(draft.scoreboard).toBeNull();
    expect(isFontChanged(draft, 'ui')).toBe(false);
  });

  it('opens a saved theme on its own, and only on a snapshot it refers to', () => {
    const theme = {
      fontId: 'a',
      scoreboardFontId: 'b',
      customFonts: { ui: font('a'), scoreboard: font('stale') },
    } as CustomTheme;
    const draft = openThemeFonts(GOTHAM, theme, { fontAlias: 'geist' });

    expect(draft.ui).toEqual(customSelection(font('a')));
    expect(draft.scoreboard).toBeNull();
    // The saved fallback is sent back, so an unchanged remix stays unchanged.
    expect(themeFontFields(draft)).toMatchObject({
      fontAlias: 'geist',
      fontId: 'a',
    });
  });

  it('a slot on the old base’s font follows a new base, a picked one stays', () => {
    const untouched = changeBaseFonts(openThemeFonts(GOTHAM), PLAIN);

    expect(untouched.ui).toEqual(builtinSelection('montserrat'));
    expect(isFontChanged(untouched, 'ui')).toBe(false);

    const picked = changeBaseFonts(
      pickFont(openThemeFonts(GOTHAM), 'ui', builtinSelection('geist')),
      PLAIN,
    );

    expect(picked.ui).toEqual(builtinSelection('geist'));
    expect(undoFont(picked, 'ui').ui).toEqual(builtinSelection('montserrat'));

    const board = changeBaseFonts(
      pickFont(
        openThemeFonts(GOTHAM),
        'scoreboard',
        customSelection(font('a')),
      ),
      { fontAlias: 'geist', scoreboardFontAlias: 'antonio' },
    );

    expect(board.scoreboard).toEqual(customSelection(font('a')));
    expect(
      changeBaseFonts(openThemeFonts(GOTHAM), {
        fontAlias: 'geist',
        scoreboardFontAlias: 'antonio',
      }).scoreboard,
    ).toEqual(builtinSelection('antonio'));
  });

  it('undoes one slot at a time', () => {
    let draft = pickFont(
      openThemeFonts(GOTHAM),
      'ui',
      builtinSelection('geist'),
    );

    draft = pickFont(draft, 'scoreboard', builtinSelection('antonio'));
    draft = undoFont(draft, 'scoreboard');
    expect(draft.scoreboard).toBeNull();
    expect(draft.ui).toEqual(builtinSelection('geist'));
  });

  it('redraws an edited font and lets go of a deleted one', () => {
    let draft = pickFont(
      pickFont(openThemeFonts(GOTHAM), 'ui', customSelection(font('a'))),
      'scoreboard',
      customSelection(font('a')),
    );

    draft = refreshFont(draft, font('a', [400, 700]));
    expect(themeFontFields(draft).customFonts?.ui?.faces).toHaveLength(2);
    expect(themeFontFields(draft).customFonts?.scoreboard?.faces).toHaveLength(
      2,
    );

    draft = dropFont(draft, 'a');
    expect(draft.ui).toEqual(builtinSelection('gotham'));
    expect(draft.scoreboard).toBeNull();
  });

  it('previews what will be saved', () => {
    const draft = pickFont(
      openThemeFonts(GOTHAM),
      'scoreboard',
      customSelection(font('a')),
    );

    expect(themeFontsOf(draft)).toMatchObject({
      ui: { kind: 'builtin', alias: 'gotham' },
      scoreboard: { kind: 'custom' },
      scoreboardInherits: false,
    });
    expect(themeFontsOf(openThemeFonts(GOTHAM)).scoreboardInherits).toBe(true);
  });
});

describe('fontFacts', () => {
  const base = { isForeign: false, isFull: false, isGone: false };
  const none = { latin: [], ukrainian: false, greek: false };

  it('says nothing about a complete font', () => {
    expect(
      fontFacts({
        ...base,
        selection: builtinSelection('gotham'),
        missing: none,
      }),
    ).toEqual([]);
  });

  it('names a single weight, missing letters and where it will be kept', () => {
    expect(
      fontFacts({
        ...base,
        selection: customSelection(font('a')),
        missing: { latin: ['Š'], ukrainian: true, greek: false },
        isForeign: true,
      }).map((f) => f.kind),
    ).toEqual(['oneWeight', 'missing', 'kept']);
  });

  it('doesn’t guess about letters nobody checked', () => {
    expect(
      fontFacts({ ...base, selection: customSelection(font('a', [400, 700])) }),
    ).toEqual([]);
  });

  it('warns when yours is full, and says only that a font is gone', () => {
    const selection = customSelection(font('a'));

    expect(
      fontFacts({ ...base, selection, isForeign: true, isFull: true }).pop(),
    ).toEqual({ kind: 'full' });
    expect(
      fontFacts({ ...base, selection, isForeign: true, isGone: true }),
    ).toEqual([{ kind: 'gone', name: 'Font a' }]);
  });

  it('names a letter once', () => {
    expect(namedLetters(['Š', 'Ł', 'š'])).toEqual(['Š', 'Ł']);
    expect(namedLetters(['ı', 'ß'])).toEqual(['ı', 'ß']);
  });
});
