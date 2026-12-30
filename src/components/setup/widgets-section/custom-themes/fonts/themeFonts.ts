import {
  builtinSelection,
  customSelection,
  FontSelection,
  isSameSelection,
} from './fontSelection';

import { normalizeFontAlias } from '@/theme/fontAliases';
import {
  type ActiveFonts,
  resolveFontsFromSpecifics,
} from '@/theme/fontResolution';
import type { ThemeSpecifics } from '@/theme/types';
import type { CustomTheme } from '@/types/customTheme';
import type { ThemeFontSnapshot } from '@/types/font';

/**
 * The theme editor's two fonts while a theme is being edited: the interface
 * font, and the scoreboard rows' own font or null ("Same as interface").
 */
export type FontSlot = 'ui' | 'scoreboard';

type Slots = { ui: FontSelection; scoreboard: FontSelection | null };

export interface ThemeFontsDraft extends Slots {
  /** The base theme's own fonts: a slot still on them follows a new base. */
  base: { ui: string; scoreboard: string | null };
  /** The built-in font under an uploaded interface font (loading, missing). */
  fallbackAlias: string;
  /** What the slots held when the editor opened (Undo goes back here). */
  initial: Slots;
}

type BaseFonts = Pick<ThemeSpecifics, 'fontAlias' | 'scoreboardFontAlias'>;

const baseOf = (specifics: BaseFonts): ThemeFontsDraft['base'] => ({
  ui: normalizeFontAlias(specifics.fontAlias),
  scoreboard: specifics.scoreboardFontAlias
    ? normalizeFontAlias(specifics.scoreboardFontAlias)
    : null,
});

const baseSlots = (base: ThemeFontsDraft['base']): Slots => ({
  ui: builtinSelection(base.ui),
  scoreboard: base.scoreboard ? builtinSelection(base.scoreboard) : null,
});

export const isSameSlot = (
  a: FontSelection | null,
  b: FontSelection | null,
): boolean => (a && b ? isSameSelection(a, b) : a === b);

/** A snapshot counts only when it's the font the theme refers to. */
const snapshotSelection = (
  id: string | undefined,
  snapshot: ThemeFontSnapshot | undefined,
): FontSelection | null =>
  id && snapshot?._id === id ? customSelection(snapshot) : null;

/** A new theme starts on its base's fonts; a saved one on its own. */
export const openThemeFonts = (
  baseSpecifics: BaseFonts,
  theme?: CustomTheme,
  themeSpecifics?: BaseFonts,
): ThemeFontsDraft => {
  const base = baseOf(baseSpecifics);
  const slots = baseSlots(themeSpecifics ? baseOf(themeSpecifics) : base);

  if (theme) {
    slots.ui =
      snapshotSelection(theme.fontId, theme.customFonts?.ui) ?? slots.ui;
    slots.scoreboard =
      snapshotSelection(
        theme.scoreboardFontId,
        theme.customFonts?.scoreboard,
      ) ?? slots.scoreboard;
  }

  return {
    ...slots,
    base,
    fallbackAlias: themeSpecifics ? baseOf(themeSpecifics).ui : base.ui,
    initial: { ...slots },
  };
};

export const pickFont = (
  draft: ThemeFontsDraft,
  slot: FontSlot,
  selection: FontSelection | null,
): ThemeFontsDraft => {
  if (slot === 'scoreboard') return { ...draft, scoreboard: selection };

  const ui = selection ?? builtinSelection(draft.base.ui);

  return {
    ...draft,
    ui,
    fallbackAlias: ui.kind === 'builtin' ? ui.alias : draft.fallbackAlias,
  };
};

/**
 * A slot still on the old base's font follows the new base (and so does
 * what Undo goes back to); a font picked by hand stays.
 */
export const changeBaseFonts = (
  draft: ThemeFontsDraft,
  specifics: BaseFonts,
): ThemeFontsDraft => {
  const base = baseOf(specifics);
  const from = baseSlots(draft.base);
  const to = baseSlots(base);
  const follow = (slots: Slots): Slots => ({
    ui: isSameSlot(slots.ui, from.ui) ? to.ui : slots.ui,
    scoreboard: isSameSlot(slots.scoreboard, from.scoreboard)
      ? to.scoreboard
      : slots.scoreboard,
  });

  return {
    ...follow(draft),
    base,
    fallbackAlias:
      draft.fallbackAlias === draft.base.ui ? base.ui : draft.fallbackAlias,
    initial: follow(draft.initial),
  };
};

export const undoFont = (
  draft: ThemeFontsDraft,
  slot: FontSlot,
): ThemeFontsDraft => pickFont(draft, slot, draft.initial[slot]);

export const isFontChanged = (
  draft: ThemeFontsDraft,
  slot: FontSlot,
): boolean => !isSameSlot(draft[slot], draft.initial[slot]);

const mapFont = (
  draft: ThemeFontsDraft,
  id: string,
  ui: (slots: Slots) => FontSelection,
  scoreboard: (slots: Slots) => FontSelection | null,
): ThemeFontsDraft => {
  const has = (s: FontSelection | null) =>
    s?.kind === 'custom' && s.font._id === id;
  const map = (slots: Slots): Slots => ({
    ui: has(slots.ui) ? ui(slots) : slots.ui,
    scoreboard: has(slots.scoreboard) ? scoreboard(slots) : slots.scoreboard,
  });

  return { ...draft, ...map(draft), initial: map(draft.initial) };
};

/** A font whose name, files or weights changed: the draft holds a copy. */
export const refreshFont = (
  draft: ThemeFontsDraft,
  font: ThemeFontSnapshot,
): ThemeFontsDraft =>
  mapFont(
    draft,
    font._id,
    () => customSelection(font),
    () => customSelection(font),
  );

/** A deleted font: its slots go back to the base theme's own. */
export const dropFont = (
  draft: ThemeFontsDraft,
  id: string,
): ThemeFontsDraft => {
  const base = baseSlots(draft.base);

  return mapFont(
    draft,
    id,
    () => base.ui,
    () => base.scoreboard,
  );
};

/** The theme's font fields for these slots. */
export const themeFontFields = ({
  ui,
  scoreboard,
  fallbackAlias,
}: ThemeFontsDraft): Pick<
  CustomTheme,
  | 'fontAlias'
  | 'fontId'
  | 'scoreboardFontAlias'
  | 'scoreboardFontId'
  | 'customFonts'
> => ({
  // Always a built-in one: a custom font's fallback while its files load.
  fontAlias: ui.kind === 'builtin' ? ui.alias : fallbackAlias,
  fontId: ui.kind === 'custom' ? ui.font._id : undefined,
  scoreboardFontAlias:
    scoreboard?.kind === 'builtin' ? scoreboard.alias : undefined,
  scoreboardFontId:
    scoreboard?.kind === 'custom' ? scoreboard.font._id : undefined,
  customFonts: {
    ui: ui.kind === 'custom' ? ui.font : undefined,
    scoreboard: scoreboard?.kind === 'custom' ? scoreboard.font : undefined,
  },
});

/** What the preview renders in. */
export const themeFontsOf = (draft: ThemeFontsDraft): ActiveFonts => {
  const fields = themeFontFields(draft);

  return resolveFontsFromSpecifics(
    {
      fontAlias: fields.fontAlias,
      scoreboardFontAlias: fields.scoreboardFontAlias,
    } as BaseFonts,
    fields as CustomTheme,
  );
};
