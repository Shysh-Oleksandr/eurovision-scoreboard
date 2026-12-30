import { describe, expect, it, vi } from 'vitest';

import { applyUserPreferences, type UserPreferences } from './syncedSettings';

const applySettings = (settings: Record<string, unknown>) => {
  const setSettings = vi.fn();

  applyUserPreferences({ settings } as UserPreferences, {
    setSettings,
    setPresentationSettings: vi.fn(),
    setConfirmations: vi.fn(),
  });

  return setSettings.mock.calls[0][0] as Record<string, unknown>;
};

describe('applyUserPreferences: winter effects', () => {
  it("turns an account's old switch into a mode", () => {
    expect(applySettings({ enableWinterEffects: false })).toEqual({
      winterEffects: 'off',
    });
    expect(applySettings({ enableWinterEffects: true })).toEqual({
      winterEffects: 'on',
    });
  });

  it('keeps a saved mode over a leftover switch', () => {
    expect(
      applySettings({ winterEffects: 'auto', enableWinterEffects: false }),
    ).toEqual({ winterEffects: 'auto' });
  });

  it('moves an old intensity onto the new scale, once', () => {
    expect(
      applySettings({ enableWinterEffects: true, snowFallIntensity: 10 }),
    ).toEqual({ winterEffects: 'on', snowFallIntensity: 7 });
    expect(
      applySettings({ winterEffects: 'on', snowFallIntensity: 10 }),
    ).toEqual({ winterEffects: 'on', snowFallIntensity: 10 });
  });

  it('leaves the mode alone when the account has neither', () => {
    expect(applySettings({ snowFallIntensity: 3 })).toEqual({
      snowFallIntensity: 3,
    });
  });
});

describe('the lower points’ list (docs/lower-points-list.md)', () => {
  it('leaves its default alone for an account an older version saved', () => {
    const next = applySettings({ useGroupedJuryPoints: false });

    expect('juryPointsReveal' in next).toBe(false);
  });

  it('keeps a choice made since', () => {
    expect(applySettings({ juryPointsReveal: 'grouped' })).toEqual({
      juryPointsReveal: 'grouped',
    });
  });
});

describe('each edition’s logo (docs/edition-logos.md)', () => {
  it('stays on for an account an older version saved', () => {
    expect(
      'showEditionLogos' in applySettings({ showHostingCountryLogo: true }),
    ).toBe(false);
  });

  it('keeps the hearts someone turned back on', () => {
    expect(applySettings({ showEditionLogos: false })).toEqual({
      showEditionLogos: false,
    });
  });
});
