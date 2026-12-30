import { describe, expect, it } from 'vitest';

import { builtinSelection, customSelection } from '../fonts/fontSelection';
import { pickFont, refreshFont } from '../fonts/themeFonts';

import {
  activeDouzeOptions,
  baseInterfaceColor,
  baseOptions,
  changeBase,
  draftFromTheme,
  hasOwnInterfaceColor,
  isDirty,
  resetToBase,
  type ThemeDraft,
} from './model';
import { isUnchangedRemix, themePayload } from './payload';
import golden from './payload.golden.json';
import { FULL, GOLDEN_CASES, PLAIN } from './payloadCases';
import { createThemeDraftStore, UNDO_LIMIT } from './store';

const sent = (value: unknown) => JSON.parse(JSON.stringify(value));
const newDraft = (year = '2026') => draftFromTheme(null, 'new', year);
const withOption = (
  draft: ThemeDraft,
  options: Partial<ThemeDraft['options']>,
): ThemeDraft => ({ ...draft, options: { ...draft.options, ...options } });

describe('what a save sends', () => {
  it.each(GOLDEN_CASES)(
    'is what the old editor sent: $name',
    ({ name, theme, mode, draft }) => {
      const body =
        mode === 'edit' && theme
          ? themePayload(draft, theme)
          : themePayload(draft, null);

      expect(sent(body)).toEqual((golden as Record<string, unknown>)[name]);
    },
  );
});

describe('a copy', () => {
  it('starts private, an edit keeps its own visibility', () => {
    expect(draftFromTheme(PLAIN, 'remix', '2026').isPublic).toBe(false);
    expect(draftFromTheme(PLAIN, 'edit', '2026').isPublic).toBe(true);
    expect(newDraft().isPublic).toBe(true);
  });

  it.each([PLAIN, FULL])('knows whether anything was changed', (source) => {
    const draft = draftFromTheme(source, 'remix', '2026');

    expect(isUnchangedRemix(draft, source)).toBe(true);
    // The name and the details aren't the look.
    expect(isUnchangedRemix({ ...draft, name: 'Mine' }, source)).toBe(true);
    expect(isUnchangedRemix({ ...draft, hue: 12 }, source)).toBe(false);
    expect(
      isUnchangedRemix(
        {
          ...draft,
          sounds: { winner: { url: '', file: new File(['x'], 'a.mp3') } },
        },
        source,
      ),
    ).toBe(false);
  });
});

describe('another base theme', () => {
  it('keeps what was changed by hand, the rest follows', () => {
    const draft = changeBase(
      withOption(newDraft('2026'), { flagShape: 'square' }),
      '2023',
    );

    expect(draft.options).toEqual({
      ...baseOptions('2023'),
      flagShape: 'square',
    });
    expect(draft.hue).toBe(baseInterfaceColor('2023').hue);
  });

  it('moves the interface colour only while it’s the base’s', () => {
    const own = { ...newDraft('2026'), shadeValue: 80 };

    expect(hasOwnInterfaceColor(newDraft('2026'))).toBe(false);
    expect(hasOwnInterfaceColor(own)).toBe(true);
    expect(changeBase(own, '2023')).toMatchObject({
      hue: own.hue,
      shadeValue: 80,
    });
  });

  it('keeps the colours, and a font picked by hand', () => {
    const draft = newDraft('2026');
    const changed = changeBase(
      {
        ...draft,
        overrides: { 'countryItem.juryBg': '1 2% 3%' },
        fonts: pickFont(draft.fonts, 'scoreboard', builtinSelection('geist')),
      },
      '2023',
    );

    expect(changed.overrides).toEqual({ 'countryItem.juryBg': '1 2% 3%' });
    expect(changed.fonts.scoreboard).toEqual(builtinSelection('geist'));
    expect(changed.fonts.ui).toEqual(newDraft('2023').fonts.ui);
  });

  it('comes back the same after there and back', () => {
    const draft = newDraft('2026');

    expect(isDirty(changeBase(changeBase(draft, '2016'), '2026'), draft)).toBe(
      false,
    );
  });
});

describe('back to the base theme', () => {
  it('clears the look, not the name and details', () => {
    const draft = draftFromTheme(FULL, 'edit', '2026');
    const reset = resetToBase(draft);

    expect(reset).toMatchObject({
      name: 'Full',
      description: 'All of it',
      groupId: 'group',
      isPublic: false,
      overrides: {},
      sounds: {},
      options: baseOptions('2026'),
      ...baseInterfaceColor('2026'),
    });
    expect(themePayload(reset, FULL)).toMatchObject({
      flagShape: null,
      douzeOptions: null,
      fontId: null,
      themeSounds: { douzePoints: null, stageStart: null },
    });
  });
});

describe('the animation’s options', () => {
  it('play and save only what the animation offers, and come back', () => {
    const draft = {
      ...withOption(newDraft(), { douzePointsAnimationMode: 'year2022' }),
      douzeOptions: { off: ['waves'], speed: 1.5 },
    };
    const hearts = withOption(draft, {
      douzePointsAnimationMode: 'heartsGrid',
    });

    expect(activeDouzeOptions(hearts)).toEqual({ speed: 1.5 });
    expect(hearts.douzeOptions).toEqual({ off: ['waves'], speed: 1.5 });
  });
});

describe('changed or not', () => {
  it('compares values, and files by identity', () => {
    const start = draftFromTheme(FULL, 'edit', '2026');
    const image = (file: File): ThemeDraft => ({
      ...start,
      backgrounds: { ...start.backgrounds, image: { url: '', file } },
    });
    const file = new File(['x'], 'a.png');

    expect(isDirty({ ...start, overrides: { ...FULL.overrides } }, start)).toBe(
      false,
    );
    expect(isDirty({ ...start, overrides: {} }, start)).toBe(true);
    expect(isDirty(image(file), image(file))).toBe(false);
    expect(isDirty(image(file), image(new File(['x'], 'a.png')))).toBe(true);
  });

  it('ignores a font whose files were edited: that is saved already', () => {
    const start = draftFromTheme(FULL, 'edit', '2026');
    const renamed = { ...FULL.customFonts!.ui!, name: 'Renamed' };

    expect(
      isDirty({ ...start, fonts: refreshFont(start.fonts, renamed) }, start),
    ).toBe(false);
    expect(
      isDirty(
        { ...start, fonts: pickFont(start.fonts, 'scoreboard', null) },
        start,
      ),
    ).toBe(true);
  });
});

describe('undo', () => {
  const open = () => {
    const store = createThemeDraftStore(newDraft());
    const { edit, undo, redo } = store.getState();

    return { store, history: store.temporal.getState, edit, undo, redo };
  };
  const hue = (value: number) => (draft: ThemeDraft) => ({
    ...draft,
    hue: value,
  });

  it('takes a drag back in one step', () => {
    const { store, history, edit, undo, redo } = open();
    const before = store.getState().draft.hue;

    edit(hue(1), { gesture: 'hue' });
    edit(hue(2), { gesture: 'hue' });
    edit(hue(3), { gesture: 'hue' });
    store.getState().endGesture();
    edit(hue(4), { gesture: 'hue' });

    expect(history().pastStates).toHaveLength(2);
    undo();
    expect(store.getState().draft.hue).toBe(3);
    undo();
    expect(store.getState().draft.hue).toBe(before);
    redo();
    redo();
    expect(store.getState().draft.hue).toBe(4);
  });

  it('starts a new step for a change of something else', () => {
    const { history, edit } = open();

    edit(hue(1), { gesture: 'hue' });
    edit((d) => ({ ...d, shadeValue: 9 }), { gesture: 'shade' });
    edit(hue(2), { gesture: 'hue' });

    expect(history().pastStates).toHaveLength(3);
  });

  it('starts a new step after an undo in the middle of a drag', () => {
    const { store, edit, undo } = open();

    edit(hue(1), { gesture: 'hue' });
    edit(hue(2), { gesture: 'hue' });
    undo();
    edit(hue(3), { gesture: 'hue' });
    undo();

    expect(store.getState().draft.hue).toBe(newDraft().hue);
  });

  it('skips a change that changes nothing', () => {
    const { history, edit } = open();

    edit((draft) => draft);

    expect(history().pastStates).toHaveLength(0);
  });

  it('keeps an edited font’s new files in every step', () => {
    const store = createThemeDraftStore(draftFromTheme(FULL, 'edit', '2026'));
    const renamed = { ...FULL.customFonts!.ui!, name: 'Renamed' };

    store.getState().edit((d) => ({
      ...d,
      fonts: pickFont(d.fonts, 'ui', builtinSelection('geist')),
    }));
    store
      .getState()
      .amend((d) => ({ ...d, fonts: refreshFont(d.fonts, renamed) }));

    expect(store.temporal.getState().pastStates).toHaveLength(1);
    store.getState().undo();
    expect(store.getState().draft.fonts.ui).toEqual(customSelection(renamed));
    expect(store.temporal.getState().futureStates).toHaveLength(1);
  });

  it('takes twenty mixed changes back and forward to the same bodies', () => {
    const { store, history, edit, undo, redo } = open();
    const body = () => sent(themePayload(store.getState().draft, null));
    const picture = new File(['x'], 'a.png', { type: 'image/png' });
    const changes: ((draft: ThemeDraft) => ThemeDraft)[] = [
      (d) => withOption(d, { flagShape: 'square' }),
      hue(200),
      (d) => ({ ...d, overrides: { 'countryItem.juryBg': '1 2% 3%' } }),
      (d) => changeBase(d, '2016'),
      (d) => ({ ...d, sounds: { winner: { url: 'https://a/b.mp3' } } }),
      (d) => ({
        ...d,
        backgrounds: { ...d.backgrounds, image: { url: '', file: picture } },
      }),
      (d) => ({
        ...d,
        fonts: pickFont(d.fonts, 'ui', builtinSelection('geist')),
      }),
      (d) => ({ ...d, name: 'Night' }),
      (d) => ({ ...d, douzeOptions: { speed: 1.5 } }),
      resetToBase,
    ];
    const bodies = [body()];

    for (let i = 0; i < 20; i += 1) {
      edit(changes[(i * 7) % 10]);
      bodies.push(body());
    }
    const steps = history().pastStates.length;

    for (let i = 0; i < steps; i += 1) undo();
    expect(body()).toEqual(bodies[0]);
    expect(history().pastStates).toHaveLength(0);
    for (let i = 0; i < steps; i += 1) redo();
    expect(body()).toEqual(bodies[bodies.length - 1]);
  });

  it('has no step for a reset with nothing to clear', () => {
    const { history, edit } = open();

    edit(resetToBase);

    expect(history().pastStates).toHaveLength(0);
  });

  it('forgets the oldest steps', () => {
    const { history, edit } = open();

    for (let i = 0; i < UNDO_LIMIT + 20; i += 1) edit(hue(i));

    expect(history().pastStates).toHaveLength(UNDO_LIMIT);
  });
});
