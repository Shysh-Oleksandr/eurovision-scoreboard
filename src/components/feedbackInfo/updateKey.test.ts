import { describe, expect, it } from 'vitest';

import { findSettingPath } from '../settings/general/model/settingPath';
import { CATEGORIES } from '../settings/general/model/settingsModel';

import { WHATS_NEW } from './data';
import { getDateLabel } from './types';
import { isNewSince, isUpdateSeen, updateKey } from './updateKey';

describe('updateKey', () => {
  it('is the id, else the date, never the text', () => {
    expect(updateKey({ date: '2026-12-28', title: 'a' })).toBe('2026-12-28');
    expect(updateKey({ date: '2026-12-28', id: '2026-12-28-2' })).toBe(
      '2026-12-28-2',
    );
  });

  it('names every entry since the keys changed', () => {
    const keys = WHATS_NEW.filter((u) => u.date! >= '2026-12-25').map(
      updateKey,
    );

    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('isUpdateSeen', () => {
  it('counts the date-and-text keys stored before', () => {
    expect(isUpdateSeen('2026-12-28-<list>…', '2026-12-28')).toBe(true);
    expect(isUpdateSeen('2026-12-25-<list>…', '2026-12-28')).toBe(false);
    expect(isUpdateSeen(null, '2026-12-28')).toBe(false);
  });

  it('announces a second entry of the same day', () => {
    expect(isUpdateSeen('2026-12-28', '2026-12-28-2')).toBe(false);
    expect(isUpdateSeen('2026-12-28-2', '2026-12-28')).toBe(true);
  });
});

describe('isNewSince', () => {
  const entry = { date: '2026-12-25', title: 'a' };

  it('marks what came after the last visit', () => {
    expect(isNewSince(entry, '2026-12-20-b')).toBe(true);
    expect(isNewSince(entry, '2026-12-25-a')).toBe(false);
    expect(isNewSince(entry, '2026-12-28')).toBe(false);
  });

  it('marks nothing on a first visit', () => {
    expect(isNewSince(entry, null)).toBe(false);
  });
});

describe('getDateLabel', () => {
  it('shows the day it was written, in plain spaces', () => {
    expect(getDateLabel({ date: '2026-12-28' }, 'en')).toBe('Dec 28, 2026');
    expect(getDateLabel({ date: '2026-12-28' }, 'uk')).not.toMatch(
      /[\u00a0\u2009\u202f]/,
    );
    expect(
      getDateLabel(
        { approximateDates: { start: '2099-12-30', end: '2099-12-31' } },
        'en',
      ),
    ).toBe('Dec 30 – 31, 2099');
  });
});

describe('links to settings', () => {
  const links = WHATS_NEW.flatMap((update) => [
    ...(update.features ?? []),
    ...(update.also ?? []),
  ]).flatMap(({ setting }) => setting ?? []);

  it.each(links)('$id is in $category', ({ category, id }) => {
    const path = findSettingPath(
      CATEGORIES.filter((c) => c.id === category),
      id,
    );

    expect(path[path.length - 1]).toBe(id);
  });
});
