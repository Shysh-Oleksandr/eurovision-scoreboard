import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '@testing-library/react';

import DouzeSpecPlayer from './DouzeSpecPlayer';
import { withDouzeOptions } from './options';
import { year2023Douze } from './specs/year2023';

const NAVY = '240 100% 25%';

describe('DouzeSpecPlayer', () => {
  beforeEach(() => {
    // jsdom lays nothing out: the player only needs a positioned parent.
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.parentElement;
      },
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it('plays the theme’s colours as they were picked, however dark', () => {
    // Navy came out as #6666b3: very dark colours were lifted toward white,
    // which is for a flag's.
    const { container } = render(
      <div
        style={
          {
            '--twc-countryItem-douzePointsBg': NAVY,
            '--twc-countryItem-douzePointsText': '180 100% 98%',
            '--twc-countryItem-douzePointsBlock1': '240 100% 50%',
          } as React.CSSProperties
        }
      >
        <DouzeSpecPlayer
          spec={withDouzeOptions(year2023Douze, { colors: 'theme' })}
          heldAtMs={0}
        />
      </div>,
    );
    const player = container.querySelector<HTMLElement>('[data-douze-player]')!;

    expect(player.style.getPropertyValue('--douze-c1')).toBe('#000080');
    expect(player.style.getPropertyValue('--douze-c3')).toBe('#0000ff');
  });
});
