import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, render } from '@testing-library/react';

import { SharedFlagScope } from './SharedFlagScope';

import { CountryQualificationItem } from '@/components/simulation/qualification/CountryQualificationItem';
import type { BaseCountry } from '@/models';

vi.mock('@/douze/flagPalette', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  loadFlagImageColors: () => Promise.resolve(null),
}));

const entry = (code: string, flag = '/flags/al.svg') =>
  ({ code: `custom-${code}`, name: code, flag } as BaseCountry);
const songs: Record<string, { song: string }> = {
  'custom-Stine': { song: 'E kishim nis' },
};
const songOf = (code: string) => songs[code];

const row = (entries: BaseCountry[] | null, inner?: BaseCountry[] | null) => {
  const item = <CountryQualificationItem country={entry('Stine')} />;

  return render(
    <SharedFlagScope entries={entries} songOf={songOf}>
      {inner === undefined ? (
        item
      ) : (
        <SharedFlagScope entries={inner}>{item}</SharedFlagScope>
      )}
    </SharedFlagScope>,
  ).container;
};

describe('SharedFlagScope', () => {
  afterEach(cleanup);

  it('shows the song instead of a flag everyone has', () => {
    const el = row([entry('Stine'), entry('Mal')]);

    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('[data-entry-name]')?.textContent).toBe('Stine');
    expect(el.querySelector('[data-entry-song]')?.textContent).toBe(
      'E kishim nis',
    );
  });

  it('keeps every flag when one entry has its own', () => {
    const el = row([entry('Stine'), entry('Mal', '/flags/xk.svg')]);

    expect(el.querySelector('img')).not.toBeNull();
    expect(el.querySelector('[data-entry-song]')).toBeNull();
  });

  it('gives the flag back to an entry shown alone', () => {
    const el = row([entry('Stine'), entry('Mal')], null);

    expect(el.querySelector('img')).not.toBeNull();
  });

  it('changes nothing outside a scope', () => {
    const el = render(
      <CountryQualificationItem country={entry('Stine')} />,
    ).container;

    expect(el.querySelector('img')).not.toBeNull();
    expect(el.querySelector('.dp-entry-line')).toBeNull();
  });
});
