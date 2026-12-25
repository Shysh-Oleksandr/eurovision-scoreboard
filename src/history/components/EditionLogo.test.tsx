import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import EditionLogo, { editionLogoUrl } from './EditionLogo';

afterEach(cleanup);

describe('EditionLogo', () => {
  it('loads the size asked for from the CDN, without a backing for 2024', () => {
    render(
      <EditionLogo
        series="esc"
        year={2024}
        size="s"
        city="Malmö"
        alt="Eurovision 2024 logo"
      />,
    );
    const image = screen.getByRole('img', { name: 'Eurovision 2024 logo' });

    expect(image.getAttribute('src')).toBe(editionLogoUrl('esc', 2024, 's'));
    expect(image.getAttribute('src')).toMatch(/\/s\/esc-2024\.webp\?v=/);
    expect(image.className).not.toContain('color-mix');
  });

  it('puts a dark-ink logo (1957) on the light backing', () => {
    render(
      <EditionLogo
        series="esc"
        year={1957}
        size="l"
        city="Frankfurt"
        alt="Eurovision 1957 logo"
      />,
    );

    expect(screen.getByRole('img').className).toContain('color-mix');
  });

  it('shows the year and city when the logo fails to load', () => {
    render(
      <EditionLogo
        series="jesc"
        year={2024}
        size="s"
        city="Madrid"
        alt="Junior Eurovision 2024 logo"
      />,
    );
    fireEvent.error(screen.getByRole('img'));

    const cover = screen.getByRole('img', {
      name: 'Junior Eurovision 2024 logo',
    });

    expect(cover.tagName).toBe('DIV');
    expect(cover.textContent).toBe('2024Madrid');
  });
});
