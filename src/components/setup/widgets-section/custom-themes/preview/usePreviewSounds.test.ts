import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import type { SoundSlots } from '../sounds/soundSlots';

import { usePreviewSounds } from './usePreviewSounds';

const { play, stop } = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn() }));

vi.mock('@/soundLibrary/previewPlayer', () => ({
  toggleSoundPreview: play,
  stopSoundPreview: stop,
}));

const file = new File(['x'], 'douze.mp3', { type: 'audio/mpeg' });
const SOUNDS: SoundSlots = {
  douzePoints: { url: '', file },
  pointsAwarded: { url: 'https://x.test/points.mp3', delayMs: 400 },
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

const played = () => play.mock.calls.map(([, source]) => source);

describe('usePreviewSounds', () => {
  it('plays the moment of the points given, each with its delay', () => {
    const { result } = renderHook(() => usePreviewSounds(SOUNDS));

    result.current(12, 'jury');
    expect(played()).toEqual([file]);

    result.current(8, 'jury');
    vi.advanceTimersByTime(399);
    expect(played()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(played()).toEqual([file, 'https://x.test/points.mp3']);
  });

  it('is silent for a moment without a sound, and stops the one before', () => {
    const { result } = renderHook(() => usePreviewSounds(SOUNDS));

    result.current(8, 'jury');
    result.current(12, 'televote');
    vi.advanceTimersByTime(1000);
    expect(play).not.toHaveBeenCalled();
    expect(stop).toHaveBeenCalled();
  });

  it('plays nothing in the other sections, nor after leaving Sound', () => {
    const { result, rerender } = renderHook(
      ({ sounds }: { sounds?: SoundSlots }) => usePreviewSounds(sounds),
      { initialProps: { sounds: SOUNDS } as { sounds?: SoundSlots } },
    );

    result.current(8, 'jury');
    rerender({ sounds: undefined });
    result.current(12, 'jury');
    vi.advanceTimersByTime(1000);
    expect(play).not.toHaveBeenCalled();
  });
});
