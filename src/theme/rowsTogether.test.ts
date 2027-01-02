import { describe, expect, it } from 'vitest';

import { themeContentFingerprint } from './themeFingerprint';
import { themes } from './themes';
import {
  areRowsTogether,
  resolveThemeSpecificsForBaseThemeYear,
  resolveThemeSpecificsForCustomTheme,
} from './themeSpecifics';

import {
  baseOptions,
  draftFromTheme,
  type ThemeDraft,
} from '@/components/setup/widgets-section/custom-themes/draft/model';
import { themePayload } from '@/components/setup/widgets-section/custom-themes/draft/payload';
import type { CustomTheme } from '@/types/customTheme';

const customTheme = (fields: Partial<CustomTheme>): CustomTheme => ({
  _id: 't',
  name: 'Theme',
  userId: 'u',
  isPublic: false,
  likes: 0,
  saves: 0,
  baseThemeYear: '2025',
  hue: 200,
  shadeValue: 60,
  overrides: {},
  createdAt: '',
  updatedAt: '',
  ...fields,
});

const touching = (fields: Partial<CustomTheme>) =>
  areRowsTogether(resolveThemeSpecificsForCustomTheme(customTheme(fields)));

const withOption = (draft: ThemeDraft, rowsTogether: boolean): ThemeDraft => ({
  ...draft,
  options: { ...draft.options, rowsTogether },
});

describe('rowsTogether', () => {
  it('is off on every built-in theme', () => {
    expect(
      Object.keys(themes).filter((year) =>
        areRowsTogether(resolveThemeSpecificsForBaseThemeYear(year)),
      ),
    ).toEqual([]);
  });

  it("takes a theme's own choice, and pills win over it", () => {
    expect(touching({})).toBe(false);
    expect(touching({ rowsTogether: true })).toBe(true);
    expect(touching({ themeSpecifics: { rowsTogether: true } })).toBe(true);
    expect(touching({ rowsTogether: 'yes' as never })).toBe(false);
    expect(
      touching({ rowsTogether: true, roundedCountryContainer: true }),
    ).toBe(false);
    // 2026's own rows are pills.
    expect(touching({ baseThemeYear: '2026', rowsTogether: true })).toBe(false);
  });

  it('is sent only when it differs from the base, and null to go back', () => {
    const fresh = draftFromTheme(null, 'new', '2025');

    expect(baseOptions('2025').rowsTogether).toBe(false);
    expect(themePayload(fresh, null)).not.toHaveProperty('rowsTogether');
    expect(themePayload(withOption(fresh, true), null)).toMatchObject({
      rowsTogether: true,
    });

    const saved = customTheme({ rowsTogether: true });
    const draft = draftFromTheme(saved, 'edit', '2025');

    expect(draft.options.rowsTogether).toBe(true);
    expect(themePayload(withOption(draft, false), saved)).toMatchObject({
      rowsTogether: null,
    });
  });

  it('counts in the fingerprint only when it is set', () => {
    const theme = { baseThemeYear: '2018', hue: 200 };
    const print = (rowsTogether?: boolean) =>
      themeContentFingerprint({ ...theme, rowsTogether });

    expect(print()).toBe(themeContentFingerprint(theme));
    expect(new Set([print(), print(true), print(false)]).size).toBe(3);
  });
});
