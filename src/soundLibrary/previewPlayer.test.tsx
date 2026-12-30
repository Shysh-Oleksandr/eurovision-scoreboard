import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import {
  seekSoundPreview,
  stopSoundPreview,
  toggleSoundPreview,
  useSoundPreviewStore,
} from './previewPlayer';
import Waveform from './Waveform';

let element: FakeAudio;

class FakeAudio {
  src = '';

  currentTime = 0;

  duration = NaN;

  onloadedmetadata: (() => void) | null = null;

  constructor() {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    element = this;
  }

  play = vi.fn(() => new Promise<void>(() => {}));

  pause = vi.fn();
}

vi.stubGlobal('Audio', FakeAudio);

const load = (duration: number) => {
  element.duration = duration;
  element.onloadedmetadata?.();
};
const state = () => useSoundPreviewStore.getState();

beforeEach(() => {
  // The one element is kept between tests, as in the app.
  if (element) Object.assign(element, { duration: NaN, currentTime: 0 });
});

afterEach(() => {
  stopSoundPreview();
  cleanup();
});

describe('seeking', () => {
  it('starts a silent sound at the place, once its length is known', () => {
    seekSoundPreview('a', 'https://cdn.test/a', 0.5);

    expect(state()).toMatchObject({ id: 'a', progress: 0.5 });
    expect(element.currentTime).toBe(0);
    load(200);
    expect(element.currentTime).toBe(100);
  });

  it('moves the playing sound without starting it again', () => {
    toggleSoundPreview('a', 'https://cdn.test/a');
    load(200);
    element.play.mockClear();
    seekSoundPreview('a', 'https://cdn.test/a', 0.25);

    expect(element.currentTime).toBe(50);
    expect(element.play).not.toHaveBeenCalled();
  });

  it('forgets the place when another sound starts', () => {
    seekSoundPreview('a', 'https://cdn.test/a', 0.5);
    toggleSoundPreview('b', 'https://cdn.test/b');
    load(200);

    expect(element.currentTime).toBe(0);
  });
});

describe('the waveform', () => {
  const wave = () => {
    render(
      <Waveform
        peaks={[10, 50, 90]}
        previewId="a"
        source="https://cdn.test/a"
        label="Winner 2025"
      />,
    );

    const slider = screen.getByRole('slider', { name: 'Winner 2025' });

    slider.getBoundingClientRect = () => ({ left: 100, width: 200 } as DOMRect);
    slider.setPointerCapture = vi.fn();
    slider.hasPointerCapture = () => false;

    return slider;
  };

  it('goes to where it is pressed, and 5 s on with an arrow key', () => {
    const slider = wave();

    // jsdom's pointer events have no position.
    fireEvent(
      slider,
      new MouseEvent('pointerdown', {
        bubbles: true,
        button: 0,
        clientX: 150,
      }),
    );
    load(100);
    expect(element.currentTime).toBe(25);

    useSoundPreviewStore.setState({ progress: 0.25, durationMs: 100_000 });
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(element.currentTime).toBeCloseTo(30);
  });
});
