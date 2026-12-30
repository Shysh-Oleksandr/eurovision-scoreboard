import { useCallback, useEffect, useMemo, useState } from 'react';

import { fontFacts } from './fontFacts';
import type { FontSelection } from './fontSelection';
import {
  changeBaseFonts,
  dropFont,
  type FontSlot,
  openThemeFonts,
  pickFont,
  refreshFont,
  themeFontFields,
  themeFontsOf,
  undoFont,
} from './themeFonts';

import { FONT_MAX_PER_USER, useMyFontsQuery } from '@/api/fonts';
import { useAuthStore } from '@/state/useAuthStore';
import { BUILTIN_FONT_LETTERS } from '@/theme/builtinFontLetters';
import { ensureFontsReady } from '@/theme/customFonts';
import type { FontAlias } from '@/theme/fontAliases';
import { resolveThemeSpecificsForBaseThemeYear } from '@/theme/themeSpecifics';
import type { ThemeSpecifics } from '@/theme/types';
import type { CustomTheme } from '@/types/customTheme';
import type { FontMissingLetters, ThemeFontSnapshot } from '@/types/font';

type BaseFonts = Pick<ThemeSpecifics, 'fontAlias' | 'scoreboardFontAlias'>;

/**
 * The theme editor's fonts: the draft of both slots (`themeFonts.ts`), the
 * open slot, and what there is to say about its font.
 */
export function useThemeFonts(baseThemeYear: string) {
  const user = useAuthStore((s) => s.user);
  const mine = useMyFontsQuery({ enabled: !!user }).data;
  const [slot, setSlot] = useState<FontSlot>('ui');
  const [goneId, setGoneId] = useState<string | null>(null);
  // Letters come with the list, not with the copy a theme carries.
  const [letters, setLetters] = useState<
    Record<string, FontMissingLetters | undefined>
  >({});
  const [draft, setDraft] = useState(() =>
    openThemeFonts(resolveThemeSpecificsForBaseThemeYear(baseThemeYear)),
  );

  const open = useCallback(
    (year: string, theme?: CustomTheme, specifics?: BaseFonts) => {
      setDraft(
        openThemeFonts(
          resolveThemeSpecificsForBaseThemeYear(year),
          theme,
          specifics,
        ),
      );
      setGoneId(null);
    },
    [],
  );

  const changeBase = useCallback(
    (specifics: BaseFonts) => setDraft((d) => changeBaseFonts(d, specifics)),
    [],
  );

  const pick = useCallback(
    (selection: FontSelection | null, missing?: FontMissingLetters) => {
      setDraft((d) => pickFont(d, slot, selection));
      setGoneId(null);
      if (selection?.kind === 'custom' && missing) {
        setLetters((l) => ({ ...l, [selection.font._id]: missing }));
      }
    },
    [slot],
  );

  const undo = useCallback((s: FontSlot) => {
    setDraft((d) => undoFont(d, s));
    setGoneId(null);
  }, []);

  const refresh = useCallback(
    (font: ThemeFontSnapshot) => setDraft((d) => refreshFont(d, font)),
    [],
  );
  const drop = useCallback(
    (id: string) => setDraft((d) => dropFont(d, id)),
    [],
  );

  const fields = useMemo(() => themeFontFields(draft), [draft]);
  const fonts = useMemo(() => themeFontsOf(draft), [draft]);

  useEffect(() => ensureFontsReady(fonts), [fonts]);

  const current = draft[slot] ?? draft.ui;
  const currentId = current.kind === 'custom' ? current.font._id : null;
  const own = mine?.fonts.find((font) => font._id === currentId);
  const facts = useMemo(
    () =>
      fontFacts({
        selection: current,
        missing:
          current.kind === 'builtin'
            ? BUILTIN_FONT_LETTERS[current.alias as FontAlias]
            : own?.missing ?? letters[current.font._id],
        isForeign: !!user && !!mine && currentId !== null && !own,
        isFull: (mine?.total ?? 0) >= FONT_MAX_PER_USER,
        isGone: currentId !== null && currentId === goneId,
      }),
    [current, currentId, own, letters, user, mine, goneId],
  );

  /**
   * A save the fonts stopped: opens the slot it's about and says why. False
   * when the error is about something else.
   */
  const handleSaveError = (error: any): boolean => {
    const { code, fontId } = error?.response?.data ?? {};

    if (code !== 'FONT_NOT_AVAILABLE' && code !== 'FONT_QUOTA_EXCEEDED') {
      return false;
    }

    const failed = (['ui', 'scoreboard'] as const).find((s) => {
      const selection = draft[s];

      return (
        selection?.kind === 'custom' &&
        (fontId
          ? selection.font._id === fontId
          : !mine?.fonts.some((font) => font._id === selection.font._id))
      );
    });

    if (failed) setSlot(failed);
    if (code === 'FONT_NOT_AVAILABLE') setGoneId(fontId ?? null);

    return true;
  };

  return {
    draft,
    slot,
    setSlot,
    open,
    changeBase,
    pick,
    undo,
    refresh,
    drop,
    /** The theme's font fields, as they're saved. */
    fields,
    /** What the preview draws with. */
    fonts,
    facts,
    handleSaveError,
  };
}

export type ThemeFonts = ReturnType<typeof useThemeFonts>;
