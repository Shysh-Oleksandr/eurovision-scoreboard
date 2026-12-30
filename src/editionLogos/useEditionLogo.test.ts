import { beforeEach, describe, expect, it } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useScoreboardLogo } from './useEditionLogo';

import { markLogoFailed, useContestLogo } from '@/contestLogo/useContestLogo';
import type { Settings } from '@/state/generalStore';
import { useGeneralStore } from '@/state/generalStore';
import type { Contest } from '@/types/contest';

const set = (settings: Partial<Settings>) =>
  act(() =>
    useGeneralStore.setState((state) => ({
      settings: { ...state.settings, ...settings },
    })),
  );

describe('useScoreboardLogo', () => {
  beforeEach(() => {
    useGeneralStore.setState((state) => ({
      year: '2019',
      activeContest: null,
      draftLogo: null,
      settings: {
        ...state.settings,
        contestType: 'esc',
        contestName: 'Eurovision',
        contestYear: '2019',
        hostingCountryCode: 'IL',
        showEditionLogos: true,
        showHostingCountryLogo: true,
      },
    }));
  });

  const logo = () => renderHook(() => useScoreboardLogo()).result;

  it('is the edition’s, and never the contest’s own', () => {
    expect(logo().current).toMatchObject({ isEdition: true, round: true });
    expect(renderHook(() => useContestLogo()).result.current).toBeNull();
    // Nothing that is saved or stored knows it.
    expect(useGeneralStore.getState().draftLogo).toBeNull();
    expect(localStorage.getItem('general-storage')).not.toContain('esc-2019');
  });

  it('gives way to another name at once, and comes back', () => {
    const { current: before } = logo();
    const { result } = renderHook(() => useScoreboardLogo());

    set({ contestName: 'Nordlys' });
    expect(result.current).toBeNull();
    set({ contestName: 'Eurovision' });
    expect(result.current).toEqual(before);
  });

  it('goes with either setting', () => {
    const { result } = renderHook(() => useScoreboardLogo());

    set({ showEditionLogos: false });
    expect(result.current).toBeNull();
    set({ showEditionLogos: true, showHostingCountryLogo: false });
    expect(result.current).toBeNull();
  });

  it('comes after the contest’s own, which no setting hides', () => {
    act(() =>
      useGeneralStore.setState({
        activeContest: {
          _id: 'c',
          logoUrl: 'https://cdn/own.png',
          logoDisplay: { aspect: 1, backing: false },
        } as Contest,
      }),
    );
    const { result } = renderHook(() => useScoreboardLogo());

    expect(result.current?.src).toBe('https://cdn/own.png');
    expect(result.current?.isEdition).toBeUndefined();
    set({ showEditionLogos: false, showHostingCountryLogo: false });
    expect(result.current?.src).toBe('https://cdn/own.png');
  });

  it('is the heart when the picture can’t load', () => {
    const { result } = renderHook(() => useScoreboardLogo());

    act(() => markLogoFailed(result.current!.src!));
    expect(result.current).toBeNull();
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(result.current).not.toBeNull();
  });
});
