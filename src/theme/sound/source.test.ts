import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useOfficialSoundsStore } from './officialSoundsStore';
import {
  getEffectsVolume,
  getEffectUrls,
  getThemeSound,
  setSoundOn,
  useThemeSoundState,
} from './source';

import { useGeneralStore } from '@/state/generalStore';
import type { CustomTheme } from '@/types/customTheme';

vi.mock('@/api/client', () => ({ api: { get: vi.fn() } }));

const URL_A = 'https://cdn.test/a.mp3';
const URL_B = 'https://cdn.test/b.mp3';
const settings = () => useGeneralStore.getState().settings;
const state = () => renderHook(() => useThemeSoundState()).result.current;

beforeEach(() => {
  useOfficialSoundsStore.setState({
    themes: {
      '2025': {
        sounds: {
          winner: { url: URL_A },
          simulationBackground: { url: URL_B },
        },
      },
    },
  });
  useGeneralStore.setState({ customTheme: null, themeYear: '2025' });
  useGeneralStore.getState().setSettings({
    officialThemeSound: 'ask',
    disableAllThemeAudio: false,
    themeSoundVolume: 80,
  });
});

describe('an official theme', () => {
  it('has the approved sounds, silent until the fan says yes', () => {
    expect(getThemeSound('winner')?.url).toBe(URL_A);
    expect(getEffectUrls()).toEqual([URL_A]);
    expect(getEffectsVolume()).toBe(0);
    expect(state()).toMatchObject({ hasMusic: true, isAsking: true });

    setSoundOn(true);
    expect(getEffectsVolume()).toBeCloseTo(0.8);
    expect(state()).toMatchObject({ isOn: true, isAsking: false });
  });

  it('stops asking after a no, for every official theme', () => {
    setSoundOn(false);

    expect(settings().officialThemeSound).toBe('off');
    expect(state().isAsking).toBe(false);
  });

  it('has nothing to ask about without a set', () => {
    useGeneralStore.setState({ themeYear: '2018' });

    expect(state()).toMatchObject({ hasSound: false, isAsking: false });
  });
});

describe('a custom theme', () => {
  const apply = (themeSounds: CustomTheme['themeSounds']) =>
    useGeneralStore.setState({
      customTheme: {
        _id: 't',
        baseThemeYear: '2025',
        themeSounds,
      } as CustomTheme,
    });

  it("never plays its base year's sounds", () => {
    apply({});

    expect(getThemeSound('winner')).toBeNull();
    expect(state().hasSound).toBe(false);
  });

  it('is on by default and has a switch of its own', () => {
    apply({ winner: { url: ` ${URL_B} `, delayMs: 90_000 } });
    expect(getThemeSound('winner')).toEqual({ url: URL_B, delayMs: 60_000 });
    expect(state()).toMatchObject({ isOn: true, isAsking: false });

    setSoundOn(false);
    expect(settings()).toMatchObject({
      disableAllThemeAudio: true,
      officialThemeSound: 'ask',
    });
  });

  it('has no sound for a link that is not https', () => {
    apply({ winner: { url: 'http://cdn.test/a.mp3' } });

    expect(getThemeSound('winner')).toBeNull();
  });
});
