import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { cleanup, fireEvent, render } from '@testing-library/react';

import CrossfadeFlag from './CrossfadeFlag';

/*
 * The voter window with a juror (docs/jurors.md, issue 06): its picture
 * full-bleed, or its initials, never the globe a missing flag falls back to.
 */

afterEach(cleanup);

describe('CrossfadeFlag with a juror', () => {
  it('shows the initials when the juror has no picture', () => {
    const { container, getByText } = render(
      <CrossfadeFlag country={{ code: 'juror-1', name: 'Zagreb jury' }} />,
    );

    expect(getByText('ZJ')).toBeTruthy();
    expect(container.querySelector('img')).toBeNull();
  });

  it('shows the picture, and the initials when its link fails', () => {
    const { container, getByText } = render(
      <CrossfadeFlag
        country={{
          code: 'juror-2',
          name: 'Ana Sánchez',
          flag: 'https://img.test/ana.png',
        }}
      />,
    );
    const img = container.querySelector('img');

    expect(img?.getAttribute('src')).toBe('https://img.test/ana.png');
    fireEvent.error(img!);
    expect(getByText('AS')).toBeTruthy();
    expect(container.querySelector('img')).toBeNull();
  });

  it('still draws a country’s flag', () => {
    const { container } = render(
      <CrossfadeFlag country={{ code: 'SE', name: 'Sweden' }} />,
    );

    expect(container.querySelector('img')?.getAttribute('src')).toContain('se');
  });
});
