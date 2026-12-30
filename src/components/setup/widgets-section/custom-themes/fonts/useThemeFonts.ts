import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  useThemeDraft,
  useThemeDraftActions,
} from '../draft/ThemeDraftProvider';

import { fontFacts } from './fontFacts';
import type { FontSelection } from './fontSelection';
import {
  dropFont,
  type FontSlot,
  pickFont,
  refreshFont,
  themeFontsOf,
  type ThemeFontsDraft,
  undoFont,
} from './themeFonts';

import { FONT_MAX_PER_USER, useMyFontsQuery } from '@/api/fonts';
import { useAuthStore } from '@/state/useAuthStore';
import { BUILTIN_FONT_LETTERS } from '@/theme/builtinFontLetters';
import { ensureFontsReady } from '@/theme/customFonts';
import type { FontAlias } from '@/theme/fontAliases';
import type { FontMissingLetters, ThemeFontSnapshot } from '@/types/font';

/**
 * The theme editor's fonts: both slots of the theme's draft
 * (`themeFonts.ts`), the open slot, and what there is to say about its font.
 */
export function useThemeFonts() {
  const draft = useThemeDraft((d) => d.fonts);
  const { edit, amend } = useThemeDraftActions();
  const user = useAuthStore((s) => s.user);
  const mine = useMyFontsQuery({ enabled: !!user }).data;
  const [slot, setSlot] = useState<FontSlot>('ui');
  const [goneId, setGoneId] = useState<string | null>(null);
  // Letters come with the list, not with the copy a theme carries.
  const [letters, setLetters] = useState<
    Record<string, FontMissingLetters | undefined>
  >({});
  const change = useCallback(
    (next: (fonts: ThemeFontsDraft) => ThemeFontsDraft) => {
      edit((d) => ({ ...d, fonts: next(d.fonts) }));
      setGoneId(null);
    },
    [edit],
  );

  const pick = useCallback(
    (selection: FontSelection | null, missing?: FontMissingLetters) => {
      change((d) => pickFont(d, slot, selection));
      if (selection?.kind === 'custom' && missing) {
        setLetters((l) => ({ ...l, [selection.font._id]: missing }));
      }
    },
    [slot, change],
  );

  const undo = useCallback(
    (s: FontSlot) => change((d) => undoFont(d, s)),
    [change],
  );

  // A font is saved as it's edited or deleted: nothing to undo here.
  const refresh = useCallback(
    (font: ThemeFontSnapshot) =>
      amend((d) => ({ ...d, fonts: refreshFont(d.fonts, font) })),
    [amend],
  );
  const drop = useCallback(
    (id: string) => amend((d) => ({ ...d, fonts: dropFont(d.fonts, id) })),
    [amend],
  );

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
    pick,
    undo,
    refresh,
    drop,
    /** What the preview draws with. */
    fonts,
    facts,
    handleSaveError,
  };
}

export type ThemeFonts = ReturnType<typeof useThemeFonts>;
