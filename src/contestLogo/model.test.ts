import { describe, expect, it } from 'vitest';

import {
  bannerOf,
  copyOfLogo,
  LOGO_LIMITS,
  logoBox,
  savedLogo,
  scoreboardLogoOf,
  showsContestName,
} from './model';

const display = (aspect: number, more = {}) => ({
  aspect,
  backing: false,
  ...more,
});

describe('logoBox', () => {
  it('is as tall as the buttons, or as wide as it may be', () => {
    expect(logoBox(display(1), LOGO_LIMITS.header)).toMatchObject({
      width: 46,
      height: 46,
    });
    const wide = logoBox(display(10), LOGO_LIMITS.header);

    expect(wide.width).toBe(190);
    expect(wide.height).toBe(19);
  });

  it('counts the backing in, so the header never grows', () => {
    [0.05, 0.6, 1, 1.73, 3.5, 20].forEach((aspect) =>
      Object.values(LOGO_LIMITS).forEach((limits) => {
        const box = logoBox({ aspect, backing: true }, limits);

        expect(box.width).toBeLessThanOrEqual(limits.width + 0.001);
        expect(box.height).toBeLessThanOrEqual(limits.height + 0.001);
        expect(
          (box.width - 2 * box.paddingX) / (box.height - 2 * box.paddingY),
        ).toBeCloseTo(aspect);
      }),
    );
  });
});

describe('showsContestName', () => {
  it('is automatic from the logo’s proportions, unless it was picked', () => {
    expect(showsContestName(display(1.49))).toBe(true);
    expect(showsContestName(display(1.5))).toBe(false);
    expect(showsContestName(display(3, { showName: true }))).toBe(true);
    expect(showsContestName(display(1, { showName: false }))).toBe(false);
  });

  it('has no room beside a wide logo on a phone', () => {
    expect(
      showsContestName(display(3, { showName: true }), { phone: true }),
    ).toBe(false);
    expect(showsContestName(display(1), { phone: true })).toBe(true);
  });
});

describe('a contest’s images', () => {
  const contest = { _id: 'c1', logoUrl: 'https://cdn/x.png' };

  it('has a banner from before logos, which is no logo', () => {
    expect(bannerOf(contest)).toBe('https://cdn/x.png');
    expect(savedLogo(contest)).toBeNull();
    expect(copyOfLogo(contest)).toBeNull();
    expect(bannerOf(null)).toBeNull();
    expect(bannerOf({})).toBeNull();
  });

  it('has a logo, with or without a banner', () => {
    const withLogo = { ...contest, logoDisplay: display(1) };

    expect(bannerOf(withLogo)).toBeNull();
    expect(bannerOf({ ...withLogo, bannerUrl: 'b' })).toBe('b');
    expect(savedLogo(withLogo)).toMatchObject({ url: 'https://cdn/x.png' });
    expect(copyOfLogo(withLogo)).toMatchObject({ fromContestId: 'c1' });
  });

  it('is offered to next year only from the scoreboard', () => {
    const draft = { kind: 'image' as const, key: 'k', display: display(2) };

    expect(scoreboardLogoOf(null, contest)).toBeNull();
    expect(
      scoreboardLogoOf(null, { ...contest, logoDisplay: display(1) }),
    ).toMatchObject({ kind: 'copy', fromContestId: 'c1' });
    expect(
      scoreboardLogoOf(draft, { ...contest, logoDisplay: display(1) }),
    ).toBe(draft);
  });
});
