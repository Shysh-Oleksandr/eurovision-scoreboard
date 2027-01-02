import { describe, expect, it } from 'vitest';

import en from '../../../../../messages/en.json';

import { findSetting } from './settingPath';
import { CATEGORIES } from './settingsModel';
import type { SettingsItem } from './types';

import { DEFAULT_SETTINGS, Settings } from '@/state/generalStore';

const flatten = (items: SettingsItem[]): SettingsItem[] =>
  items.flatMap((item) => [item, ...flatten(item.children ?? [])]);

const allItems = CATEGORIES.flatMap((category) =>
  category.sections.flatMap((section) => flatten(section.items)),
);

const resolveKey = (path: string): unknown =>
  path
    .split('.')
    .reduce<unknown>(
      (node, key) =>
        node && typeof node === 'object'
          ? (node as Record<string, unknown>)[key]
          : undefined,
      en,
    );

describe('general settings model', () => {
  it('has unique ids, the ones it took in too', () => {
    const ids = allItems.flatMap((item) => [item.id, ...(item.aliases ?? [])]);

    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  });

  it('binds every control to a real setting', () => {
    for (const item of allItems) {
      if ('settingKey' in item) {
        expect(DEFAULT_SETTINGS).toHaveProperty(item.settingKey);
      }
    }
  });

  it.each(
    allItems.flatMap((item) =>
      'choice' in item
        ? item.options().map((option) => [item.id, option.value, item] as const)
        : [],
    ),
  )('%s keeps %s as picked', (_id, value, item) => {
    if (!('choice' in item)) return;

    const patch = item.choice.set(value);
    const picked: Settings = { ...DEFAULT_SETTINGS, ...patch };

    Object.keys(patch).forEach((key) =>
      expect(DEFAULT_SETTINGS).toHaveProperty(key),
    );
    expect(item.choice.get(picked)).toBe(value);
  });

  it('offers only what the side by side reveal can use', () => {
    const shown = (patch: Partial<Settings>) =>
      ['finalRevealPoints', 'finalRevealLinearAnimation'].filter((id) =>
        allItems
          .find((item) => item.id === id)
          ?.needs?.isMet({ ...DEFAULT_SETTINGS, ...patch }),
      );

    expect(shown({ finalRevealStyle: 'bar' })).toEqual([
      'finalRevealLinearAnimation',
    ]);
    expect(shown({ finalRevealStyle: 'side' })).toEqual([
      'finalRevealPoints',
      'finalRevealLinearAnimation',
    ]);
    expect(
      shown({ finalRevealStyle: 'side', finalRevealPoints: 'once' }),
    ).toEqual(['finalRevealPoints']);
  });

  it('shows what accounts saved before settings were merged', () => {
    const get = (id: string, saved: Partial<Settings>) => {
      const item = allItems.find((i) => i.id === id);

      return (
        item &&
        'choice' in item &&
        item.choice.get({ ...DEFAULT_SETTINGS, ...saved })
      );
    };

    expect(
      get('juryPointsReveal', {
        enableJuryScaleReveal: true,
        juryPointsReveal: 'grouped',
      }),
    ).toBe('scale');
    expect(
      get('presentationModeEnabled', {
        presentationModeEnabled: false,
        autoStartPresentation: true,
      }),
    ).toBe('off');
    expect(
      get('alwaysShowRankings', {
        alwaysShowRankings: false,
        showRankChangeIndicator: true,
      }),
    ).toBe('end');
    expect(
      get('showEditionLogos', {
        showHostingCountryLogo: false,
        showEditionLogos: true,
      }),
    ).toBe('none');
    expect(
      get('winnerPopupStyle', {
        showWinnerModal: false,
        winnerPopupStyle: 'row',
      }),
    ).toBe('off');
  });

  it('opens a merged setting by its old id', () => {
    expect(findSetting(CATEGORIES, 'enableJuryScaleReveal')).toEqual({
      category: 'show',
      path: ['juryPointsReveal'],
    });
    expect(findSetting(CATEGORIES, 'finalRevealAnimationSpeed')?.path).toEqual([
      'enableFinalReveal',
      'finalRevealAnimationSpeed',
    ]);
    expect(findSetting(CATEGORIES, 'nothing')).toBeNull();
  });

  it('leaves out what only matters for televote totals', () => {
    const needing = allItems.filter(
      (item) => item.needs?.id === 'televoteGiving',
    );

    expect(needing.map(({ id }) => id)).toEqual([
      'revealTelevoteLowestToHighest',
      'shouldLimitManualTelevotePoints',
      'animateTelevotePoints',
      'enableFinalReveal',
    ]);
    needing.forEach(({ needs }) => {
      expect(resolveKey(needs!.labelKey)).toEqual(expect.any(String));
      expect(resolveKey(needs!.optionKey)).toEqual(expect.any(String));
      expect(needs!.isMet(DEFAULT_SETTINGS)).toBe(true);
      expect(
        needs!.isMet({ ...DEFAULT_SETTINGS, televoteGiving: 'country' }),
      ).toBe(false);
    });
    // A link to one of them lands on what hides it.
    expect(findSetting(CATEGORIES, 'finalRevealStyle')?.needs).toBe(
      'televoteGiving',
    );
  });

  it('references only messages that exist', () => {
    const keys = [
      ...CATEGORIES.flatMap((c) => [
        c.titleKey,
        ...c.sections.map((s) => s.titleKey),
      ]),
      ...allItems.flatMap((item) => [
        item.labelKey,
        item.descKey,
        ...('foldKey' in item ? [item.foldKey] : []),
        ...('valueKey' in item ? [item.valueKey] : []),
        ...('minLabelKey' in item ? [item.minLabelKey] : []),
        ...('maxLabelKey' in item ? [item.maxLabelKey] : []),
        ...(item.kind === 'custom' ? item.searchTextKeys : []),
        ...('options' in item
          ? item.options().flatMap((o) => [o.labelKey, o.descKey, o.captionKey])
          : []),
      ]),
    ].filter((key) => key !== undefined);

    expect(keys.filter((key) => typeof resolveKey(key) !== 'string')).toEqual(
      [],
    );
  });
});
