import { afterEach, describe, expect, it } from 'vitest';

import {
  applyPortraitBackground,
  buildPortraitBgCss,
  checkPortraitBgLink,
  PORTRAIT_BG_MEDIA,
  PORTRAIT_BG_STYLE_ID,
} from './portraitBackground';

describe('checkPortraitBgLink', () => {
  it('accepts empty values and https links', () => {
    expect(checkPortraitBgLink('')).toBeNull();
    expect(checkPortraitBgLink('   ')).toBeNull();
    expect(checkPortraitBgLink(' https://cdn.test/a.webp ')).toBeNull();
  });

  it('refuses other schemes and characters that break CSS url()', () => {
    expect(checkPortraitBgLink('http://cdn.test/a.png')).toBe('https');
    expect(checkPortraitBgLink('data:image/png;base64,AAAA')).toBe('https');
    expect(checkPortraitBgLink('https://cdn.test/a b.png')).toBe('invalid');
    expect(checkPortraitBgLink('https://cdn.test/a).png')).toBe('invalid');
    expect(checkPortraitBgLink('https://cdn.test/a".png')).toBe('invalid');
    expect(checkPortraitBgLink("https://cdn.test/a'.png")).toBe('invalid');
    expect(checkPortraitBgLink('https://cdn.test/a\\.png')).toBe('invalid');
  });
});

describe('buildPortraitBgCss', () => {
  it('is empty without a usable link', () => {
    expect(buildPortraitBgCss(undefined)).toBe('');
    expect(buildPortraitBgCss('')).toBe('');
    expect(buildPortraitBgCss('http://cdn.test/a.png')).toBe('');
  });

  it('wraps the image in the portrait media query, over inline styles', () => {
    const css = buildPortraitBgCss('https://cdn.test/a.webp');

    expect(css).toContain(`@media ${PORTRAIT_BG_MEDIA}`);
    expect(css).toContain(
      'background-image: url("https://cdn.test/a.webp") !important',
    );
    expect(css).toContain('.dp-theme-bg');
    expect(css).toContain('[data-background-video]');
  });
});

describe('applyPortraitBackground', () => {
  afterEach(() => {
    document.getElementById(PORTRAIT_BG_STYLE_ID)?.remove();
  });

  it('adds, replaces and removes one style element', () => {
    applyPortraitBackground('https://cdn.test/a.webp');
    // The no-flash script may already have added one: it's reused.
    applyPortraitBackground('https://cdn.test/b.webp');

    const styles = document.querySelectorAll(`#${PORTRAIT_BG_STYLE_ID}`);

    expect(styles).toHaveLength(1);
    expect(styles[0].textContent).toContain('b.webp');

    applyPortraitBackground(null);
    expect(document.getElementById(PORTRAIT_BG_STYLE_ID)).toBeNull();
  });
});
